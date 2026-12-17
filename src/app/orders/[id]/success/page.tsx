'use client'

import Receipt from '../Receipt'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Footer from '@/components/layout/Footer'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import Link from 'next/link'
import Image from 'next/image'
import { GOOGLE_ADS_PURCHASE_SEND_TO } from '@/components/analytics/GoogleTag'
import { metaTrack } from '@/lib/metaPixel'
import { forgetPendingPayment } from '@/components/PendingPaymentWatcher'

type Order = {
  id: string
  status: string
  total_amount: number
  shipping_method: string
  shipping_city: string | null
  shipping_warehouse: string | null
  payment_method: string
  payment_status: string
  first_name: string
  last_name: string
  phone: string
  email: string
  created_at: string
  /** Відкрито без входу в акаунт: особисті дані не надсилаються. */
  tracking_number?: string | null
  limited?: boolean
}

type OrderItem = {
  id: string
  product_name: string
  product_image: string | null
  quantity: number
  price: number
}

/** Ukrainian phone → E.164 (+380XXXXXXXXX), or undefined if it doesn't look valid. */
function toE164(phone: string | null | undefined): string | undefined {
  const digits = (phone || '').replace(/\D/g, '')
  if (/^380\d{9}$/.test(digits)) return `+${digits}`
  if (/^0\d{9}$/.test(digits)) return `+38${digits}`
  if (/^\d{9}$/.test(digits)) return `+380${digits}`
  return undefined
}

/** user_data for Google Ads enhanced conversions (hashed by gtag before sending). */
function buildEnhancedConversionData(order: Order) {
  const email = (order.email || '').trim().toLowerCase()
  const phone = toE164(order.phone)
  const first = (order.first_name || '').trim()
  const last = (order.last_name || '').trim()
  if (!email && !phone) return null
  return {
    ...(email ? { email } : {}),
    ...(phone ? { phone_number: phone } : {}),
    ...(first || last
      ? { address: { first_name: first, last_name: last, country: 'UA' } }
      : {}),
  }
}

export default function OrderSuccessPage() {
  const params = useParams()
  const orderId = params.id as string
  const [queued, setQueued] = useState(false)
  const [receipt, setReceipt] = useState<string | null>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [items, setItems] = useState<OrderItem[]>([])
  const [loading, setLoading] = useState(true)
  const { refreshCart, removePromo, clearGlobeGift } = useCart()
  const { refresh: refreshAuth } = useAuth()

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        const res = await fetch(`/api/orders/${orderId}`)
        if (res.ok) {
          const data = await res.json()
          setQueued(!!data.receiptQueued)
          setReceipt(data.receiptUrl || null)
          setOrder(data.order)
          setItems(data.items || [])
        }
      } catch (error) {
        console.error('Failed to fetch order:', error)
      } finally {
        setLoading(false)
      }
    }

    if (orderId) {
      forgetPendingPayment()
      fetchOrder()
    }
  }, [orderId])

  // Оплата карткою: покупець повернувся з Platon на «Дякуємо» — повідомляємо
  // сайт, щоб замовлення не скасувалося автоматично, поки чекаємо підтвердження
  // від Platon (і щоб в адмінці було видно «Оплачено онлайн»).
  useEffect(() => {
    if (!order || order.payment_method !== 'platon' || order.payment_status !== 'pending') return
    fetch(`/api/orders/${order.id}/returned`, { method: 'POST' }).catch(() => {})
  }, [order])

  // Google Ads: конверсія «Покупка» — один раз на замовлення, із сумою і номером.
  useEffect(() => {
    if (!order || order.payment_status === 'failed') return
    const key = `ads_conv_${order.id}`
    try {
      if (localStorage.getItem(key)) return
    } catch {}
    const w = window as unknown as { gtag?: (...args: unknown[]) => void; dataLayer?: unknown[] }
    const params = {
      send_to: GOOGLE_ADS_PURCHASE_SEND_TO,
      value: Number(order.total_amount) || 0,
      currency: 'UAH',
      transaction_id: String(order.id),
    }
    // Розширені конверсії: gtag сам нормалізує й хешує (SHA-256) ці дані перед
    // відправкою — у Google не йде відкритий email чи телефон.
    const userData = buildEnhancedConversionData(order)
    if (typeof w.gtag === 'function') {
      if (userData) w.gtag('set', 'user_data', userData)
      w.gtag('event', 'conversion', params)
    } else {
      w.dataLayer = w.dataLayer || []
      if (userData) w.dataLayer.push(['set', 'user_data', userData])
      w.dataLayer.push(['event', 'conversion', params])
    }
    try {
      localStorage.setItem(key, '1')
    } catch {}
  }, [order])

  // Піксель Meta: «Покупка» — один раз на замовлення (eventID = номер замовлення).
  useEffect(() => {
    if (!order || order.payment_status === 'failed') return
    const key = `meta_purchase_${order.id}`
    try {
      if (localStorage.getItem(key)) return
    } catch {}
    metaTrack(
      'Purchase',
      { value: Number(order.total_amount) || 0, currency: 'UAH', content_type: 'product' },
      String(order.id),
    )
    try {
      localStorage.setItem(key, '1')
    } catch {}
  }, [order])

  // Кошик для онлайн-оплати чистить callback Platon уже після підтвердження,
  // тож на цій сторінці треба просто перечитати його з сервера — інакше в
  // шапці ще висіли б старі цифри.
  useEffect(() => {
    void refreshCart()
  }, [refreshCart])

  // Оплата карткою пройшла — тепер «витрачаємо» промокод, подарунок з кулі й знижку
  // Skin Test (для оплати при отриманні це робиться одразу на оформленні).
  useEffect(() => {
    if (!order || order.payment_method !== 'platon' || order.payment_status === 'failed') return
    removePromo()
    clearGlobeGift()
    try { localStorage.removeItem('eonni_promo') } catch { /* ignore */ }
    void refreshAuth()
  }, [order, removePromo, clearGlobeGift, refreshAuth])

  const paymentMethodLabels: Record<string, string> = {
    cash_on_delivery: 'Накладний платіж',
    platon: 'Оплата карткою онлайн',
    card: 'Оплата на картку',
    bank_transfer: 'Оплата на розрахунковий рахунок ФОП',
  }

  const shippingMethodLabels: Record<string, string> = {
    nova_poshta: 'Нова Пошта',
    ukrposhta: 'Укрпошта',
  }

  return (
    <main className="min-h-screen bg-[#F8F7FB]">
      <section className="py-12 sm:py-20">
        <div className="max-w-[800px] mx-auto px-6">
          {loading ? (
            <div className="text-center py-20">
              <div className="animate-spin w-10 h-10 border-2 border-[#4348AE] border-t-transparent rounded-full mx-auto" />
            </div>
          ) : !order ? (
            <div className="text-center py-20">
              <h1 className="font-bebas text-[40px] text-black mb-4">Замовлення не знайдено</h1>
              <Link href="/" className="text-[#4348AE] hover:underline">
                Повернутися на головну
              </Link>
            </div>
          ) : (
            <>
              {/* Success Header */}
              <div className="text-center mb-10">
                <div className="w-20 h-20 mx-auto mb-6 bg-[#D1FAE5] rounded-full flex items-center justify-center">
                  <svg className="w-10 h-10 text-[#059669]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h1 className="font-bebas uppercase text-[44px] leading-[48px] sm:text-[56px] sm:leading-[60px] text-black mb-4">
                  Ура, ваше замовлення прийняте!
                </h1>
                <p className="text-[18px] font-semibold text-black">
                  № {order.id}
                </p>
                <p className="mt-3 text-[18px] text-[#666] max-w-md mx-auto">
                  <Link className="underline text-[#4348AE]" href={order.limited ? '/account?tab=orders' : '/orders/' + order.id}>
                    {order.limited ? 'Увійти, щоб переглянути замовлення' : 'Переглянути замовлення та доставку'}
                  </Link>{' '}
                  <span className="text-[#E84A8A]" aria-hidden="true">&#9829;</span>
                </p>
              </div>

              {/* Order Details */}
              <div className="bg-[#E2F9FF] rounded-[24px] p-6 sm:p-8 shadow-sm mb-6">
                <h2 className="font-bebas text-[28px] text-black mb-6">Що в посилці</h2>

                {/* Items */}
                <div className="space-y-4 mb-6 pb-6 border-b border-[#E5E5E5]">
                  {items.map((item) => (
                    <div key={item.id} className="flex gap-4">
                      <div className="relative w-[60px] h-[60px] bg-[#F8F7FB] rounded-lg overflow-hidden flex-shrink-0">
                        {item.product_image && (
                          <Image
                            src={item.product_image}
                            alt={item.product_name}
                            fill
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="flex-grow">
                        <p className="text-[14px] text-black">{item.product_name}</p>
                        <p className="text-[13px] text-[#666]">Кількість: {item.quantity}</p>
                      </div>
                      <p className="font-medium">₴{(item.price * item.quantity).toFixed(0)}</p>
                    </div>
                  ))}
                </div>

                {/* Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-[14px] text-[#999] uppercase tracking-wider mb-3">Доставка</h3>
                    <p className="font-medium">{shippingMethodLabels[order.shipping_method] || order.shipping_method}</p>
                    {order.shipping_city && <p className="text-[14px] text-[#666] mt-1">{order.shipping_city}</p>}
                    {order.shipping_warehouse && <p className="text-[14px] text-[#666]">{order.shipping_warehouse}</p>}
                  </div>
                  <div>
                    <h3 className="text-[14px] text-[#999] uppercase tracking-wider mb-3">Оплата</h3>
                    <p className="font-medium">{paymentMethodLabels[order.payment_method] || order.payment_method}</p>
                    {order.payment_method === 'card' && (
                      <div className="mt-3 p-3 bg-[#FEF3C7] rounded-lg">
                        <p className="text-[13px] text-[#B45309]">
                          Реквізити для оплати будуть надіслані на ваш email
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {order.tracking_number && <a className="mt-4 block text-[#4348AE] underline" href={'https://tracking.novaposhta.ua/#/uk/' + order.tracking_number} target="_blank" rel="noreferrer">Відстежити ТТН {order.tracking_number} ↗</a>}
                {!order.limited && <Receipt key={order.id} order={order} queued={queued} initial={receipt} />}

                {/* Total */}
                <div className="mt-6 pt-6 border-t border-[#E5E5E5] flex justify-between items-center">
                  <span className="text-[18px] font-medium">Загальна сума:</span>
                  <span className="font-bebas text-[32px]">₴{order.total_amount.toFixed(0)}</span>
                </div>
              </div>

              {/* Contact Info */}
              {!order.limited && (
              <div className="bg-[#E2F9FF] rounded-[24px] p-6 sm:p-8 shadow-sm mb-6">
                <h2 className="font-bebas text-[28px] text-black mb-6">Контактна інформація</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-[14px] text-[#999]">Отримувач</p>
                    <p className="font-medium">{order.first_name} {order.last_name}</p>
                  </div>
                  <div>
                    <p className="text-[14px] text-[#999]">Телефон</p>
                    <p className="font-medium">{order.phone}</p>
                  </div>
                  <div>
                    <p className="text-[14px] text-[#999]">Email</p>
                    <p className="font-medium">{order.email}</p>
                  </div>
                </div>
              </div>

              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link
                  href="/catalog"
                  className="px-8 py-4 bg-[#4348AE] text-white text-center font-semibold rounded-lg hover:bg-[#373B8A] transition-colors"
                >
                  Продовжити покупки
                </Link>
                <Link
                  href="/account"
                  className="px-8 py-4 border border-[#4348AE] text-[#4348AE] text-center font-semibold rounded-lg hover:bg-[#F5F3FF] transition-colors"
                >
                  Мої замовлення
                </Link>
              </div>
            </>
          )}
        </div>
      </section>

      <Footer />
    </main>
  )
}

