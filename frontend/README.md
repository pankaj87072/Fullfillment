# FulfillAudit

A React + TypeScript + Vite + Tailwind frontend for auditing 3PL fulfillment invoices. The production entry is the interactive **Ember & Oak Candles / Apex Regional 3PL / November 2026** sample report. No login is required to explore it. During development, the app automatically opens a guest demo workspace so you can add warehouses and run audits without signing in.

## Run

Node 20.19+ or 22.12+:

```sh
npm install
npm run dev
```

Open **http://localhost:5173**. `npm run build` runs strict TypeScript checking and produces `dist/`; `npm run preview` serves the production build. `npm test` runs financial, privacy, CSV, demo lifecycle, live API contract, and public report rendering regression tests without a backend.

## No-login development

`npm run dev` automatically creates a browser-local development guest and opens the warehouse dashboard. No signup, password, or backend is needed. The sidebar shows **Development workspace · No sign-in required**. Open **New monthly audit** to test uploads immediately.

The existing one-free-audit behavior remains available for testing; **Unlock Pro (Demo Preview)** lets you continue afterward. Guest data persists separately under `fulfillaudit:v3:dev-guest` and does not create a login session or overwrite other demo accounts.

To test normal signup/login, set `VITE_DEV_NO_LOGIN=false` in `.env.local` and restart Vite. This shortcut applies only to the Vite development server in Demo Mode. Production builds and Live API authentication retain the regular behavior. Development starts in Demo Mode even if a previous session selected Live API; you can still switch to Live API explicitly.

## Try the complete demo

1. Explore the 12 discrepancies: filter, search, inspect a row’s math proof, and select rows for a dispute. Download the full CSV or review the six SKUs, including the ceramic jar’s 24.6% cost spike.
2. Create a dispute, edit its email, download proof, copy the email, and track Draft → Sent → Credited. Status changes record progress; they do not send mail or issue a refund.
3. With `VITE_DEV_NO_LOGIN=false` (or in a production build), click **Audit your own invoice**. Demo signup accepts any valid email and a test password of at least eight characters. This is simulated authentication; passwords are not persisted. A new email starts with `plan: free` and `audits_used: 0`. Returning emails restore their existing demo workspace.
4. Open **New monthly audit**, click **Use sample files**, confirm the suggested mapping, and run the audit. The progress overlay follows QUEUED → PARSING → AUDITING → COMPLETED.
5. The next audit opens pricing. **Unlock Pro (Demo Preview)** enables unlimited demo audits. Reusing the same invoice bytes—even under a different filename—shows the existing report. Edit the sample CSV or choose a different file to simulate another invoice.
6. Add a warehouse using any PDF for simulated extraction, or enter rates manually. Verify the amber low-confidence fields and save. Mapping templates belong to individual warehouses.

**Demo Mode is illustrative:** files are not uploaded or analysed. Report totals remain fictional sample results, including for custom rate cards. The sample histories do not consume the user’s free audit. Demo account records, rate cards, mappings, invoice hashes, and disputes persist in this browser under versioned `fulfillaudit:v3:demo:*` keys. Uploaded files, customer data, and passwords are never persisted. Visitor edits are in memory only. Sessions live in `sessionStorage`; signing out resets the visible public workspace.

## Live FastAPI mode

Copy `.env.example` to `.env.local` if needed, then restart Vite:

```dotenv
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_PRO_CHECKOUT_URL=https://your-provider.example/pro-checkout
VITE_PILOT_CHECKOUT_URL=https://your-provider.example/pilot-checkout
```

Use the **Demo mode** switch at the bottom of the sidebar. Live mode requires registration or login against your backend. Every authenticated request includes `Authorization: Bearer <access_token>`. Live and demo sessions are separate; live requests never fall back to sample results.

| Method | Endpoint | Request |
| --- | --- | --- |
| POST | `/auth/register`, `/auth/login` | JSON `{email, password}` |
| GET | `/warehouses` | — |
| POST | `/rate-cards/parse` | multipart `file` (PDF) |
| POST | `/warehouses` | JSON `{warehouse_name, currency, rate_card}` |
| PUT | `/warehouses/{id}/rate-card` | JSON `{warehouse_name, currency, fields}` |
| POST | `/audits/map-columns` | multipart `invoice_file` |
| POST | `/audits/run` | multipart `warehouse_id`, `billing_period`, `invoice_file`, `shopify_file`, `column_mapping`, `save_template` |
| GET | `/audits/{id}`, `/audits/{id}/status` | — |
| POST | `/audits/{id}/disputes` | JSON `{discrepancy_ids, email_body}` |
| PATCH | `/disputes/{id}` | JSON `{status}` |

The explicit response interfaces are in `src/types/index.ts`. Integration conventions:

- Currency is `USD` or `GBP`; money is a decimal amount, not integer cents. Billing periods are `YYYY-MM`. Dates are ISO strings.
- `rate_card.fields.peak_surcharge` is `{amount, start_date, end_date}`; dates may be null. Other fields are `base_pick`, `extra_item`, `packaging`, `pallet_storage`, and `return_fee`.
- Rate extraction returns `{warehouse_name, currency, fields, confidence_scores}`. Confidence keys match the fields. Values below 0.85 prompt verification.
- Mapping is `{ "Invoice Header": "standard_field" }`. Empty/ignored fields are omitted. Required mappings are `order_id`, `charge_type`, and `billed_amount`. The other supported fields are `tracking_number`, `sku`, `quantity`, and `weight`.
- A warehouse returns `id`, `warehouse_name`, `currency`, `rate_card`, `past_audits`, and optionally `column_mapping`. Each history row includes `audit_id`, `billing_period`, `created_at`, `summary`, `dispute_status`, and optionally `dispute_total`. The recovered-credit KPI sums known `dispute_total` values; return that field for accurate totals on partial claims.
- Running an audit accepts either `202 {audit_id, status}` or a completed full audit. Status is uppercase: `QUEUED`, `PARSING`, `AUDITING`, `COMPLETED`, or `FAILED`. A failed job may include an `error` string. A status response may be a full payload; the client retrieves the final report at completion.
- Polling stops after three minutes with a **Resume audit** action. The pending audit ID is retained per user, mode, and warehouse, so navigating back or refreshing lets you resume without resubmitting. Closing the progress modal leaves the polling active; leaving the upload page stops local polling, not the server job.
- A discrepancy uses `id`, `order_id`, `check_type`, `billed`, `expected`, `variance`, and `reason`. Optional `proof` and `evidence` provide the full drawer explanation. Without them, the drawer displays billed − expected = overcharge and the reason.
- Disputes return `{id, audit_id, status, discrepancy_ids, email_body, total}`. Posting again updates the existing draft. A sent or credited packet must return to draft before its selection can change.
- `402` opens pricing. `409` displays a duplicate warning and accepts the existing ID at `audit_id` / `existing_audit_id`, either top-level or inside `detail`. `401` clears the live session and opens login. Standard FastAPI validation-error arrays are readable.
- The frontend increments its cached usage when an audit submission succeeds. **The backend must enforce audit quotas, warehouse ownership, subscription status, duplicate protection, and dispute transitions.** Refreshing the warehouse list does not replace server authorization.

Configure CORS for your frontend origin, including `Authorization`, JSON, multipart uploads, and `GET/POST/PUT/PATCH/OPTIONS`. Install `python-multipart` in FastAPI for uploads.

## Checkout and plan activation

Both pricing buttons open configurable HTTPS hosted checkouts. Missing URLs produce a clear configuration message. The frontend does not implement billing webhooks: your backend must associate the checkout with the authenticated user, verify the provider’s webhook, and activate the subscription. Use provider-hosted checkout links with the appropriate customer association for your implementation. Sign in again after activation to refresh the cached plan. The demo unlock is only rendered in Demo Mode and cannot change a live subscription.

## Privacy

Before upload, the browser restricts the Shopify CSV to recognized audit fields: order references, financial/fulfillment status, SKU, quantity, weights, tracking, shipping method, and charge totals. Unknown/custom columns are removed along with email, customer names, addresses, notes, and phone numbers. Shopify’s `Name` field is the order reference (`#1001`), not a customer name. The original Shopify file never leaves the browser.

The invoice and contract go to your backend in Live Mode. **The backend must independently strip PII from every input, including invoices, and enforce retention and upload validation.** Browser filtering is defense in depth, not a substitute for server-side privacy controls. Keep personal information out of the invoice’s retained audit fields. CSV downloads escape quotes/newlines and neutralize text that could execute spreadsheet formulas.

## Structure

```text
src/
  App.tsx                       mode isolation, session, navigation, workspace state
  types/index.ts                FastAPI interfaces
  services/api.ts               bearer fetch client, error handling, demo engine
  data/mockData.ts               November/October histories and sample uploads
  components/                   sidebar, top bar, auth, drawer, progress, toast, UI
  pages/
    DemoView.tsx                shared report export for public demo entry
    AuditDetailView.tsx         report, SKU costs, disputes, downloads
    WarehouseDashboard.tsx      rate summary and audit history
    AddWarehouseModal.tsx       contract extraction and verification
    NewAuditFlow.tsx            uploads, mapping, resumable job polling
    UpgradePage.tsx             ROI, pricing, hosted checkout, demo unlock
  lib/                          formatting, safe CSV, privacy, browser storage
  index.css                     responsive FinTech theme and Tailwind utilities
tests/core.test.mjs              financial and service contract regression tests
```

The app uses Inter from Google Fonts with a bundled Plus Jakarta Sans/system fallback when external fonts are unavailable. There are no image assets, chart libraries, animation libraries, or frontend backend dependencies. Drawers/modals trap focus, restore focus, and support Escape. Tables scroll on narrow screens; navigation collapses to a mobile menu. Motion respects `prefers-reduced-motion`.

## Verification limits in this environment

The production build and automated core tests can run within the workspace sandbox. Starting Vite and Chrome was blocked by the sandbox; the approval service then failed with a configuration error. Browser interaction and screenshot verification could not be completed here. Run the demo journey above locally before deployment, and verify Live Mode against your actual FastAPI schemas and checkout integration.
