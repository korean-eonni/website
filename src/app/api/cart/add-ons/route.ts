import { sql } from '@vercel/postgres'
import { NextResponse } from 'next/server'
import { MAX_ADD_ON, shortTitle, isReviewedAddOn, type AddOn } from '@/lib/cartSuggestions'
import { canRecommend } from '@/lib/miniatures'
import { qualifiesForDiscount } from '@/lib/memberDiscount'
import { isPurchasable } from '@/lib/stock'

export const dynamic = 'force-dynamic'

// Public shortlist only. The browser matches it to the cart locally.
export async function GET() {
  const { rows } = await sql`
    SELECT id, name, image_url, sale_price, original_price, discount_amount, cost_price,
           is_active, stock_quantity, coming_soon
    FROM products
    WHERE category = 'Обличчя' AND is_active = 1 AND stock_quantity > 0
      AND sale_price > 0 AND sale_price <= ${MAX_ADD_ON}
  `
  const items: AddOn[] = []
  for (const row of rows) {
    if (!row.image_url || !isPurchasable(row) || !qualifiesForDiscount(row) ||
      !canRecommend({ id: row.id, name: row.name })) continue
    const title = shortTitle(row.name)
    if (isReviewedAddOn(title)) {
      items.push({ id: row.id, title, price: Number(row.sale_price), image: row.image_url })
    }
  }
  return NextResponse.json(items, { headers: { 'Cache-Control': 'no-store' } })
}
