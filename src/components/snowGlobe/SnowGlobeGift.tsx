'use client'

import './snowGlobe.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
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
  const { globeGift, chooseGlobeGift, items } = useCart()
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

  return (
    <>
      <div ref={rootRef} className="sgx" data-lenis-prevent hidden={!mounted} />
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
