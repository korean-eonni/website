import { sql } from '@vercel/postgres'
import { ensureUserSchema } from '@/lib/userStore'

export async function shopInsights() {
  await ensureUserSchema()
  const [journey, suggestions, summary] = await Promise.all([
    sql`WITH steps AS (
      SELECT visit, min(created_at) FILTER (WHERE kind='view_item') AS viewed,
        min(created_at) FILTER (WHERE kind='add_to_cart') AS added,
        min(created_at) FILTER (WHERE kind='begin_checkout') AS checkout
      FROM store_events WHERE created_at >= now() - interval '30 days' GROUP BY visit
    ), progress AS (
      SELECT s.visit, s.viewed, s.added >= s.viewed AS basket,
        s.added >= s.viewed AND s.checkout >= s.added AS started,
        bool_or(o.id IS NOT NULL) AS submitted,
        bool_or(o.payment_status='paid' AND o.status <> 'cancelled') AS paid
      FROM steps s LEFT JOIN orders o ON o.metric_visit = s.visit
        AND o.created_at::timestamptz >= s.checkout
      GROUP BY s.visit, s.viewed, s.added, s.checkout
    )
    SELECT min(viewed) AS since, count(viewed) AS views,
      count(*) FILTER (WHERE basket) AS carts, count(*) FILTER (WHERE started) AS checkouts,
      count(*) FILTER (WHERE started AND submitted) AS orders,
      count(*) FILTER (WHERE started AND paid) AS paid FROM progress`,
    sql`WITH pairs AS (
      SELECT visit, product_id, bool_or(kind='suggest_view') AS seen, bool_or(kind='suggest_add') AS added
      FROM store_events WHERE kind IN ('suggest_view','suggest_add') AND created_at >= now() - interval '30 days'
      GROUP BY visit, product_id
    ), sales AS (
      SELECT i.suggestion_visit AS visit, i.product_id, o.id AS order_id, i.cost_price,
        i.price - i.discount_total / nullif(i.quantity,0) AS revenue
      FROM order_items i JOIN orders o ON o.id=i.order_id
      WHERE i.suggestion_visit IS NOT NULL AND o.payment_status='paid' AND o.status <> 'cancelled'
        AND i.price > 0 AND o.created_at::timestamptz >= now() - interval '30 days'
    )
    SELECT p.product_id AS id, max(pr.name) AS name,
      count(DISTINCT p.visit) FILTER (WHERE p.seen) AS views,
      count(DISTINCT p.visit) FILTER (WHERE p.added) AS adds,
      count(DISTINCT s.visit) AS buyers, count(DISTINCT s.order_id) AS paid,
      count(s.order_id) AS units, coalesce(sum(s.revenue),0) AS revenue,
      CASE WHEN count(s.order_id) = count(s.revenue - s.cost_price)
        THEN coalesce(sum(s.revenue - s.cost_price),0) END AS profit
    FROM pairs p LEFT JOIN products pr ON pr.id=p.product_id
      LEFT JOIN sales s ON s.visit=p.visit AND s.product_id=p.product_id AND p.added
    GROUP BY GROUPING SETS ((p.product_id), ()) ORDER BY p.product_id NULLS FIRST`,
    sql`SELECT count(*) AS total,
      count(*) FILTER (WHERE payment_status='paid' AND status <> 'cancelled') AS paid,
      count(*) FILTER (WHERE status='cancelled') AS cancelled,
      coalesce(sum(total_amount) FILTER (WHERE payment_status='paid' AND status <> 'cancelled'),0) AS revenue
    FROM orders WHERE created_at::timestamptz >= now() - interval '30 days'`,
  ])
  return { steps: journey.rows[0], suggestions: suggestions.rows, orders: summary.rows[0] }
}
