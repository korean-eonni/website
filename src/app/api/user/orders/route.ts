import { publicItem, publicOrder } from '@/lib/storefrontOrder'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import {
  getSessionByToken,
  getUserById,
  getUserOrders,
  getGuestOrdersByPhone,
  getOrderItems,
  type Order,
} from '@/lib/userStore'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('session_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const session = await getSessionByToken(token)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const user = await getUserById(session.user_id)

    // Замовлення з цього акаунта + гостьові замовлення на цей номер, але лише якщо
    // номер підтверджено SMS-кодом (10.12.2026) — інакше, зареєструвавшись на чужий
    // номер, можна було побачити чужі замовлення. Пошта не підтверджується, тож за
    // email гостьові замовлення більше не підтягуємо.
    const buckets = await Promise.all([
      getUserOrders(session.user_id),
      user?.phone && user.phone_verified === true ? getGuestOrdersByPhone(user.phone) : Promise.resolve([] as Order[]),
    ])

    // De-duplicate by order id, then sort newest → oldest.
    const byId = new Map<string, Order>()
    for (const bucket of buckets) {
      for (const order of bucket) byId.set(order.id, order)
    }
    const orders = Array.from(byId.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )

    // Attach items to each order.
    const ordersWithItems = await Promise.all(
      orders.map(async (order) => {
        const items = await getOrderItems(order.id)
        return { ...publicOrder(order), items: items.map(publicItem) }
      })
    )

    return NextResponse.json(ordersWithItems)
  } catch (error: any) {
    console.error('Failed to fetch orders:', error)
    return NextResponse.json({ error: 'Не вдалося завантажити замовлення' }, { status: 500 })
  }
}
