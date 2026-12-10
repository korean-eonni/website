import { redirect } from 'next/navigation'

// 10.12.2026: стара сторінка «Відстежити замовлення» не шукала замовлення (завжди писала
// «не знайдено»). Замовлення видно в кабінеті — ведемо туди.
export default function OrdersPage() {
  redirect('/account?tab=orders')
}
