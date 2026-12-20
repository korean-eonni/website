'use client'

import { browserChoices, trackStep } from '@/lib/visitMetrics'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { GOOGLE_ADS_PURCHASE_SEND_TO } from '@/components/analytics/GoogleTag'
import { metaTrack } from '@/lib/metaPixel'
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


const prefix = 'eonni:await:'
const valid = /^ORD-[A-Z0-9]+-[A-Z0-9]+$/

export function funnel(event: string, params: Record<string,unknown>) {
  try {
    if (event === 'view_item' || event === 'begin_checkout') trackStep(event)
    if (!browserChoices()?.ads) return
    const w = window as Window & { dataLayer?: unknown[] }
    w.dataLayer = w.dataLayer || []
    w.dataLayer.push({ ecommerce: null })
    w.dataLayer.push({ event, ecommerce: { currency: 'UAH', ...params } })
  } catch { /* Analytics must never interrupt checkout. */ }
}

export function rememberOrder(id: string, method: string, value: number, adsAtCheckout: boolean) {
  if (!valid.test(id)) return
  if (adsAtCheckout) funnel('order_created', { transaction_id:id, payment_type:method, value })
  try {
    if (adsAtCheckout && browserChoices()?.ads) localStorage.setItem('eonni:ads-order:' + id, '1')
    localStorage.setItem(prefix + id, String(Date.now()))
    window.dispatchEvent(new Event('eonni:order-created'))
  } catch {}
}

async function check(id: string) {
  const key = prefix + id
  const marker = 'eonni:ads-order:' + id
  const done = () => { localStorage.removeItem(key); localStorage.removeItem(marker) }
  const since = Number(localStorage.getItem(key))
  if (!since || Date.now() - since > 60 * 86400000) return done()
  const res = await fetch('/api/orders/' + id, { cache:'no-store' })
  if (!res.ok) return
  const data = await res.json()
  const o: Order = data.order
  if (data.adminView || !o || o.limited || o.id !== id || !localStorage.getItem(key)) return
  if (o.status === 'cancelled' || ['failed','refunded'].includes(o.payment_status)) {
    if (localStorage.getItem(marker)) funnel(o.payment_status === 'refunded' ? 'refunded' : 'cancelled', { transaction_id:id })
    return done()
  }
  const value = Number(o.total_amount)
  if (o.payment_status !== 'paid' || !(value > 0)) return
  const w = window as Window & { gtag?: (...args: unknown[]) => void }
  const google = 'ads_conv_' + id
  const meta = 'meta_purchase_' + id
  const params = { value, currency:'UAH', transaction_id:id }
  if (!localStorage.getItem(google) && !localStorage.getItem(meta)) {
    window.dispatchEvent(new CustomEvent('eonni:paid', { detail:o }))
    if (localStorage.getItem(marker)) funnel('payment_confirmed', { ...params, payment_type:o.payment_method })
  }
  if (!browserChoices()?.ads || !localStorage.getItem(marker)) return done()
  // A channel delegated at checkout stays server-owned across visits and retries.
  if (data.serverChannels?.includes('google')) localStorage.setItem(google,'1')
  if (data.serverChannels?.includes('meta')) localStorage.setItem(meta,'1')
  if (!localStorage.getItem(google) && typeof w.gtag === 'function') {
    const user = buildEnhancedConversionData(o)
    w.gtag('event','conversion',{ ...params, send_to: GOOGLE_ADS_PURCHASE_SEND_TO, ...(user ? {user_data:user} : {}) })
    localStorage.setItem(google,'1')
  }
  if (!localStorage.getItem(meta) && metaTrack('Purchase', {
    value, currency:'UAH', content_type:'product',
    content_ids:data.items.filter((i:{price:number}) => Number(i.price)>0).map((i:{product_id:string}) => i.product_id),
  },id)) localStorage.setItem(meta,'1')
  if (localStorage.getItem(google) && localStorage.getItem(meta)) done()
}

export default function PurchaseTracker() {
  const path = usePathname()
  useEffect(() => {
    if (path?.startsWith('/admin')) return
    let timers: number[] = []
    const poll = () => {
      if (document.hidden) return
      try {
        for (const k of Object.keys(localStorage)) {
          if (!k.startsWith(prefix)) continue
          const id = k.slice(prefix.length)
          if (!valid.test(id)) continue
          const work = () => check(id).catch(() => {})
          if (navigator.locks) void navigator.locks.request(k, work).catch(() => {})
          else void work()
        }
      } catch {}
    }
    const clear = () => timers.forEach(t => window.clearTimeout(t))
    const start = () => {
      clear()
      try { if (!Object.keys(localStorage).some(k => k.startsWith(prefix))) return } catch { return }
      timers = [500,3500,10000,30000,90000,300000].map(ms => window.setTimeout(poll,ms))
    }
    start()
    window.addEventListener('eonni:order-created',start)
    document.addEventListener('visibilitychange',start)
    return () => {
      clear()
      window.removeEventListener('eonni:order-created',start)
      document.removeEventListener('visibilitychange',start)
    }
  }, [path])
  return null
}
