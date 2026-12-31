import type { Audit, CheckType, Discrepancy, ParsedRateCard, MapColumnsResponse, SkuCost, Warehouse } from '../types';
export const SAMPLE_BRAND = 'Ember & Oak Candles';
export const sampleRateCard: ParsedRateCard = {
  warehouse_name: 'Apex Regional 3PL', currency: 'USD',
  fields: { base_pick: 2.5, extra_item: .45, packaging: .85, pallet_storage: 28, return_fee: 3.25,
    peak_surcharge: { amount: .35, start_date: '2026-11-20', end_date: '2026-12-31' } },
  confidence_scores: { base_pick: .99, extra_item: .98, packaging: .97, pallet_storage: .78, return_fee: .96, peak_surcharge: .82 },
};
export const sampleColumns: MapColumnsResponse = {
  detected_headers: ['Order Ref', 'Tracking #', 'Charge Description', 'Item SKU', 'Qty', 'Amount (USD)', 'Billed Wt (lb)'],
  suggested_mapping: { 'Order Ref': 'order_id', 'Tracking #': 'tracking_number', 'Charge Description': 'charge_type', 'Item SKU': 'sku', Qty: 'quantity', 'Amount (USD)': 'billed_amount', 'Billed Wt (lb)': 'weight' },
};
type Row = [string, CheckType, number, number, string, string, string];
const rows: Row[] = [
  ['#EO-10482', 'duplicate_billing', 144.70, 72.35, 'Same shipment charged twice', '2 identical charges × $72.35 = $144.70 billed. One fulfilled shipment × $72.35 = $72.35 expected.', 'Invoice lines 142 and 187 share tracking 1Z83A00482.'],
  ['#EO-10633', 'ghost_order', 86.75, 0, 'Order cancelled before fulfillment', '0 fulfilled shipments × $86.75 = $0.00 expected. $86.75 billed − $0.00 = $86.75 overcharge.', 'Shopify cancellation: Nov 6, 2026, 09:42. No fulfillment recorded.'],
  ['#EO-10758', 'pick_pack_variance', 63.70, 23.65, 'Extra-item rate exceeds contract', 'Contract base $2.50 + 47 extra units × $0.45 = $23.65 expected. $63.70 billed − $23.65 = $40.05 overcharge.', '48 units fulfilled. Rate card §2.1: base pick $2.50, additional unit $0.45.'],
  ['#EO-10917', 'duplicate_billing', 124.70, 62.35, 'Duplicate charge on a single parcel', '2 charges × $62.35 = $124.70 billed. One parcel × $62.35 = $62.35 expected.', 'Invoice lines 301 and 302 share tracking 1Z83A00917.'],
  ['#EO-11102', 'ghost_order', 112.40, 0, 'No matching Shopify order found', '0 matching fulfilled orders × $112.40 = $0.00 expected. Full charge of $112.40 flagged for review.', 'Order reference is absent from the supplied November Shopify export. Confirm export completeness.'],
  ['#EO-11240', 'weight_box_outlier', 89.60, 31.20, 'Billed weight exceeds SKU weight', 'Contract carrier tier for 6.2 lb: $31.20. Billed 18 lb tier: $89.60. $89.60 − $31.20 = $58.40 overcharge.', 'Product weights total 5.6 lb + 0.6 lb standard packaging. Verify carrier adjustment.'],
  ['#EO-11356', 'duplicate_billing', 88.90, 44.45, 'Shipment billed again a week later', '2 charges × $44.45 = $88.90 billed. One unique shipment × $44.45 = $44.45 expected.', 'Invoice lines 612 and 841 share tracking 1Z83A01356.'],
  ['#EO-11421', 'pick_pack_variance', 77.35, 29.05, 'Additional picks billed above rate', 'Contract base $2.50 + 59 extra units × $0.45 = $29.05 expected. $77.35 − $29.05 = $48.30 overcharge.', '60 units fulfilled. Rate card §2.1 applies to all units after the first.'],
  ['#EO-11589', 'ghost_order', 74.30, 0, 'Refunded order was never shipped', '0 shipped units × contracted fulfillment rate = $0.00 expected. $74.30 − $0.00 = $74.30 overcharge.', 'Cancelled and refunded Nov 18. No carrier acceptance event.'],
  ['#EO-11744', 'unapproved_fee', 95, 0, 'Kitting fee absent from rate card', 'Approved kitting fee $0.00 × 1 = $0.00 expected. $95.00 uncontracted fee − $0.00 = $95.00 overcharge.', 'Invoice description “custom kitting”; no corresponding charge in signed rate card.'],
  ['#EO-11893', 'weight_box_outlier', 142.25, 54.10, 'Oversized carton rate applied', 'Contract standard carton tier $54.10 × 1 parcel = $54.10 expected. $142.25 − $54.10 = $88.15 overcharge.', '2 ceramic jars fit the agreed standard carton. Confirm measured carrier dimensions.'],
  ['#EO-12011', 'unapproved_fee', 65, 0, 'Rush fee on a standard shipment', 'Contracted rush surcharge for standard service: $0.00. $65.00 billed − $0.00 = $65.00 overcharge.', 'Order selected standard service. No expedited handling was requested.'],
];
const discrepancies: Discrepancy[] = rows.map(([order_id, check_type, billed, expected, reason, proof, evidence], i) => ({
  id: `disc_${i + 1}`, order_id, check_type, billed, expected, variance: Math.round((billed - expected) * 100) / 100, reason, proof, evidence,
}));
const sku = (sku: string, product_name: string, units_shipped: number, avg_pick_pack: number, avg_shipping: number, return_cost: number, mom_change_pct: number): SkuCost => ({
  sku, product_name, units_shipped, avg_pick_pack, avg_shipping, return_cost, mom_change_pct,
  total_per_unit: Math.round((avg_pick_pack + avg_shipping + return_cost) * 100) / 100,
});
export const sampleAudit: Audit = {
  audit_id: 'audit_sample_2026_11', warehouse_id: 'wh_apex', billing_period: '2026-11', created_at: '2026-12-01T10:24:00Z', status: 'COMPLETED',
  summary: { total_billed: 19420, expected_total: 18572.50, total_overcharge: 847.50, orders_checked: 1840 },
  discrepancies, dispute: null,
  sku_costs: [
    sku('AMB-FIG-8OZ', 'Amber & Fig', 912, 1.62, 3.18, .11, 1.4),
    sku('CDR-SMK-8OZ', 'Cedar & Smoke', 744, 1.64, 3.22, .09, -.8),
    sku('LAV-TIN-4OZ', 'Lavender Travel Tin', 1086, 1.18, 2.05, .05, .6),
    { ...sku('CER-JAR-12OZ', 'Ceramic Candle Jar', 318, 2.10, 9.42, .48, 24.6), change_note: 'Shipping cost increased 24.6% vs. October' },
    sku('GIFT-TRIO-SET', 'Seasonal Candle Trio', 402, 2.45, 5.36, .22, 3.1),
    sku('WICK-CARE-KIT', 'Wick Care Essentials', 265, 1.05, 1.88, .04, -2.3),
  ],
};
const octoberRows: Discrepancy[] = [
  { id: 'oct_1', order_id: '#EO-09821', check_type: 'duplicate_billing', billed: 324.80, expected: 162.40, variance: 162.40, reason: 'Duplicate wholesale shipment charge', proof: '2 × $162.40 billed; 1 × $162.40 expected. Difference: $162.40.' },
  { id: 'oct_2', order_id: '#EO-09942', check_type: 'unapproved_fee', billed: 200, expected: 0, variance: 200, reason: 'Uncontracted handling fee', proof: '$200.00 billed − $0.00 contracted = $200.00 overcharge.' },
  { id: 'oct_3', order_id: '#EO-10012', check_type: 'ghost_order', billed: 150, expected: 0, variance: 150, reason: 'Cancelled wholesale order', proof: '0 fulfilled shipments = $0.00 expected. $150.00 billed − $0.00 = $150.00.' },
];
export const octoberAudit: Audit = {
  ...sampleAudit, audit_id: 'audit_sample_2026_10', billing_period: '2026-10', created_at: '2026-11-02T09:12:00Z', discrepancies: octoberRows,
  summary: { total_billed: 17810, expected_total: 17297.60, total_overcharge: 512.40, orders_checked: 1690 },
  sku_costs: sampleAudit.sku_costs.map((item, i) => {
    const previousShipping = Math.round(item.avg_shipping / (1 + item.mom_change_pct / 100) * 100) / 100;
    return { ...item, units_shipped: Math.round(item.units_shipped * .92), avg_shipping: previousShipping,
      total_per_unit: Math.round((item.avg_pick_pack + previousShipping + item.return_cost) * 100) / 100,
      mom_change_pct: [1.2, -.4, .8, 2.1, 1.4, -1.2][i], change_note: undefined };
  }),
  dispute: { id: 'dispute_oct', audit_id: 'audit_sample_2026_10', status: 'credited', discrepancy_ids: octoberRows.map(d => d.id), total: 512.40, email_body: 'Thank you for confirming the $512.40 credit for our October 2026 invoice.' },
};
export const toHistory = (a: Audit) => ({ audit_id: a.audit_id, billing_period: a.billing_period, created_at: a.created_at, summary: a.summary, dispute_status: a.dispute?.status ?? null, dispute_total: a.dispute?.total });
export const sampleWarehouse: Warehouse = {
  id: 'wh_apex', warehouse_name: sampleRateCard.warehouse_name, currency: 'USD', rate_card: sampleRateCard,
  past_audits: [sampleAudit, octoberAudit].map(toHistory),
};
export function demoFiles() {
  return {
    invoice: new File(['Order Ref,Tracking #,Charge Description,Item SKU,Qty,Amount (USD),Billed Wt (lb)\nEO-10482,1Z83A00482,Pick and pack,AMB-FIG-8OZ,3,4.90,2'], 'apex_december_2026.csv', { type: 'text/csv' }),
    shopify: new File(['Name,Lineitem sku,Lineitem quantity,Fulfillment Status,Canceled at\nEO-10482,AMB-FIG-8OZ,3,fulfilled,'], 'shopify_december_2026.csv', { type: 'text/csv' }),
  };
}
