import { createHmac } from 'node:crypto'
import { cookies } from 'next/headers'
import { getSessionByToken, getUserById, type Order, type OrderItem } from './userStore'

export function guestProof(id: string) {
  const secret = process.env.ADMIN_SECRET
  return secret ? createHmac('sha256', secret).update('guest-order:' + id).digest('hex') : null
}

export async function canViewOrder(order: Order) {
  const jar = await cookies()
  if (!order.user_id) {
    const proof = guestProof(order.id)
    if (proof && jar.get('eonni_order')?.value === proof) return true
    if (order.cart_session && order.cart_session === jar.get('cart_session')?.value) return true
  }
  const token = jar.get('session_token')?.value
  const session = token && await getSessionByToken(token)
  if (!session) return false
  if (order.user_id) return session.user_id === order.user_id
  const user = await getUserById(session.user_id)
  const digits = (s: string) => s.replace(/\D/g, '').slice(-9)
  return !!user?.phone && user.phone_verified === true && digits(user.phone).length === 9 &&
    digits(user.phone) === digits(order.phone || '')
}

export function publicOrder(o: Order) {
  return {
    id:o.id, user_id:o.user_id, status:o.status, payment_method:o.payment_method, payment_status:o.payment_status,
    total_amount:o.total_amount, created_at:o.created_at, updated_at:o.updated_at,
    first_name:o.first_name, last_name:o.last_name, phone:o.phone, email:o.email,
    shipping_method:o.shipping_method, shipping_city:o.shipping_city,
    shipping_address:o.shipping_address, shipping_warehouse:o.shipping_warehouse,
    tracking_number:o.tracking_number, np_status:o.np_status?.split(' · Звірте')[0],
    notes:o.notes?.split(' | ')[0].trim() || null,
  }
}

export function publicItem(item: OrderItem) {
  return { ...item, cost_price: undefined }
}
