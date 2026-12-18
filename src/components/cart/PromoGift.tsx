'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useCart } from '@/contexts/CartContext'
import { PROMO_MIN_SUBTOTAL } from '@/lib/promoCodes'
import { GLOBE_ENABLED, GLOBE_GIFTS } from '@/lib/globeGift'
import { VITA_ID, VITA_NAME } from '@/lib/vitaGift'

export function VitaGiftRow({ total }: { total: number }) {
  const { hasVitaGift } = useCart()
  if (!hasVitaGift(total)) return null
  return (
    <div className="flex items-center gap-3 py-3" aria-live="polite">
      <Image src="/vita-gift.webp" width={64} height={64} alt="" className="rounded-lg bg-white" />
      <div className="min-w-0 flex-1 text-sm">
        <Link href={`/product/${VITA_ID}`} className="hover:text-[#4348AE]">{VITA_NAME}</Link>
        <p className="text-xs font-semibold text-[#4348AE]">У подарунок · 1 упаковка</p>
      </div>
      <span className="font-semibold text-[#4348AE]">0 ₴</span>
    </div>
  )
}

/** Мінімалістичний подаруночок — тонка лінія, рожевий акцент. */
export function GiftIcon({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="#E84A8A" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="16" y="28" width="32" height="22" rx="2" />
      <rect x="13" y="21" width="38" height="7" rx="2" />
      <path d="M32 21v29" />
      <path d="M32 21c-3-6-11-7-11-2 0 3 6 2 11 2zM32 21c3-6 11-7 11-2 0 3-6 2-11 2z" />
    </svg>
  )
}

/** Рядок подарунка за промокодом у списку товарів кошика. */
export function PromoGiftRow({ compact = false }: { compact?: boolean }) {
  const { promoGift, promoCode, promoGiftProductId, promoGiftImage } = useCart()
  if (!promoGift) return null
  const box = compact ? 'w-[64px] h-[64px]' : 'w-[100px] h-[100px]'
  const href = promoGiftProductId ? `/product/${promoGiftProductId}` : null
  const photo = (
    <div className={`${box} relative rounded-lg bg-white ring-1 ring-[#FFD6E6] flex-shrink-0 overflow-hidden`}>
      {promoGiftImage ? (
        <Image src={promoGiftImage} alt={promoGift} fill className="object-cover" sizes="100px" />
      ) : (
        <div className="w-full h-full bg-[#FFF3F7] p-3"><GiftIcon /></div>
      )}
      {/* маленький подаруночок у кутку */}
      <span className="absolute top-1 left-1 w-6 h-6 rounded-full bg-white/90 p-0.5 shadow-sm"><GiftIcon /></span>
    </div>
  )
  const title = <p className={`font-gilroy ${compact ? 'text-[14px]' : 'text-[16px]'} text-black line-clamp-2 ${href ? 'hover:text-[#4348AE]' : ''}`}>{promoGift}</p>
  return (
    <div className={`${compact ? 'py-3' : 'py-6'} flex items-center gap-4`}>
      {href ? <Link href={href}>{photo}</Link> : photo}
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        {href ? <Link href={href}>{title}</Link> : title}
        <span className="inline-flex w-fit items-center rounded-full bg-[#FFE8F0] px-2.5 py-0.5 text-[12px] font-semibold text-[#E84A8A]">
          Подарунок за промокодом {promoCode}
        </span>
      </div>
      <span className="font-semibold text-[#E84A8A]">₴0</span>
    </div>
  )
}

/** Рядок маски, обраної в новорічній сніжній кулі (0 ₴, одна на замовлення). */
export function GlobeGiftRow({ compact = false }: { compact?: boolean }) {
  const { globeGift, items, clearGlobeGift } = useCart()
  if (!globeGift || items.length === 0) return null
  const box = compact ? 'w-[64px] h-[64px]' : 'w-[100px] h-[100px]'
  const href = `/product/${globeGift.productId}`
  return (
    <div className={`${compact ? 'py-3' : 'py-6'} flex items-center gap-4`}>
      <Link href={href} className={`${box} relative rounded-lg bg-[#F4F0FF] ring-1 ring-[#DCD3F7] flex-shrink-0 overflow-hidden`}>
        <Image src={globeGift.image} alt={globeGift.name} fill className="object-contain p-1.5" sizes="100px" />
        <span className="absolute top-1 left-1 w-6 h-6 rounded-full bg-white/90 p-0.5 shadow-sm"><GiftIcon /></span>
      </Link>
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <Link href={href}>
          <p className={`font-gilroy ${compact ? 'text-[14px]' : 'text-[16px]'} text-black line-clamp-2 hover:text-[#4348AE]`}>
            {globeGift.short} · {globeGift.name}
          </p>
        </Link>
        <span className="inline-flex w-fit items-center rounded-full bg-[#EEE8FF] px-2.5 py-0.5 text-[12px] font-semibold text-[#6A55B8]">
          Подарунок зі сніжної кулі
        </span>
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <span className="font-semibold text-[#6A55B8]">₴0</span>
        <button
          type="button"
          onClick={clearGlobeGift}
          title="Прибрати маску й струснути кулю ще раз"
          className="text-[12px] text-[#999] hover:text-[#DC2626] underline"
        >
          Прибрати
        </button>
      </div>
    </div>
  )
}

/** Сигнал для SnowGlobeGift: відкрити кулю (з кошика). */
export const OPEN_GLOBE_EVENT = 'eonni:open-globe'

/**
 * Ненав'язливе нагадування в кошику: маску ще не обрано — можна струснути кулю.
 * Показується лише коли в кошику є товари, а подарунка з кулі ще немає.
 */
export function GlobeGiftInvite({ compact = false, emptyCart = false }: { compact?: boolean; emptyCart?: boolean }) {
  const { globeGift, items } = useCart()
  // emptyCart — варіант для порожнього кошика (09.12: куля тепер лише в кошику)
  if (!GLOBE_ENABLED || globeGift || (!emptyCart && items.length === 0)) return null
  return (
    <div className={`${compact ? 'py-2.5' : 'py-4'} flex items-center gap-3 ${emptyCart ? `text-left rounded-[16px] bg-[#F4F0FF] ring-1 ring-[#DCD3F7] px-4 mx-auto ${compact ? 'mt-4' : 'mb-8 max-w-md'}` : ''}`}>
      <span className={`${compact ? 'h-8 w-8' : 'h-9 w-9'} grid flex-shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#F7F2FF,#C9BAEE_70%,#A693DE)]`}>
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
          <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M12 3l-2 2m2-2 2 2m-2 16-2-2m2 2 2-2" />
        </svg>
      </span>
      <p className={`flex-1 min-w-0 ${compact ? 'text-[13px]' : 'text-[14px]'} text-[#6A55B8]`}>Твій подарунок ще в кулі</p>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_GLOBE_EVENT))}
        className={`flex-shrink-0 rounded-full bg-[#F1ECFF] px-3.5 py-1.5 ${compact ? 'text-[12px]' : 'text-[13px]'} font-semibold text-[#6A55B8] ring-1 ring-[#DCD3F7] hover:bg-[#E8E0FF] transition-colors`}
      >
        Струснути кулю
      </button>
    </div>
  )
}

/** Порожній кошик, але маску в кулі вже обрано: показуємо, що подарунок чекає. */
export function GlobeGiftWaiting({ compact = false }: { compact?: boolean }) {
  const { globeGift, items, clearGlobeGift } = useCart()
  if (!globeGift || items.length > 0) return null
  return (
    <div className={`mx-auto flex items-center gap-3 rounded-[16px] bg-[#F4F0FF] ring-1 ring-[#DCD3F7] text-left ${compact ? 'p-3 mt-4' : 'p-4 mb-8 max-w-md'}`}>
      <div className={`${compact ? 'w-[52px] h-[52px]' : 'w-[72px] h-[72px]'} relative flex-shrink-0`}>
        <Image src={globeGift.image} alt={globeGift.name} fill className="object-contain" sizes="72px" />
      </div>
      <div className="min-w-0">
        <p className={`font-semibold text-[#6A55B8] ${compact ? 'text-[13px]' : 'text-[15px]'}`}>Твій подарунок зі сніжної кулі чекає тут</p>
        <p className={`text-[#555] ${compact ? 'text-[12px]' : 'text-[14px]'} leading-snug mt-0.5`}>
          {globeGift.short} · {globeGift.name}. Додай будь-який товар, і маска приїде разом із замовленням.
        </p>
        <button type="button" onClick={clearGlobeGift} className="mt-1 text-[12px] text-[#999] hover:text-[#DC2626] underline">
          Прибрати
        </button>
      </div>
    </div>
  )
}

/** Плашка «Ввести промокод» — лише коли товарів від 3000 ₴. */
export default function PromoCodeBox() {
  const { subtotal, promoCode, promoGift, applyPromo, removePromo } = useCart()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (subtotal < PROMO_MIN_SUBTOTAL) return null

  if (promoCode && promoGift) {
    return (
      <div className="mb-4 flex items-center gap-3 rounded-[14px] bg-white ring-1 ring-[#FFD6E6] px-4 py-3">
        <div className="w-9 h-9 flex-shrink-0"><GiftIcon /></div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] text-[#E84A8A] font-semibold">Промокод {promoCode} застосовано</p>
          <p className="text-[13px] text-[#666] truncate">{promoGift}</p>
        </div>
        <button onClick={removePromo} className="text-[12px] text-[#999] hover:text-[#DC2626] underline">Прибрати</button>
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!value.trim()) return
    setBusy(true)
    setError(await applyPromo(value))
    setBusy(false)
  }

  return (
    <div className="mb-4">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="w-full flex items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#E84A8A] bg-white py-3 text-[14px] font-semibold tracking-wide text-[#E84A8A] hover:bg-[#FFF3F7] transition-colors"
        >
          <span className="w-5 h-5"><GiftIcon /></span>
          ВВЕСТИ ПРОМОКОД
        </button>
      ) : (
        <form onSubmit={submit} className="rounded-[14px] bg-white ring-1 ring-[#FFD6E6] p-3">
          <div className="flex gap-2">
            <input
              autoFocus
              value={value}
              onChange={(e) => { setValue(e.target.value); setError(null) }}
              placeholder="Промокод"
              className="flex-1 min-w-0 rounded-lg border border-[#E5E5E5] px-3 py-2 text-[14px] uppercase outline-none focus:border-[#E84A8A]"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-[#E84A8A] px-4 py-2 text-[14px] font-semibold text-white disabled:opacity-60"
            >
              {busy ? '…' : 'OK'}
            </button>
          </div>
          {error && <p className="mt-2 text-[13px] text-[#9B2C2C]">{error}</p>}
        </form>
      )}
    </div>
  )
}

export function GlobeLink() {
  const { globeGift, chooseGlobeGift } = useCart()
  if (!GLOBE_ENABLED) return null
  return (
    <div className="relative mx-auto flex w-full max-w-[605px] items-center gap-3 rounded-2xl bg-gradient-to-r from-[#E2F9FF] to-[#f6efff] px-4 py-2 text-sm text-[#333879]">
      <Image width={44} height={44} className="rounded-full bg-white object-contain p-1 h-11" src={globeGift?.image || '/snow-globe/mask2.png'} alt="" />
      {globeGift ? <label className="min-w-0">Подарунок до замовлення · 0 ₴
        <select className="block w-full bg-transparent font-semibold" value={globeGift.productId} onChange={e => chooseGlobeGift(e.target.value)}>
          {GLOBE_GIFTS.map(g => <option key={g.productId} value={g.productId}>{g.short}</option>)}
        </select>
      </label> : (
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_GLOBE_EVENT))}
          className="flex-1 text-left after:absolute after:inset-0 after:rounded-2xl"
        >
          Маска в подарунок до замовлення
          <strong className="block">Струснути сніжну кулю →</strong>
        </button>
      )}
    </div>
  )
}
