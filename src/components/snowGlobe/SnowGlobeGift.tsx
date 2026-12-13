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
const AUTO_OPEN_MS = 2000 // 10.12.2026: через 2 с після входу на сайт

/**
 * Покупець закрив кулю (хрестиком) — пам'ятаємо це на пристрої НАЗАВЖДИ, і сама
 * вона більше не вискакує. Без подарунка в кошику й поки кулю не закрили — вона
 * відкривається при кожному заході на сайт. Відкрити її вручну завжди можна
 * кнопкою «Струснути кулю» в кошику.
 * (13.12.2026 було 24 год; 13.12 пізніше — за її проханням зроблено постійним.)
 */
const DISMISS_KEY = 'eonni_globe_dismissed_at'
// Запасна пам'ять на випадок, коли localStorage недоступне (приватний режим тощо).
let dismissedThisLoad = false
function dismissedBefore(): boolean {
  if (dismissedThisLoad) return true
  try {
    if (sessionStorage.getItem(DISMISS_KEY)) return true
  } catch { /* ignore */ }
  try {
    return Number(localStorage.getItem(DISMISS_KEY) || 0) > 0
  } catch {
    return false
  }
}
function rememberDismiss() {
  dismissedThisLoad = true
  try { sessionStorage.setItem(DISMISS_KEY, '1') } catch { /* ignore */ }
  try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* ignore */ }
}

/**
 * 13.12.2026: автовідкриття — лише коли людина ще нічого не робить. Якщо за ці 2 с
 * вона натиснула кнопку чи посилання (кошик, меню, пошук) або почала щось
 * вводити — куля сама не вискакує (раніше могла відкритись саме в момент
 * натискання мінікошика). Просте гортання сторінки автовідкриття не скасовує.
 */
function scheduleIdleOpen(open: () => void): () => void {
  let done = false
  const events: Array<keyof WindowEventMap> = ['click', 'keydown']
  const cancel = () => {
    if (done) return
    done = true
    clearTimeout(timer)
    events.forEach((e) => window.removeEventListener(e, onInteract, true))
  }
  // Людина вже щось робить — до наступного відкриття сайту сама куля не з'являється.
  const onInteract = (e: Event) => {
    const t = e.target as Element | null
    if (e.type === 'click' && !t?.closest?.('a,button,input,select,textarea,label,[role="button"]')) return
    autoOpenedThisLoad = true
    cancel()
  }
  const timer = setTimeout(() => {
    if (done) return
    cancel()
    if (!dismissedBefore()) open()
  }, AUTO_OPEN_MS)
  events.forEach((e) => window.addEventListener(e, onInteract, { capture: true, passive: true }))
  return cancel
}
/** На цих сторінках куля сама не відкривається — там іде покупка (у кошику є своя кнопка). */
const NO_AUTO_PREFIXES = ['/cart', '/wishlist']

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
  const { globeGift, chooseGlobeGift, items } = useCart()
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
  const noAutoHere = NO_AUTO_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))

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
          onClose: () => { rememberDismiss(); setOpen(false) },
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

  // 10.12.2026: знову відкривається сама (через 2 с після входу на сайт); плаваючої
  // кнопки «Подарунок у кулі» на сторінках немає — повторно струснути можна в кошику.
  // Автовідкриття: при кожному відкритті сайту, якщо подарунок ще не обрано.
  useEffect(() => {
    if (!canPlay) return
    if (autoOpenedThisLoad) return
    if (noAutoHere || dismissedBefore()) return
    return scheduleIdleOpen(openGlobe)
  }, [canPlay, noAutoHere, openGlobe])

  // Браузер відновив сторінку з кешу (кнопка «назад», повернення до вкладки на телефоні) —
  // це теж нове відкриття сайту.
  useEffect(() => {
    if (!canPlay) return
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return
      if (noAutoHere || dismissedBefore()) return
      autoOpenedThisLoad = false
      cancelIdle?.()
      cancelIdle = scheduleIdleOpen(openGlobe)
    }
    let cancelIdle: (() => void) | null = null
    window.addEventListener('pageshow', onShow)
    return () => { cancelIdle?.(); window.removeEventListener('pageshow', onShow) }
  }, [canPlay, noAutoHere, openGlobe])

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

  return (
    <>
      <div ref={rootRef} className="sgx" data-lenis-prevent hidden={!mounted} />
      {saved && (
        <GiftSavedModal
          gift={saved}
          cartEmpty={items.length === 0}
          onClose={() => setSavedId(null)}
        />
      )}
    </>
  )
}

/** Вікно після вибору маски: «Твій подарунок збережено». */
function GiftSavedModal({
  gift,
  cartEmpty,
  onClose,
}: {
  gift: { name: string; short: string; image: string }
  cartEmpty: boolean
  onClose: () => void
}) {
  // Звук виграшу (Mixkit «Ethereal fairy win», вкорочений до 1,3 с).
  useEffect(() => {
    try {
      const a = new Audio('/snow-globe/gift-saved.mp3')
      a.volume = 0.6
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
      </div>
    </div>
  )
}
