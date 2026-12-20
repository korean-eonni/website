import { sql } from '@vercel/postgres'
import { deliver, destinations, feedDestination, type Route, type Payment } from './paidConversions'

// One worker claims one row. A crashed worker is flagged for reconciliation,
// never automatically replayed after the remote deduplication window.
export async function drainPurchases(deadline: number) {
  const active = destinations()
  await sql`UPDATE paid_conversions q SET state = 'review', agent = NULL, updated_at = now()
    WHERE state = 'sending' AND updated_at < now() - interval '15 minutes'`
  await sql`UPDATE paid_conversions q SET state = 'void', agent = NULL, updated_at = now()
    FROM orders o WHERE q.order_id = o.id AND q.state IN ('waiting','retry')
    AND (o.status = 'cancelled' OR o.payment_status = 'refunded'
      OR (o.payment_status <> 'paid' AND q.updated_at < now() - interval '60 days'))`
  const apiGoogle = active.google === feedDestination ? null : active.google
  if (!apiGoogle && !active.meta) return
  for (let i = 0; i < 10 && deadline - Date.now() > 6000; i++) {
    const { rows } = await sql<Route & Payment & {attempts:number}>`
      WITH candidate AS (
        SELECT q.order_id, q.channel FROM paid_conversions q JOIN orders o ON o.id = q.order_id
        WHERE q.state IN ('waiting','retry') AND q.next_try <= now()
          AND ((q.channel = 'google' AND q.destination = ${apiGoogle})
            OR (q.channel = 'meta' AND q.destination = ${active.meta}))
          AND o.payment_status = 'paid' AND o.status <> 'cancelled'
          AND o.total_amount > 0 AND o.payment_confirmed_at IS NOT NULL
        ORDER BY q.next_try, q.order_id, q.channel LIMIT 1 FOR UPDATE OF q SKIP LOCKED
      )
      UPDATE paid_conversions q SET state = 'sending', attempts = q.attempts + 1, updated_at = now()
      FROM candidate c JOIN orders o ON o.id = c.order_id
      WHERE q.order_id = c.order_id AND q.channel = c.channel
      RETURNING q.channel, q.destination, q.agent, q.attempts, o.id, o.payment_status, o.status,
        o.total_amount, o.payment_confirmed_at, o.ad_attribution, o.visit_source`
    const job = rows[0]
    if (!job) break
    const outcome = await deliver(job, job, AbortSignal.timeout(5000))
    const state = outcome === 'retry' && job.attempts >= 4 ? 'review' : outcome
    await sql`UPDATE paid_conversions SET state = ${state}, updated_at = now(),
        next_try = now() + ${10 * 3 ** (job.attempts - 1)} * interval '1 minute',
        agent = CASE WHEN ${state}::text = 'retry' THEN agent ELSE NULL END
      WHERE order_id = ${job.id} AND channel = ${job.channel} AND state = 'sending'`
  }
}

export async function purchaseReport() {
  const active = destinations()
  const { rows } = await sql`WITH report AS (
    SELECT q.channel, q.order_id, q.updated_at, q.state,
      (q.destination = ${feedDestination} AND q.state = 'waiting' AND o.payment_status='paid'
        AND o.status <> 'cancelled' AND o.payment_confirmed_at IS NOT NULL
        AND o.payment_confirmed_at::timestamptz > now() - interval '30 days') AS available,
      (q.destination <> ${feedDestination} AND q.state IN ('waiting','retry','sending') AND o.payment_status = 'paid'
        AND o.status <> 'cancelled') AS queued,
      (q.state = 'review' OR
        (q.state = 'accepted' AND (o.status = 'cancelled' OR o.payment_status = 'refunded')) OR
        (q.state IN ('waiting','retry') AND o.payment_status = 'paid' AND
          (o.payment_confirmed_at IS NULL OR o.total_amount <= 0 OR
           q.destination IS DISTINCT FROM CASE WHEN q.channel = 'google' THEN ${active.google}::text ELSE ${active.meta}::text END))
      ) AS review
    FROM paid_conversions q JOIN orders o ON o.id = q.order_id
  ) SELECT channel, count(*) FILTER (WHERE available) AS available, count(*) FILTER (WHERE state = 'accepted') AS accepted,
      count(*) FILTER (WHERE queued AND NOT review) AS queued,
      count(*) FILTER (WHERE review) AS review,
      (array_agg(order_id ORDER BY updated_at DESC) FILTER (WHERE review))[1:10] AS attention
    FROM report GROUP BY channel`
  return (['google','meta'] as const).map(channel => {
    const row = rows.find(r => r.channel === channel)
    return { channel, feed: active[channel] === feedDestination, available:Number(row?.available || 0), enabled: Boolean(active[channel]), accepted:Number(row?.accepted || 0),
      queued:Number(row?.queued || 0), review:Number(row?.review || 0),
      attention:(row?.attention ?? []) as string[] }
  })
}
