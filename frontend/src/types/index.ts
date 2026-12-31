export type Currency = 'USD' | 'GBP';
export type Plan = 'free' | 'pro';
export interface User { id: string; email: string; plan: Plan; audits_used: number }
export interface AuthResponse { access_token: string; user: User }
export interface RateFields {
  base_pick: number; extra_item: number; packaging: number; pallet_storage: number; return_fee: number;
  peak_surcharge: { amount: number; start_date: string | null; end_date: string | null };
}
export interface RateCard { warehouse_name: string; currency: Currency; fields: RateFields }
export interface ParsedRateCard extends RateCard { confidence_scores: Record<string, number> }
export type ColumnMapping = Record<string, string>;
export const STANDARD_FIELDS = ['order_id', 'tracking_number', 'charge_type', 'sku', 'quantity', 'billed_amount', 'weight'] as const;
export type StandardField = typeof STANDARD_FIELDS[number];
export interface MapColumnsResponse { detected_headers: string[]; suggested_mapping: ColumnMapping }
export type CheckType = 'duplicate_billing' | 'ghost_order' | 'pick_pack_variance' | 'unapproved_fee' | 'weight_box_outlier';
export interface Discrepancy {
  id: string; order_id: string; check_type: CheckType; billed: number; expected: number; variance: number; reason: string;
  proof?: string; evidence?: string; sku?: string;
}
export interface SkuCost {
  sku: string; product_name: string; units_shipped: number; avg_pick_pack: number; avg_shipping: number;
  return_cost: number; total_per_unit: number; mom_change_pct: number; change_note?: string;
}
export interface AuditSummary { total_billed: number; expected_total: number; total_overcharge: number; orders_checked: number }
export type AuditStatus = 'QUEUED' | 'PARSING' | 'AUDITING' | 'COMPLETED' | 'FAILED';
export type DisputeStatus = 'draft' | 'sent' | 'credited';
export interface Dispute {
  id: string; audit_id: string; status: DisputeStatus; discrepancy_ids: string[]; email_body: string; total: number;
}
export interface Audit {
  audit_id: string; warehouse_id: string; billing_period: string; created_at: string; status: AuditStatus;
  summary: AuditSummary; discrepancies: Discrepancy[]; sku_costs: SkuCost[]; dispute: Dispute | null;
}
export interface AuditHistory { audit_id: string; billing_period: string; created_at: string; summary: AuditSummary; dispute_status: DisputeStatus | null; dispute_total?: number }
export interface Warehouse {
  id: string; warehouse_name: string; currency: Currency; rate_card: RateCard; past_audits: AuditHistory[]; column_mapping?: ColumnMapping;
}
export interface RunAuditInput {
  warehouse_id: string; billing_period: string; invoice_file: File; shopify_file: File; column_mapping: ColumnMapping; save_template: boolean;
}
export interface AuditJob { audit_id: string; status: AuditStatus; error?: string }
