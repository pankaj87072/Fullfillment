import { parseCsv, toCsv } from './csv';
// Allow only known audit inputs. Unknown/custom columns are dropped, so custom
// customer-name/address fields cannot silently pass a deny-list. Shopify's
// "Name" is its order reference (#1001), not the customer's name.
const AUDIT_COLUMNS = new Set([
  'name', 'id', 'order id', 'order_id', 'order number', 'order ref', 'order reference',
  'financial status', 'fulfillment status', 'fulfilled at', 'cancelled at', 'canceled at',
  'created at', 'paid at', 'currency', 'subtotal', 'shipping', 'taxes', 'total',
  'discount amount', 'refunded amount', 'outstanding balance',
  'lineitem quantity', 'lineitem name', 'lineitem sku', 'lineitem price',
  'lineitem discount', 'lineitem requires shipping', 'lineitem fulfillment status',
  'sku', 'quantity', 'qty', 'weight', 'weight unit', 'grams', 'tracking number',
  'tracking_number', 'tracking #', 'shipping method',
]);
export async function stripCustomerData(file: File): Promise<File> {
  const rows = parseCsv(await file.text());
  if (rows.length < 2) throw new Error('The Shopify export needs a header row and at least one order.');
  const normalized = rows[0].map(h => h.trim().toLowerCase());
  if (!normalized.some(h => ['name', 'id', 'order id', 'order_id', 'order number', 'order ref', 'order reference'].includes(h))) throw new Error('The Shopify export needs an order reference column, such as Name or Order ID.');
  const keep = normalized.map(h => AUDIT_COLUMNS.has(h));
  const cleaned = rows.map(row => row.filter((_, i) => keep[i] ?? false));
  return new File([toCsv(cleaned)], file.name, { type: 'text/csv' });
}
