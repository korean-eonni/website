'use client'

import './snowGlobe.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { useCart } from '@/contexts/CartContext'
import { GLOBE_ENABLED, GLOBE_GIFTS } from '@/lib/globeGift'
import type { GlobeEngine } from './engine'
import { OPEN_GLOBE_EVENT } from '@/components/cart/PromoGift'

/** Сторінки, де куля не з'являється (оформлення, оплата, адмінка). */
const HIDDEN_PREFIXES = ['/admin', '/checkout', '/orders', '/account']
/**
 * Сама відкривається при кожному відкритті сайту (повне завантаження сторінки),
 * поки подарунок не обрано. Під час переходів між сторінками всередині сайту — ні:
 * прапорець живе в пам'яті сторінки і скидається лише при новому відкритті сайту.
 */
let autoOpenedThisLoad = false
const AUTO_OPEN_MS = 2500

/** Видима іконка кошика в хедері (на мобільному та десктопі різні екземпляри). */
function findCart(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>('button[aria-label="Кошик"]'))
  return all.find((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }) ?? null
}

export default function SnowGlobeGift() {
  const pathname = usePathname() || '/'
  const { globeGift, chooseGlobeGift, clearGlobeGift, items } = useCart()
  const [savedId, setSavedId] = useState<string | null>(null)
  const cartEmptyRef = useRef(true)
  cartEmptyRef.current = items.length === 0
  const rootRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<GlobeEngine | null>(null)
  const [mounted, setMounted] = useState(false) // розмітку створюємо лише при першому відкритті
  const [open, setOpen] = useState(false)
  const chooseRef = useRef(chooseGlobeGift)
  chooseRef.current = chooseGlobeGift

  const hiddenHere = HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))
  const canPlay = GLOBE_ENABLED && !globeGift && !hiddenHere

  const openGlobe = useCallback(async () => {
    autoOpenedThisLoad = true
    setMounted(true)
    setOpen(true)
    try {
      if (!engineRef.current && rootRef.current) {
        const { createSnowGlobe } = await import('./engine')
        if (!rootRef.current || engineRef.current) return
        engineRef.current = createSnowGlobe(rootRef.current, {
          gifts: GLOBE_GIFTS.map(({ productId, name, short }) => ({ productId, name, short })),
          onPick: (id: string) => chooseRef.current(id),
          onClose: () => setOpen(false),
          getCart: findCart,
          cartEmpty: () => cartEmptyRef.current,
          onLanded: (id: string) => setSavedId(id),
        })
      }
      // дати браузеру змонтувати розмітку, щоб спрацював плавний вхід
      requestAnimationFrame(() => {
        try { engineRef.current?.open() } catch (e) { console.error('snow globe open failed', e); setOpen(false) }
      })
    } catch (e) {
      // Куля не змогла запуститися на цьому пристрої — сайт працює далі як звичайно.
      console.error('snow globe failed to start', e)
      setOpen(false)
    }
  }, [])

  // Автовідкриття: при кожному відкритті сайту, якщо подарунок ще не обрано.
  useEffect(() => {
    if (!canPlay) return
    if (autoOpenedThisLoad) return
    const t = setTimeout(openGlobe, AUTO_OPEN_MS)
    return () => clearTimeout(t)
  }, [canPlay, openGlobe])

  // Браузер відновив сторінку з кешу (кнопка «назад», повернення до вкладки на телефоні) —
  // це теж нове відкриття сайту.
  useEffect(() => {
    if (!canPlay) return
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      autoOpenedThisLoad = false
      setTimeout(openGlobe, AUTO_OPEN_MS)
    }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [canPlay, openGlobe])

  // Кнопка «Струснути кулю» в кошику — відкриваємо кулю на вимогу.
  useEffect(() => {
    if (!canPlay) return
    const onOpen = () => { openGlobe() }
    window.addEventListener(OPEN_GLOBE_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_GLOBE_EVENT, onOpen)
  }, [canPlay, openGlobe])

  // Перехід на сторінку оформлення тощо — закриваємо кулю.
  useEffect(() => {
    if (hiddenHere) engineRef.current?.close()
  }, [hiddenHere])

  // Поки куля відкрита, сторінка під нею не прокручується.
  useEffect(() => {
    if (!open) return
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => { html.style.overflow = prev }
  }, [open])

  useEffect(() => () => { engineRef.current?.destroy(); engineRef.current = null }, [])

  if (!GLOBE_ENABLED) return null

  const saved = savedId ? GLOBE_GIFTS.find((g) => g.productId === savedId) ?? null : null
  const changeMask = () => {
    setSavedId(null)
    clearGlobeGift()
    openGlobe()
  }

  return (
    <>
      <div ref={rootRef} className="sgx" data-lenis-prevent hidden={!mounted} />
      {saved && (
        <GiftSavedModal
          gift={saved}
          cartEmpty={items.length === 0}
          onClose={() => setSavedId(null)}
          onChange={changeMask}
        />
      )}
      {canPlay && !open && (
        <button
          type="button"
          onClick={openGlobe}
          aria-label="Струсни новорічну кулю та обери подарунок"
          className="fixed left-4 bottom-4 z-[50] flex items-center gap-2 rounded-full bg-white/95 pl-2 pr-4 py-2 text-[13px] font-semibold text-[#6A55B8] shadow-[0_14px_30px_-14px_rgba(67,72,174,0.7)] ring-1 ring-[#DCD3F7] hover:bg-white transition-colors"
        >
          <span className="relative grid h-8 w-8 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#F4EEFF,#B9A6EC_70%,#8E78D6)]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M12 3l-2 2m2-2 2 2m-2 16-2-2m2 2 2-2" />
            </svg>
          </span>
          Подарунок у кулі
        </button>
      )}
    </>
  )
}

/** Вікно після вибору маски: «Твій подарунок збережено». */
function GiftSavedModal({
  gift,
  cartEmpty,
  onClose,
  onChange,
}: {
  gift: { name: string; short: string; image: string }
  cartEmpty: boolean
  onClose: () => void
  onChange: () => void
}) {
  // Звук виграшу (Mixkit «Ethereal fairy win», вкорочений до 1,3 с).
  useEffect(() => {
    try {
      const a = new Audio('/snow-globe/gift-saved.mp3')
      a.volume = 0.8
      a.play().catch(() => {})
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="sgx-saved fixed inset-0 z-[1030] flex items-center justify-center p-4 bg-[rgba(20,22,60,0.35)] backdrop-blur-[10px]"
      role="dialog"
      aria-modal="true"
      aria-label="Твій подарунок збережено"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      data-lenis-prevent
    >
      <div className="sgx-saved-card relative w-full max-w-[460px] rounded-[28px] bg-white px-6 pb-7 pt-8 text-center shadow-[0_30px_80px_-20px_rgba(67,40,150,0.55)] ring-2 ring-[#E4DBFA]">
        <button type="button" onClick={onClose} aria-label="Закрити" className="absolute right-5 top-5 h-9 w-9 grid place-items-center text-[#6A55B8] hover:text-[#4A3A99]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#E9E1FB]">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="#6A55B8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
        </span>
        <h2 className="mt-4 font-gilroy font-bold text-[30px] leading-[34px] text-[#2E2470]">
          Твій подарунок<br />збережено 🎁
        </h2>
        <div className="relative mx-auto mt-5 h-[220px] w-[220px]">
          <span className="sgx-saved-star absolute left-0 top-[35%] text-[#C9B8F5]">✦</span>
          <span className="sgx-saved-star absolute right-0 top-[60%] text-[#C9B8F5]" style={{ animationDelay: '.6s' }}>✦</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gift.image} alt={gift.name} className="sgx-saved-mask mx-auto h-full w-auto object-contain drop-shadow-[0_16px_18px_rgba(40,20,100,0.28)]" />
        </div>
        <p className="mt-5 font-gilroy font-bold text-[22px] text-[#2E2470]">{gift.short} Medicube</p>
        <p className="mt-2 font-gilroy text-[16px] leading-[22px] text-[#444]">
          {cartEmpty
            ? 'Додай будь-який товар до кошика — і маска за 0 грн приїде разом із замовленням.'
            : 'Маска вже в кошику за 0 грн і приїде разом із замовленням.'}
        </p>
        <Link
          href="/catalog"
          onClick={onClose}
          className="mt-6 flex h-[54px] w-full items-center justify-center rounded-[14px] bg-[#5B45C2] font-gilroy text-[18px] font-semibold text-white hover:bg-[#4A36A8] transition-colors"
        >
          {cartEmpty ? 'Обрати товари' : 'Продовжити покупки'}
        </Link>
        <button type="button" onClick={onChange} className="mt-4 font-gilroy text-[16px] font-medium text-[#5B45C2] underline underline-offset-4 hover:text-[#3E2F8F]">
          Змінити маску
        </button>
      </div>
    </div>
  )
}
