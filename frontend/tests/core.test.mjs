// Dependency-free contract and financial regression tests. Compile the actual
// TypeScript modules to a temporary directory; no mock copy of the app logic.
import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { createElement } from 'react';
import { tmpdir } from 'node:os';
import { resolve, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(import.meta.dirname, '..');
const output = mkdtempSync(join(tmpdir(), 'fulfillaudit-tests-'));
function sources(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? sources(join(folder, entry.name)) : /\.tsx?$/.test(entry.name) && entry.name !== 'main.tsx' ? [join(folder, entry.name)] : []);
}
for (const source of sources(join(root, 'src'))) {
  let code = ts.transpileModule(readFileSync(source, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  code = code.replaceAll('import.meta.env', '({})').replace(/from ['"]([^'"]+)['"]/g, (_, specifier) => {
    if (!specifier.startsWith('.')) return `from '${import.meta.resolve(specifier)}'`;
    const path = resolve(dirname(source), specifier);
    return `from '${existsSync(path + '.ts') || existsSync(path + '.tsx') ? specifier : specifier + '/index'}.js'`;
  });
  const target = join(output, source.slice(join(root, 'src').length + 1).replace(/\.tsx?$/, '.js'));
  mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, code);
}
writeFileSync(join(output, 'package.json'), '{"type":"module"}');
const storage = () => { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), clear: () => data.clear() }; };
globalThis.localStorage = storage(); globalThis.sessionStorage = storage(); globalThis.location = { origin: 'http://localhost:5173' };
const mod = name => import(pathToFileURL(join(output, `${name}.js`)).href);
const { ApiClient, ApiError } = await mod('services/api');
const { sampleAudit, octoberAudit, sampleRateCard, demoFiles } = await mod('data/mockData');
const { stripCustomerData } = await mod('lib/privacy');
const { parseCsv, toCsv } = await mod('lib/csv');
const { sumMoney } = await mod('lib/format');
const originalFetch = globalThis.fetch;
process.on('exit', () => rmSync(output, { recursive: true, force: true }));

test('financial rows reconcile to the exact invoice totals across both months', () => {
  for (const audit of [sampleAudit, octoberAudit]) {
    assert.equal(sumMoney(audit.discrepancies.map(d => d.variance)), audit.summary.total_overcharge);
    assert.equal(Math.round((audit.summary.total_billed - audit.summary.expected_total) * 100), Math.round(audit.summary.total_overcharge * 100));
    for (const row of audit.discrepancies) assert.equal(Math.round((row.billed - row.expected) * 100), Math.round(row.variance * 100));
    for (const sku of audit.sku_costs) assert.equal(sumMoney([sku.avg_pick_pack, sku.avg_shipping, sku.return_cost]), sku.total_per_unit);
  }
  assert.equal(sampleAudit.discrepancies.length, 12);
  assert.equal(new Set(sampleAudit.discrepancies.map(d => d.check_type)).size, 5);
  assert.equal(sampleAudit.sku_costs.find(s => s.sku === 'CER-JAR-12OZ').mom_change_pct, 24.6);
});

test('Shopify privacy filter removes both known and custom PII while retaining audit fields', async () => {
  const file = new File(['Name,Email,Shipping Name,Shipping Address1,Custom Customer Address,Lineitem sku,Lineitem quantity,Fulfillment Status,Canceled at\r\n#1001,private@example.com,Private Name,123 Secret Street,456 Hidden Road,CANDLE,3,fulfilled,'], 'orders.csv');
  const text = await (await stripCustomerData(file)).text();
  assert.deepEqual(parseCsv(text)[0], ['Name', 'Lineitem sku', 'Lineitem quantity', 'Fulfillment Status', 'Canceled at']);
  assert.ok(text.includes('#1001')); assert.ok(!/private|secret|hidden|123|456/i.test(text));
  await assert.rejects(() => stripCustomerData(new File(['Email\nprivate@example.com'], 'bad.csv')), /order reference/);
  await assert.rejects(() => stripCustomerData(new File(['Name'], 'empty.csv')), /at least one order/);
});

test('CSV preserves multiline proofs and blocks spreadsheet formula injection', () => {
  const rows = [['Order ID', 'Explanation', 'Amount'], ['#EO-1', 'A "quoted", multiline\nproof', 1.5]];
  assert.deepEqual(parseCsv(toCsv(rows)), [['Order ID', 'Explanation', 'Amount'], ['#EO-1', 'A "quoted", multiline\nproof', '1.5']]);
  assert.equal(parseCsv(toCsv([['=HYPERLINK("https://example.com")', '+cmd', '@SUM(A1)', -2]]))[0][1], "'+cmd");
});

test('complete demo journey: auth, map, audit, limit, pro, duplicates, disputes, persistence, isolation', async () => {
  localStorage.clear(); sessionStorage.clear();
  const api = new ApiClient(true);
  const auth = await api.authenticate('register', 'merchant@example.com', 'test-only-password');
  assert.equal(auth.user.plan, 'free'); assert.equal(auth.user.audits_used, 0);
  assert.equal((await api.getWarehouses())[0].past_audits.length, 2);
  const files = demoFiles(); const columns = await api.mapColumns(files.invoice);
  assert.equal(columns.suggested_mapping['Order Ref'], 'order_id');
  const input = { warehouse_id: 'wh_apex', billing_period: '2026-12', invoice_file: files.invoice, shopify_file: files.shopify, column_mapping: columns.suggested_mapping, save_template: true };
  const job = await api.runAudit(input); assert.equal(job.status, 'QUEUED'); assert.equal(api.user.audits_used, 1);
  assert.equal((await api.getAuditStatus(job.audit_id)).status, 'QUEUED');
  const audit = await api.getAudit(job.audit_id); assert.equal(audit.billing_period, '2026-12');
  assert.deepEqual((await api.getWarehouses())[0].column_mapping, columns.suggested_mapping);
  const differentFile = new File([await files.invoice.text(), '\nEO-OTHER,TRACK,Shipping,CANDLE,1,5,1'], 'new.csv');
  await assert.rejects(() => api.runAudit({ ...input, invoice_file: differentFile }), e => e instanceof ApiError && e.status === 402);
  api.unlockPro(); assert.equal(api.user.plan, 'pro');
  const renamed = new File([await files.invoice.arrayBuffer()], 'renamed-invoice.csv');
  await assert.rejects(() => api.runAudit({ ...input, invoice_file: renamed }), e => e.status === 409 && e.auditId === job.audit_id);
  const claim = await api.createDispute(audit.audit_id, [audit.discrepancies[0].id], 'Please review the attached proof.');
  assert.equal(claim.total, 72.35);
  await api.updateDispute(claim.id, 'sent');
  await assert.rejects(() => api.createDispute(audit.audit_id, [audit.discrepancies[1].id], 'Changed'), /cannot be changed/);
  await api.updateDispute(claim.id, 'credited');
  const restored = new ApiClient(true); assert.equal(restored.user.plan, 'pro');
  assert.equal((await restored.getAudit(audit.audit_id)).dispute.status, 'credited');
  const history = (await restored.getWarehouses())[0].past_audits.find(a => a.audit_id === audit.audit_id);
  assert.equal(history.dispute_total, 72.35);
  api.logout(); assert.equal(api.user, null);
  assert.equal((await api.getWarehouses())[0].past_audits.length, 2);
  await assert.rejects(() => api.getAudit(audit.audit_id), e => e.status === 404);
  const live = new ApiClient(false); assert.equal(live.user, null);
  await api.authenticate('login', 'merchant@example.com', 'test-only-password');
  assert.equal(api.user.audits_used, 1);
  await api.authenticate('register', 'another@example.com', 'test-only-password');
  assert.equal(api.user.audits_used, 0); assert.equal(api.user.plan, 'free');
});

test('rate card, currency, and mapping templates are scoped to each warehouse', async () => {
  sessionStorage.clear(); const api = new ApiClient(true);
  await api.authenticate('register', 'warehouses@example.com', 'test-only');
  const card = { ...sampleRateCard, warehouse_name: 'London Fulfillment', currency: 'GBP' };
  const w = await api.createWarehouse(card); assert.equal(w.currency, 'GBP'); assert.equal(w.past_audits.length, 0);
  await api.updateRateCard(w.id, { ...card, fields: { ...card.fields, base_pick: 3 } });
  assert.equal((await api.getWarehouses()).find(x => x.id === w.id).rate_card.fields.base_pick, 3);
  const files = demoFiles(); const columns = await api.mapColumns(files.invoice);
  const job = await api.runAudit({ warehouse_id: w.id, billing_period: '2027-01', invoice_file: files.invoice, shopify_file: files.shopify, column_mapping: columns.suggested_mapping, save_template: true });
  const audit = await api.getAudit(job.audit_id);
  assert.ok(audit.discrepancies[0].proof.includes('£')); assert.ok(!audit.discrepancies[0].proof.includes('$'));
  assert.equal((await api.getWarehouses()).find(x => x.id === 'wh_apex').column_mapping, undefined);
});

test('live client uses exact endpoint methods, bearer tokens, and multipart fields', async () => {
  sessionStorage.clear(); const api = new ApiClient(false); const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    const body = url.endsWith('/auth/login') ? { access_token: 'real-test-token', user: { id: 'live-user', email: 'live@example.com', plan: 'free', audits_used: 0 } } : url.endsWith('/audits/run') ? { audit_id: 'live-audit', status: 'QUEUED' } : url.endsWith('/warehouses') && !init.method ? [] : {};
    return new Response(JSON.stringify(body), { status: url.endsWith('/audits/run') ? 202 : 200, headers: { 'Content-Type': 'application/json' } });
  };
  try {
    await api.authenticate('login', 'live@example.com', 'password');
    assert.equal(calls[0].init.headers.has('Authorization'), false);
    await api.getWarehouses(); assert.equal(calls.at(-1).init.headers.get('Authorization'), 'Bearer real-test-token');
    await api.parseRateCard(new File(['pdf'], 'contract.pdf')); assert.equal(calls.at(-1).url, 'http://localhost:8000/api/v1/rate-cards/parse'); assert.ok(calls.at(-1).init.body.get('file') instanceof File);
    await api.createWarehouse(sampleRateCard); assert.ok(JSON.parse(calls.at(-1).init.body).rate_card.fields);
    await api.updateRateCard('wh/id', sampleRateCard); assert.ok(calls.at(-1).url.endsWith('/warehouses/wh%2Fid/rate-card')); assert.equal(calls.at(-1).init.method, 'PUT');
    const files = demoFiles(); await api.mapColumns(files.invoice); assert.ok(calls.at(-1).init.body.has('invoice_file'));
    const job = await api.runAudit({ warehouse_id: 'live-warehouse', billing_period: '2026-12', invoice_file: files.invoice, shopify_file: files.shopify, column_mapping: { 'Order Ref': 'order_id' }, save_template: true });
    assert.equal(job.status, 'QUEUED'); assert.equal(api.user.audits_used, 1);
    assert.deepEqual([...calls.at(-1).init.body.keys()].sort(), ['billing_period', 'column_mapping', 'invoice_file', 'save_template', 'shopify_file', 'warehouse_id'].sort());
    assert.equal(calls.at(-1).init.body.get('save_template'), 'true'); assert.equal(calls.at(-1).init.headers.has('Content-Type'), false);
    await api.getAudit('audit/id'); assert.ok(calls.at(-1).url.endsWith('/audits/audit%2Fid'));
    await api.getAuditStatus('audit/id'); assert.ok(calls.at(-1).url.endsWith('/audits/audit%2Fid/status'));
    await api.createDispute('live-audit', ['row-1'], 'Test email'); assert.deepEqual(JSON.parse(calls.at(-1).init.body), { discrepancy_ids: ['row-1'], email_body: 'Test email' });
    await api.updateDispute('claim/id', 'sent'); assert.equal(calls.at(-1).init.method, 'PATCH'); assert.ok(calls.at(-1).url.endsWith('/disputes/claim%2Fid'));
  } finally { globalThis.fetch = originalFetch; }
});

test('live errors preserve paywall, duplicate report IDs, validation details, and expired auth', async () => {
  const api = new ApiClient(false);
  try {
    for (const [status, body, expected] of [[402, { detail: 'Payment required' }, undefined], [409, { detail: { message: 'Duplicate', audit_id: 'existing-audit' } }, 'existing-audit'], [409, { existing_audit_id: 'another-audit' }, 'another-audit']]) {
      globalThis.fetch = async () => new Response(JSON.stringify(body), { status });
      await assert.rejects(() => api.getWarehouses(), e => e.status === status && e.auditId === expected);
    }
    globalThis.fetch = async () => new Response(JSON.stringify({ detail: [{ loc: ['body', 'file'], msg: 'Required' }] }), { status: 422 });
    await assert.rejects(() => api.getWarehouses(), /body.file: Required/);
    globalThis.fetch = async () => new Response(JSON.stringify({ detail: 'Expired token' }), { status: 401 });
    await assert.rejects(() => api.getWarehouses(), e => e.status === 401); assert.equal(api.user, null);
    globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(() => api.getWarehouses(), /Could not reach.*CORS/);
  } finally { globalThis.fetch = originalFetch; }
});


test('public app renders a complete November report with no authentication wall', async () => {
  localStorage.clear(); sessionStorage.clear();
  const { default: App } = await mod('App');
  const html = renderToString(createElement(App));
  for (const text of ['November 2026', '$19,420.00', '$18,572.50', '$847.50', '1,840', 'Billing errors', 'True cost per SKU', 'Download full report', 'INTERACTIVE SAMPLE AUDIT']) assert.ok(html.includes(text), `Missing public report content: ${text}`);
  assert.ok(!html.includes('role="dialog"'), 'The public report must not open an auth dialog.');
  assert.ok(html.includes('aria-label="Select all filtered discrepancies"'));
});

test('leaving an audit cancels its status request without misreporting a network failure', async () => {
  const api = new ApiClient(false);
  const controller = new AbortController();
  globalThis.fetch = (_url, init) => new Promise((_resolve, reject) => {
    init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true });
  });
  try {
    const request = api.getAuditStatus('running-audit', controller.signal);
    controller.abort();
    await assert.rejects(() => request, e => e instanceof DOMException && e.name === 'AbortError');
  } finally { globalThis.fetch = originalFetch; }
});

test('development guest can run an audit without login and persists separately from auth sessions', async () => {
  localStorage.clear(); sessionStorage.clear();
  const api = new ApiClient(true, true);
  assert.equal(api.isDevelopmentGuest, true);
  assert.equal(api.user.id, 'dev_guest');
  assert.equal(api.user.plan, 'free');
  const files = demoFiles();
  const mapping = await api.mapColumns(files.invoice);
  const job = await api.runAudit({ warehouse_id: 'wh_apex', billing_period: '2026-12', invoice_file: files.invoice, shopify_file: files.shopify, column_mapping: mapping.suggested_mapping, save_template: true });
  assert.equal(api.user.audits_used, 1);
  const restored = new ApiClient(true, true);
  assert.equal((await restored.getAudit(job.audit_id)).billing_period, '2026-12');
  assert.equal(restored.user.audits_used, 1);
  assert.equal(sessionStorage.getItem('fa-session-demo'), null);
  assert.equal(sessionStorage.getItem('fa-session-live'), null);
  assert.equal(new ApiClient(true, false).user, null, 'Regular demo mode must not inherit the development guest.');
  const live = new ApiClient(false, true);
  assert.equal(live.isDevelopmentGuest, false);
  assert.equal(live.user, null, 'The development shortcut must never authenticate Live API mode.');
});
