import { sql } from '@vercel/postgres'
import { getOrderById, getOrderItems } from './userStore'
import { auditCheckbox, eligible, issue, checkboxEnabled as enabled } from './checkbox'
import { deliverReceipt, recipient } from './receiptMail'

export async function receiptState(id: string) {
  const { rows } = await sql`SELECT fiscal_code, attempts, refund_code FROM eonni_receipts WHERE order_id = ${id}`
  const row = rows[0]
  if (!row) return enabled() ? 'Очікує події' : 'Автоматичну видачу вимкнено'
  if (row.refund_code) return 'Повернення № ' + row.refund_code + ' · продаж № ' + row.fiscal_code
  if (row.fiscal_code) {
    const title = 'Чек № ' + row.fiscal_code
    const order=await getOrderById(id)
    if (!order) return title
    try {
      const [r]=(await auditCheckbox([order])).result
      if (!r.matches || r.code!==row.fiscal_code || r.transaction==='ERROR') return title+' · Помилка передачі. Звірте з Checkbox, не видавайте повторно.'
      if (r.transaction!=='DONE' || (r.offline && !r.sent)) return title+' · Очікує підтвердження передачі до ДПС'
      return title
    } catch { return title+' · Статус передачі недоступний' }
  }
  return row.attempts ? 'Очікує перевірки. Звірте чек і зміну в Checkbox перед ручною видачею.' : 'У черзі'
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
  const code = await issue(order, items, rows[0].attempts > 1).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : ''
    const known = /^(?:amount|line|mismatch|configuration|login|register|day closing|shift|verify|(?:cashier\/(?:signinPinCode|shift)|cash-registers\/info|shifts|receipts\/(?:lookup|sell)) HTTP \d{3})$/
    const reason = known.test(message) ? message : error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'unknown'
    console.error('Checkbox: sale failed', id, rows[0].attempts, reason)
    throw error
  })
  const email = recipient(order.email || '')
  await sql`WITH issued AS (
    UPDATE eonni_receipts SET fiscal_code=${code} WHERE order_id=${id} RETURNING order_id,historical
  ) INSERT INTO receipt_mail(order_id,destination,state)
    SELECT i.order_id,coalesce(nullif(${email}::text,''),c.destination,''),
      CASE WHEN i.historical THEN 'check' WHEN ${email}::text<>'' OR c.destination IS NOT NULL THEN 'queued' ELSE 'missing' END
    FROM issued i LEFT JOIN receipt_contacts c ON c.order_id=i.order_id ON CONFLICT DO NOTHING`
  await deliverReceipt(id)
}

export async function processRefund(id:string) {
  if (!enabled()) return
  const {rows} = await sql`UPDATE eonni_receipts r SET refund_attempts=refund_attempts+1,
    refund_retry=now()+interval '5 minutes' FROM orders o
    WHERE o.id=r.order_id AND o.id=${id} AND r.fiscal_code IS NOT NULL
    AND r.refund_code IS NULL AND r.refund_retry<=now()
    AND (o.payment_status='refunded' OR o.status='cancelled')
    RETURNING r.fiscal_code,r.refund_attempts`
  if (!rows.length) return
  const order=await getOrderById(id)
  if (!order || (order.status!=='cancelled' && order.payment_status!=='refunded')) return
  const code=await issue(order,await getOrderItems(id),rows[0].refund_attempts>1,rows[0].fiscal_code)
  await sql`UPDATE eonni_receipts SET refund_code=${code} WHERE order_id=${id}`
}

export async function retrySales() {
  if (!enabled()) return 0
  await sql`INSERT INTO eonni_receipts(order_id) SELECT id FROM orders
    WHERE payment_status='paid' AND status<>'cancelled' AND refunded_at IS NULL
    ON CONFLICT DO NOTHING`
  const { rows } = await sql`
    SELECT r.order_id,r.fiscal_code FROM eonni_receipts r JOIN orders o ON o.id = r.order_id
    WHERE (NOT r.historical AND r.fiscal_code IS NULL AND r.retry_at <= now() AND o.status <> 'cancelled' AND o.payment_status='paid')
       OR (r.fiscal_code IS NOT NULL AND r.refund_code IS NULL AND r.refund_retry<=now()
          AND (o.status='cancelled' OR o.payment_status='refunded'))
    ORDER BY r.retry_at LIMIT 10`
  const start = Date.now()
  for (const row of rows) {
    if (Date.now() - start > 25000) break
    await (row.fiscal_code ? processRefund : processSale)(row.order_id).catch(() => console.error('Checkbox: retry pending', row.order_id))
  }
  return rows.length
}
