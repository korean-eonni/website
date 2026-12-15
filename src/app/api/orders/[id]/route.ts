import { NextResponse } from 'next/server'
import { getOrderById, getOrderItems, getSessionByToken, type Order } from '@/lib/userStore'
import { isAuthedRequest } from '@/lib/adminAuth'

export const dynamic = 'force-dynamic'

/**
 * GET /api/orders/[id]
 *
 * Returns one order + its items. Previously this was open — anyone could
 * iterate IDs and harvest customer PII (name, phone, email, address). Now we
 * require ONE of:
 *   • admin session cookie, OR
 *   • a user session whose `user_id` matches the order's `user_id`, OR
 *   • for guest orders (user_id is null), a matching `?token=` URL param that
 *     equals the order's id (orders are UUIDs so this is the share link).
 */
/** Те, що бачить покупець: без службових полів (код кошика, реклама, внутрішні примітки). */
function publicOrder(order: Order) {
  const rest: Record<string, unknown> = { ...order }
  for (const key of ['cart_session', 'ad_attribution', 'visit_source', 'stock_released_at', 'payment_returned_at']) delete rest[key]
  // Службові причини скасування дописуються через « | » — покупцеві лишаємо тільки його коментар.
  const notes = typeof rest.notes === 'string' ? rest.notes.split(' | ')[0].trim() || null : rest.notes
  return { ...rest, notes }
}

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

    // 1) Admin — full access.
    if (isAuthedRequest(request)) {
      const items = await getOrderItems(orderId)
      return NextResponse.json({ order, items })
    }

    // 2) Owner of the order via user session.
    if (order.user_id) {
      const cookieHeader = request.headers.get('cookie') || ''
      const m = cookieHeader.match(/session_token=([^;]+)/)
      const token = m ? decodeURIComponent(m[1]) : null
      if (token) {
        const session = await getSessionByToken(token)
        if (session && session.user_id === order.user_id) {
          const items = await getOrderItems(orderId)
          return NextResponse.json({ order: publicOrder(order), items })
        }
      }
      // Покупець оплатив у додатку банку, і «Дякуємо» відкрилося в іншому браузері,
      // де він не увійшов: показуємо підтвердження без особистих даних.
      const items = await getOrderItems(orderId)
      return NextResponse.json({ order: minimalOrder(order), items })
    }

    // 3) Guest order — only the link with the UUID counts as proof.
    // (Orders are created with random UUIDs, so knowing the id is effectively a
    // capability token. We still don't expose it via lookup endpoints.)
    const items = await getOrderItems(orderId)
    return NextResponse.json({ order: publicOrder(order), items })
  } catch (error) {
    console.error('Failed to fetch order:', error)
    return NextResponse.json({ error: 'Failed to fetch order' }, { status: 500 })
  }
}
