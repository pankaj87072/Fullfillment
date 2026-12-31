import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, FileSpreadsheet, FlaskConical, LockKeyhole, Play, ShieldCheck } from 'lucide-react';
import { ApiError, type ApiClient } from '../services/api';
import type { Audit, AuditStatus, ColumnMapping, Warehouse } from '../types';
import { STANDARD_FIELDS } from '../types';
import { demoFiles } from '../data/mockData';
import { stripCustomerData } from '../lib/privacy';
import { period } from '../lib/format';
import { load, save } from '../lib/storage';
import Dropzone from '../components/Dropzone';
import AuditProgressModal from '../components/AuditProgressModal';
import { Spinner } from '../components/ui';
export default function NewAuditFlow({ warehouse, api, onBack, onComplete, onUpgrade, onExisting, onError }: { warehouse: Warehouse; api: ApiClient; onBack: () => void; onComplete: (audit: Audit) => void; onUpgrade: () => void; onExisting: (id: string) => void; onError: (error: unknown) => void }) {
  const [invoice, setInvoice] = useState<File | null>(null); const [shopify, setShopify] = useState<File | null>(null); const [billing, setBilling] = useState('2026-12'); const [headers, setHeaders] = useState<string[]>([]); const [mapping, setMapping] = useState<ColumnMapping>({}); const [saveTemplate, setSaveTemplate] = useState(true); const [showMapping, setShowMapping] = useState(!warehouse.column_mapping); const [mappingBusy, setMappingBusy] = useState(false); const [busy, setBusy] = useState(false); const [status, setStatus] = useState<AuditStatus>('QUEUED'); const [progress, setProgress] = useState(false); const [error, setError] = useState(''); const [duplicate, setDuplicate] = useState<string | undefined>();
  const pendingKey = `pending:${api.isDemoMode ? 'demo' : 'live'}:${api.user?.id}:${warehouse.id}`;
  const [pending, setPending] = useState<string | null>(() => load(pendingKey, null));
  const controller = useRef<AbortController | null>(null); const mounted = useRef(true); const mapRequest = useRef(0);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; controller.current?.abort(); }; }, []);
  const pickInvoice = async (file: File | null) => {
    setInvoice(file); setHeaders([]); setMapping({}); setError(''); setDuplicate(undefined); const request = ++mapRequest.current; if (!file) { setMappingBusy(false); return; } setMappingBusy(true);
    try { const result = await api.mapColumns(file); if (!mounted.current || request !== mapRequest.current) return; setHeaders(result.detected_headers); const saved = warehouse.column_mapping; const compatible = !!saved && Object.keys(saved).every(h => result.detected_headers.includes(h)); setMapping(compatible ? saved : result.suggested_mapping); setShowMapping(!compatible); }
    catch (e) { if (mounted.current && request === mapRequest.current) setError(e instanceof Error ? e.message : 'Could not map the invoice.'); }
    finally { if (mounted.current && request === mapRequest.current) setMappingBusy(false); }
  };
  const validMapping = ['order_id', 'billed_amount', 'charge_type'].every(key => Object.values(mapping).includes(key)) && new Set(Object.values(mapping)).size === Object.values(mapping).length;
  const poll = async (id: string, signal: AbortSignal) => {
    const start = Date.now();
    while (!signal.aborted) {
      if (Date.now() - start > 180000) throw new Error('This audit is taking longer than expected. You can resume checking below; it is still running on the server.');
      const job = await api.getAuditStatus(id, signal); if (signal.aborted) return; setStatus(job.status);
      if (job.status === 'FAILED') { save(pendingKey, null); setPending(null); throw new Error(job.error || 'The audit could not be completed. Check the input files and try again.'); }
      if (job.status === 'COMPLETED') { const result = await api.getAudit(id, signal); await new Promise(resolve => setTimeout(resolve, 650)); if (!signal.aborted) { save(pendingKey, null); setPending(null); onComplete(result); } return; }
      await new Promise<void>(resolve => { const finish = () => { clearTimeout(timer); signal.removeEventListener('abort', finish); resolve(); }; const timer = setTimeout(finish, 650); signal.addEventListener('abort', finish, { once: true }); });
    }
  };
  const run = async () => {
    setError(''); setDuplicate(undefined); setBusy(true); setStatus('QUEUED'); setProgress(true); const abort = new AbortController(); controller.current = abort;
    try {
      if (pending) { await poll(pending, abort.signal); return; }
      if (!invoice || !shopify || !validMapping) throw new Error('Add both files and confirm the required column mapping.');
      const cleaned = await stripCustomerData(shopify);
      const result = await api.runAudit({ warehouse_id: warehouse.id, billing_period: billing, invoice_file: invoice, shopify_file: cleaned, column_mapping: mapping, save_template: saveTemplate });
      if ('summary' in result && result.status === 'COMPLETED') { if (!abort.signal.aborted) { setStatus('COMPLETED'); await new Promise(resolve => setTimeout(resolve, 650)); if (!abort.signal.aborted) onComplete(result); } }
      else { save(pendingKey, result.audit_id); if (!abort.signal.aborted) { setPending(result.audit_id); await poll(result.audit_id, abort.signal); } }
    } catch (e) {
      if (!mounted.current || abort.signal.aborted) return;
      if (e instanceof ApiError && e.status === 402) onUpgrade();
      else if (e instanceof ApiError && e.status === 409) { setDuplicate(e.auditId); setError('This exact invoice file was already audited. Open its existing report to continue.'); }
      else if (e instanceof ApiError && e.status === 401) onError(e);
      else setError(e instanceof Error ? e.message : 'Could not run the audit.');
    } finally { if (mounted.current) { setBusy(false); setProgress(false); } }
  };
  return <div className="upload-page page-enter"><button className="back-link" onClick={onBack}><ArrowLeft size={14} />3PL dashboard</button><div className="page-heading"><div><span className="eyebrow">NEW MONTHLY AUDIT</span><h1>Let’s find your next margin win<span className="title-dot">.</span></h1><p>Two files. Five checks. A clearer picture of your fulfillment costs.</p></div><span className="upload-warehouse"><ShieldCheck size={16} />{warehouse.warehouse_name}</span></div>
    {api.isDemoMode && <div className="upload-demo-note"><FlaskConical size={17} /><p><strong>Try the complete audit experience.</strong> Demo Mode returns illustrative results, not an analysis of your files.</p><button className="text-button" disabled={busy} onClick={() => { const files = demoFiles(); void pickInvoice(files.invoice); setShopify(files.shopify); }}>Use sample files<ArrowRight size={14} /></button></div>}
    {pending && <div className="info-banner"><p><strong>An audit is in progress.</strong> Resume checking its status without submitting another invoice.</p><button className="btn-primary small" onClick={run} disabled={busy}>Resume audit</button></div>}
    <section className="card upload-settings"><div><h3>Choose your billing period</h3><p>Match the month on your 3PL invoice.</p></div><label className="billing-selector"><span className="sr-only">Billing period</span><input aria-label="Billing period" type="month" value={billing} required disabled={busy} onChange={e => setBilling(e.target.value)} /><ChevronDown size={15} /></label></section>
    <div className="upload-grid"><section className="card upload-card"><div className="upload-card-heading"><span>01</span><div><h3>3PL monthly invoice</h3><p>The line-item charges you want to verify.</p></div><FileSpreadsheet size={20} /></div><Dropzone file={invoice} accept=".csv,.xlsx" title="Drop your 3PL invoice here" subtitle="CSV or XLSX · up to 25 MB" onFile={file => void pickInvoice(file)} disabled={busy} /><p className="form-note">Include order references, charge types, and billed amounts.</p></section><section className="card upload-card"><div className="upload-card-heading"><span>02</span><div><h3>Shopify orders export</h3><p>Your source of truth for fulfilled orders.</p></div><FileSpreadsheet size={20} /></div><Dropzone file={shopify} accept=".csv" title="Drop your Shopify export here" subtitle="CSV · up to 25 MB" onFile={setShopify} disabled={busy} /><p className="privacy-note"><LockKeyhole size={14} />Zero PII stored: customer names, emails & street addresses are stripped on ingestion.</p></section></div>
    {mappingBusy && <div className="card mapping-loading"><Spinner />Reading your invoice headers and suggesting matches…</div>}
    {headers.length > 0 && !mappingBusy && (showMapping ? <section className="card mapping-card"><div className="section-heading"><div><h3>One quick check. Easier audits from here.</h3><p>Match your invoice columns to standard fields. Order ID, charge type, and billed amount are required.</p></div><span className="ai-suggestion"><SparklesIcon />Suggested mapping</span></div><div className="mapping-grid">{headers.map(h => <div className="mapping-row" key={h}><span title={h}>{h}</span><ArrowRight size={14} /><select className="input" aria-label={`Map ${h}`} disabled={busy} value={mapping[h] ?? ''} onChange={e => setMapping(old => { const next = { ...old }; if (e.target.value) next[h] = e.target.value; else delete next[h]; return next; })}><option value="">Ignore column</option>{STANDARD_FIELDS.map(f => <option key={f} value={f} disabled={Object.entries(mapping).some(([k, v]) => k !== h && v === f)}>{f}</option>)}</select></div>)}</div><label className="save-template"><input type="checkbox" checked={saveTemplate} onChange={e => setSaveTemplate(e.target.checked)} disabled={busy} /><span>Save mapping template for future months<small>Your next invoice will be ready in seconds.</small></span></label></section> : <div className="saved-mapping"><Check size={19} /><span>Using saved mapping template for <strong>{warehouse.warehouse_name}</strong></span><button className="text-button" disabled={busy} onClick={() => setShowMapping(true)}>Change mapping</button></div>)}
    {error && <div className="error-banner" role="alert">{error}{duplicate && <button className="text-button" onClick={() => onExisting(duplicate)}>View existing report<ArrowRight size={14} /></button>}</div>}
    <div className="run-audit-bar"><span><ShieldCheck size={18} /><span>Your rates are saved. Your data stays yours.<small>{billing ? period(billing) : 'Choose a billing period'} · {warehouse.currency}</small></span></span><button className="btn-primary" disabled={busy || (!pending && (!invoice || !shopify || !billing || !validMapping || mappingBusy))} onClick={run}>{busy ? <Spinner /> : <Play size={15} />}{busy ? 'Audit in progress…' : pending ? 'Resume audit progress' : 'Run deterministic audit'}<ArrowRight size={17} /></button></div>{busy && !progress && <button className="text-button" onClick={() => setProgress(true)}>Show audit progress</button>}
    {progress && <AuditProgressModal status={status} demo={api.isDemoMode} onClose={() => setProgress(false)} />}
  </div>;
}
function SparklesIcon() { return <Check size={13} />; }
