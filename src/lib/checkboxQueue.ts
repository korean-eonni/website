import { sql } from '@vercel/postgres'
import { getOrderById, getOrderItems } from './userStore'
import { eligible, issue, checkboxEnabled as enabled } from './checkbox'
import { deliverReceipt, recipient } from './receiptMail'

export async function receiptState(id: string) {
  const { rows } = await sql`SELECT fiscal_code, attempts FROM eonni_receipts WHERE order_id = ${id}`
  const row = rows[0]
  if (!row) return enabled() ? 'Очікує події' : 'Автоматичну видачу вимкнено'
  return row.fiscal_code ? 'Чек № ' + row.fiscal_code :
    row.attempts ? 'Очікує перевірки. Звірте чек і зміну в Checkbox перед ручною видачею.' : 'У черзі'
}

// A lease protects concurrent workers. The receipt UUID also survives lost responses.
export async function processSale(id: string) {
  if (!enabled()) return
  const { rows } = await sql`
    UPDATE eonni_receipts SET attempts = attempts + 1, retry_at = now() + interval '5 minutes'
    WHERE order_id = ${id} AND fiscal_code IS NULL AND retry_at <= now()
    RETURNING attempts`
  if (!rows.length) return
  const items = await getOrderItems(id)
  const order = await getOrderById(id)
  if (!order || !eligible(order)) return
  const code = await issue(order, items, rows[0].attempts > 1)
  const email = recipient(order.email || '')
  await sql`WITH issued AS (
    UPDATE eonni_receipts SET fiscal_code=${code} WHERE order_id=${id} RETURNING order_id
  ) INSERT INTO receipt_mail(order_id,destination,state)
    SELECT i.order_id,coalesce(nullif(${email}::text,''),c.destination,''),
      CASE WHEN ${email}::text<>'' OR c.destination IS NOT NULL THEN 'queued' ELSE 'missing' END
    FROM issued i LEFT JOIN receipt_contacts c ON c.order_id=i.order_id ON CONFLICT DO NOTHING`
  await deliverReceipt(id)
}

export async function retrySales() {
  if (!enabled()) return 0
  const { rows } = await sql`
    SELECT r.order_id FROM eonni_receipts r JOIN orders o ON o.id = r.order_id
    WHERE r.fiscal_code IS NULL AND r.retry_at <= now()
      AND o.status <> 'cancelled' AND o.payment_status NOT IN ('refunded','failed')
    ORDER BY r.retry_at LIMIT 10`
  const start = Date.now()
  for (const row of rows) {
    if (Date.now() - start > 25000) break
    await processSale(row.order_id).catch(() => console.error('Checkbox: retry pending', row.order_id))
  }
  return rows.length
}
