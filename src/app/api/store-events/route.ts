import { sql } from '@vercel/postgres'
import { validVisit, requestChoices } from '@/lib/visitMetrics'
import { ensureUserSchema } from '@/lib/userStore'
import { isReviewedAddOn, shortTitle } from '@/lib/cartSuggestions'

export async function POST(request: Request) {
  if (!requestChoices(request.headers).analytics) return new Response(null, { status: 204 })
  const invalid = () => new Response(null, { status: 400 })
  if (request.headers.get('sec-fetch-site') === 'cross-site' ||
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length')) > 2048) return invalid()
  try {
    const data = await request.json()
    const visit = validVisit(data?.visit)
    const kind = data?.kind
    if (!visit || !['view_item', 'begin_checkout', 'suggest_view'].includes(kind)) return invalid()
    const product = kind === 'begin_checkout' ? '' : (data.productId ?? '')
    if (typeof product !== 'string' || product.length > 200 || (kind === 'suggest_view' && !product)) return invalid()
    await ensureUserSchema()
    if (product) {
      const { rows } = await sql`SELECT name FROM products WHERE id = ${product} AND is_active = 1`
      if (!rows[0] || (kind === 'suggest_view' && !isReviewedAddOn(shortTitle(rows[0].name)))) return invalid()
    }
    await sql`INSERT INTO store_events (visit, kind, product_id)
      VALUES (${visit}, ${kind}, ${product}) ON CONFLICT DO NOTHING`
    return new Response(null, { status: 204 })
  } catch { return invalid() }
}
