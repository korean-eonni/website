import { NextResponse } from 'next/server'
import { sql } from '@vercel/postgres'
import { unstable_noStore as noStore } from 'next/cache'
import { decodeRouteId } from '@/lib/routeParams'
import { BOX_ITEMS, separatePrice } from '@/lib/giftSets'
import { PRIVATE_PRODUCT_COLUMNS } from '@/lib/productStore'

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const fetchCache = 'force-no-store'

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    noStore()
    const id = decodeRouteId(params.id)

    const result = await sql`
      SELECT * FROM products WHERE id = ${id}
    `

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      )
    }

    const product = { ...result.rows[0] }
    // Собівартість і постачальник — лише для адмінки, не для публічного API.
    for (const col of PRIVATE_PRODUCT_COLUMNS) delete product[col]

    if (Object.prototype.hasOwnProperty.call(BOX_ITEMS,id)) {
      const ids = BOX_ITEMS[id]
      const parts = await sql<{id:string; sale_price:number}>`SELECT id, sale_price FROM products
        WHERE id IN (${ids[0]},${ids[1]},${ids[2]},${ids[3]})`
      product.separatePrice = separatePrice(id, parts.rows)
    }
    return NextResponse.json(product, {
      headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' },
    })
  } catch (error: any) {
    console.error('Error fetching product:', error)
    return NextResponse.json(
      { error: 'Сталася помилка. Спробуйте ще раз.' },
      { status: 500 }
    )
  }
}

