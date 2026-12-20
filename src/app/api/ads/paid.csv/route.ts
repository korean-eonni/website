import { sql } from '@vercel/postgres'
import { timingSafeEqual } from 'node:crypto'
import { destinations, feedDestination, paidCsv, type Payment } from '@/lib/paidConversions'

export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control':'private, no-store, max-age=0', 'X-Robots-Tag':'noindex, nofollow',
  'Vary':'Authorization', 'X-Content-Type-Options':'nosniff' }

export async function GET(request: Request) {
  const password = process.env.ADS_FEED_PASSWORD
  if (process.env.VERCEL_ENV !== 'production' || !password || password.length < 40)
    return new Response(null,{status:404,headers})
  const input = Buffer.from(request.headers.get('authorization') || '')
  const expected = Buffer.from('Basic ' + Buffer.from('eonni-payments:' + password).toString('base64'))
  if (input.length !== expected.length || !timingSafeEqual(input,expected)) {
    return new Response(null,{status:401,headers:{...headers,'WWW-Authenticate':'Basic realm="payments"'}})
  }
  let rows: Payment[] = []
  if (destinations().google === feedDestination) {
    const result = await sql<Payment>`
      SELECT o.id, o.payment_status, o.status, o.total_amount, o.payment_confirmed_at, o.ad_attribution
      FROM paid_conversions q JOIN orders o ON q.order_id = o.id
      WHERE q.channel='google' AND q.destination=${feedDestination} AND q.state='waiting'
        AND q.consent_receipt IS NOT NULL AND q.withdrawal_hash IS NOT NULL
        AND o.payment_status='paid' AND o.status <> 'cancelled' AND o.refunded_at IS NULL
        AND o.cancelled_at IS NULL AND o.total_amount > 0 AND o.payment_confirmed_at IS NOT NULL
        AND o.payment_confirmed_at::timestamptz >= o.created_at::timestamptz
        AND o.payment_confirmed_at::timestamptz > now() - interval '30 days'
      ORDER BY o.payment_confirmed_at, o.id`
    rows = result.rows
  }
  return new Response(paidCsv(rows),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8'}})
}
