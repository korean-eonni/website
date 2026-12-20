'use client'

import { trackStep } from '@/lib/visitMetrics'
import { useEffect, useState, useRef } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import { FIRST_TIER, SECOND_TIER, cartDiscountLines, previewAddOn } from '@/lib/memberDiscount'
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping'
import { isUnavailable } from '@/lib/stock'
import { cartTheme, MAX_ADD_ON, pickAddOn, type AddOn } from '@/lib/cartSuggestions'
import { skinSavingsFor } from '@/lib/useSkinPromo'
import type { SkinPromo } from '@/lib/skinTestPricing'

const money = (n: number) => n.toLocaleString('uk-UA') + ' грн'

function Impression({ id }: { id: string }) {
  const marker = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const card = marker.current?.parentElement
    if (!card || !window.IntersectionObserver) return
    let visible = false
    const report = () => {
      if (!visible || document.visibilityState !== 'visible') return
      trackStep('suggest_view', id)
      observer.disconnect()
      document.removeEventListener('visibilitychange', report)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.5
      report()
    }, { threshold: 0.5 })
    document.addEventListener('visibilitychange', report)
    observer.observe(card)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', report)
    }
  }, [id])
  return <span ref={marker} hidden />
}

export default function CartSuggestion({ promo, onNavigate }: {
  promo: SkinPromo | null; onNavigate?: () => void
}) {
  const { items, subtotal, addToCart, loading } = useCart()
  const { isMember, discountEligible, loading: checking } = useAuth()
  const [options, setOptions] = useState<AddOn[]>([])
  const [busy, setBusy] = useState(false)
  const [dismissed, setDismissed] = useState('')
  const canClaim = !isMember || discountEligible
  const threshold = Math.min(...[FREE_SHIPPING_THRESHOLD, ...(canClaim ? [FIRST_TIER, SECOND_TIER] : [])]
    .filter(t => t > subtotal))
  const gap = threshold - subtotal
  const basket = items.map(i => ({ id: i.product_id, name: i.product?.name || '' }))
  const theme = cartTheme(basket.map(p => p.name))
  const ready = !loading && !checking && gap <= MAX_ADD_ON && !!theme &&
    !items.some(i => !i.product || isUnavailable(i.product) || i.quantity > Number(i.product.stock_quantity))
  useEffect(() => {
    setOptions([])
    if (!ready) return
    const request = new AbortController()
    fetch('/api/cart/add-ons', { cache: 'no-store', signal: request.signal })
      .then(r => r.ok ? r.json() : [])
      .then(data => { if (!request.signal.aborted && Array.isArray(data)) setOptions(data) })
      .catch(() => { /* optional suggestion, never block checkout */ })
    return () => { request.abort() }
  }, [ready, subtotal, theme?.label])

  if (!ready || !theme || dismissed === theme.label) return null
  const offer = pickAddOn(options, theme.titles, basket, gap)
  if (!offer) return null
  const lines = cartDiscountLines(items)
  const extra = { productId: offer.id, price: offer.price, quantity: 1, eligible: true }
  const preview = previewAddOn(lines, extra, canClaim, !isMember, skinSavingsFor(promo, lines),
    skinSavingsFor(promo, [...lines, extra]), FREE_SHIPPING_THRESHOLD)
  if (!preview) return null
  const href = '/product/' + encodeURIComponent(offer.id)
  const compact = !!onNavigate
  const add = async () => {
    if (busy) return
    setBusy(true)
    try {
      if (!await addToCart(offer.id, 1, true)) setOptions([])
    } finally { setBusy(false) }
  }

  return (
    <aside aria-label="Доповнення до догляду"
      className={`relative rounded-2xl border border-[#DCD9F7] bg-[#F7F6FF] text-[#302F4B] ${compact ? 'mx-3 my-3 p-3' : 'mt-5 p-4 sm:p-5'}`}>
      <Impression id={offer.id} />
      <button type="button" aria-label="Приховати рекомендацію" onClick={() => setDismissed(theme.label)}
        className="absolute right-0 top-0 h-10 w-10 rounded-full text-lg text-[#565674] hover:text-black">×</button>
      <p className="mb-2 pr-7 text-sm font-semibold text-[#4348AE]">{theme.label}</p>
      <div className="flex items-center gap-3">
        <Link href={href} onClick={onNavigate} aria-label={offer.title}
          className={`relative shrink-0 overflow-hidden rounded-xl bg-white ${compact ? 'h-14 w-14' : 'h-[72px] w-[72px]'}`}>
          <Image src={offer.image} fill alt="" className="object-contain" sizes="72px" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={href} onClick={onNavigate} className="block text-sm font-semibold leading-5 hover:underline">{offer.title}</Link>
          <p className="mt-0.5 text-sm">{money(offer.price)}</p>
        </div>
        {!compact && <button type="button" disabled={busy} onClick={add}
          className="hidden rounded-xl bg-[#4348AE] px-5 py-3 text-sm font-semibold text-white hover:bg-[#35398D] disabled:opacity-60 sm:block">
          {busy ? 'Додаю…' : 'Додати'}
        </button>}
      </div>
      <div className="mt-3 border-t border-[#DFDDF5] pt-2 text-[13px] leading-5">
        {preview.tier > 0 && <p>Перше замовлення після входу · <strong>−{preview.tier}%</strong>{preview.excluded ? ' на товари, що беруть участь' : ''}</p>}
        {preview.shipping && <p className="font-semibold text-[#17624D]">Безкоштовна доставка</p>}
        <p>З цим товаром <strong>{money(preview.total)}</strong>
          {preview.difference > 0 && (!preview.guestTotal || subtotal === preview.total - preview.difference) &&
            <> (+{money(preview.difference)})</>}
        </p>
        {preview.guestTotal !== null && <p>Без входу з цим товаром — {money(preview.guestTotal)}</p>}
      </div>
      <button type="button" disabled={busy} onClick={add}
        className={`mt-3 w-full rounded-xl bg-[#4348AE] py-3 text-sm font-semibold text-white hover:bg-[#35398D] disabled:opacity-60 ${compact ? '' : 'sm:hidden'}`}>
        {busy ? 'Додаю…' : 'Додати до кошика'}
      </button>
    </aside>
  )
}
