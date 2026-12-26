import { chatGptSummary } from '@/lib/visitSource'
import { sql } from '@vercel/postgres'
import { ensureUserSchema } from '@/lib/userStore'

export async function shopInsights() {
  await ensureUserSchema()
  const [journey, suggestions, summary, products, periods, sources] = await Promise.all([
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
    sql`WITH visits AS (
      SELECT visit, product_id, min(created_at) FILTER (WHERE kind='view_item') viewed,
        min(created_at) FILTER (WHERE kind='add_to_cart') added
      FROM store_events WHERE created_at >= now() - interval '30 days'
        AND product_id <> '' AND kind IN ('view_item','add_to_cart') GROUP BY visit, product_id
    ), activity AS (
      SELECT v.*, EXISTS (
        SELECT 1 FROM orders o JOIN order_items i ON i.order_id=o.id
          WHERE o.metric_visit=v.visit AND i.product_id=v.product_id AND i.price>0
          AND o.created_at::timestamptz >= v.added AND o.payment_status='paid' AND o.status<>'cancelled'
      ) bought FROM visits v
    )
    SELECT p.name, p.id, count(a.viewed) AS views, count(a.added) AS adds,
      count(*) FILTER (WHERE a.added >= a.viewed) AS after_view,
      count(*) FILTER (WHERE a.bought) AS buyers
    FROM activity a JOIN products p ON p.id=a.product_id
    GROUP BY p.id, p.name ORDER BY views DESC, adds DESC, p.name LIMIT 50`,
    sql`WITH calendar AS (SELECT (now() AT TIME ZONE 'Europe/Kyiv')::date AS today),
    periods AS (
      SELECT 'week' AS period, today-6 AS first, today AS last FROM calendar
      UNION ALL SELECT 'month', date_trunc('month',today)::date, today FROM calendar
      UNION ALL SELECT 'previous', (date_trunc('month',today)-interval '1 month')::date,
        date_trunc('month',today)::date-1 FROM calendar
    ), paid AS (
      SELECT o.id, (o.created_at::timestamptz AT TIME ZONE 'Europe/Kyiv')::date AS day,
        o.total_amount, o.ad_attribution IS NOT NULL AS google,
        CASE WHEN count(i.id)>0 AND count(i.id)=count(i.cost_price) AND min(i.cost_price)>=0
          THEN sum(i.quantity*i.cost_price) END AS cost
      FROM orders o LEFT JOIN order_items i ON i.order_id=o.id
      WHERE o.payment_status='paid' AND o.status<>'cancelled'
        AND o.created_at::timestamptz >= ((SELECT min(first) FROM periods)::timestamp AT TIME ZONE 'Europe/Kyiv')
      GROUP BY o.id
    )
    SELECT period, to_char(first,'DD.MM.YYYY') AS starts, to_char(last,'DD.MM.YYYY') AS ends,
      count(id)::int AS paid, coalesce(sum(total_amount),0) AS revenue,
      count(id) FILTER (WHERE cost IS NULL)::int AS missing,
      coalesce(sum(cost),0) AS costs, count(*) FILTER (WHERE google)::int AS tagged
    FROM periods LEFT JOIN paid ON day BETWEEN first AND last GROUP BY period, first, last ORDER BY first DESC`,
    sql<{visit_source:string; status:string; payment_status:string; total_amount:number}>`SELECT visit_source, status, payment_status, total_amount
      FROM orders WHERE created_at::timestamptz >= now() - interval '30 days' AND visit_source IS NOT NULL
      AND status <> 'cancelled' AND payment_status IN ('pending','paid')`,
  ])
  return {
    chatgpt: chatGptSummary(sources.rows),
    steps: journey.rows[0], suggestions: suggestions.rows, orders: summary.rows[0],
    products: products.rows,
    periods: periods.rows.map(p => ({
      key:String(p.period), dates:p.starts + ' – ' + p.ends, paid:Number(p.paid),
      revenue:Number(p.revenue), costs:Number(p.costs), missing:Number(p.missing), tagged:Number(p.tagged),
    })),
  }
}
