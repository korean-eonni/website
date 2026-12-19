import { canViewOrder, publicItem, publicOrder } from '@/lib/storefrontOrder'
import { saleId } from '@/lib/checkbox'
import { sql } from '@vercel/postgres'
import { NextResponse } from 'next/server'
import { getOrderById, getOrderItems, type Order } from '@/lib/userStore'
import { isAuthedRequest } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

/** Без особистих даних — для власника акаунта, що відкрив «Дякуємо» в іншому браузері (додаток банку). */
function minimalOrder(order: Order) {
  return {
    id: order.id,
    status: order.status,
    payment_status: order.payment_status,
    payment_method: order.payment_method,
    total_amount: order.total_amount,
    created_at: order.created_at,
    shipping_method: order.shipping_method,
    limited: true,
  }
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const orderId = params.id
    const order = await getOrderById(orderId)
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    }

    const admin = isAuthedRequest(request)
    if (!admin && !await canViewOrder(order)) {
      return NextResponse.json({ order: minimalOrder(order), items: [] })
    }
    const [items, receipt, serverChannels] = await Promise.all([
      getOrderItems(orderId),
      sql`SELECT fiscal_code FROM eonni_receipts WHERE order_id = ${orderId}`,
      !admin && order.payment_status === 'paid'
        ? sql`SELECT channel FROM paid_conversions WHERE order_id = ${orderId}`.then(r => r.rows.map(row => row.channel))
        : [],
    ])
    const receiptUrl = receipt.rows[0]?.fiscal_code
      ? 'https://api.checkbox.ua/api/v1/receipts/' + saleId(orderId) + '/pdf' : null
    return NextResponse.json({
      adminView: admin,
      serverChannels,
      order: admin ? order : publicOrder(order),
      items: admin ? items : items.map(publicItem),
      receiptUrl, receiptQueued: receipt.rows.length > 0,
    }, { headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('Failed to fetch order:', error)
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 })
  }
}
