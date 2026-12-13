'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

/** ромбик — той самий, що крапка над «і» в логотипі eonni */
const DIAMOND = (
  <svg viewBox="129.128 0 8.896 8.93" className="h-[11px] w-[11px] shrink-0" fill="currentColor" aria-hidden>
    <path d="M138.024 4.46509L133.576 8.93002L129.128 4.46509L133.576 0L138.024 4.46509Z" />
  </svg>
)

/**
 * Плашка «Skin Test» знизу екрана (09.12.2026). Натискання відкриває віконце з
 * коротким описом і кнопкою «Почати» → /skin-test. Кнопка чату й «Подарунок у
 * кулі» стоять вище плашки (див. SKIN_TAB_LIFT_PX).
 */
const HIDDEN_PREFIXES = ['/skin-test', '/admin', '/checkout', '/orders', '/cart']

/** Наскільки піднімати «Подарунок у кулі» на телефоні, коли плашка видима. */
export const SKIN_TAB_LIFT_PX = 46

export function skinTabVisible(pathname: string): boolean {
  return !HIDDEN_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

export const OPEN_SKIN_TEST_EVENT = 'eonni:open-skin-test'

/**
 * «Корінець» Skin Test (10.12.2026). На головній — стоїть на верхньому краї блакитного
 * блоку, що наїжджає на постер, і їде разом з ним; на інших сторінках — знизу екрана.
 * Колір — перелив eonni; внизу по боках увігнуті «плечики», ніби виростає з фону.
 */
export function SkinTestStub({ fixed = false }: { fixed?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_SKIN_TEST_EVENT))}
      aria-label="Skin Test: дізнайся свій тип шкіри"
      className={`${fixed ? 'fixed bottom-0 left-1/2 -translate-x-1/2 z-[60]' : 'relative'} w-[190px] h-[40px] rounded-t-[18px] bg-gradient-to-r from-[#C6D4FF] via-[#DCCBFA] to-[#F6C9E2] text-[#1F1A33] font-gilroy flex items-center justify-center gap-2 shadow-[0_-6px_18px_rgba(0,0,0,0.10)]
        before:content-[''] before:absolute before:bottom-0 before:-left-[14px] before:w-[14px] before:h-[14px] before:bg-[radial-gradient(circle_at_0_0,transparent_13.5px,#C6D4FF_14px)]
        after:content-[''] after:absolute after:bottom-0 after:-right-[14px] after:w-[14px] after:h-[14px] after:bg-[radial-gradient(circle_at_100%_0,transparent_13.5px,#F6C9E2_14px)]`}
    >
      {DIAMOND}
      <span className="flex flex-col items-start leading-tight">
        <span className="text-[13px] font-bold uppercase tracking-[0.04em]">Skin Test</span>
        <span className="text-[10px] font-semibold">дізнайся свій тип шкіри</span>
      </span>
    </button>
  )
}

export default function SkinTestTab() {
  const pathname = usePathname() || '/'
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => setOpen(false), [pathname])

  // Шапку на телефоні перетягнули вниз екрана — не накриваємо її плашкою.
  const [headerDocked, setHeaderDocked] = useState(false)
  useEffect(() => {
    const onDock = (e: Event) => setHeaderDocked(!!(e as CustomEvent<{ atBottom: boolean }>).detail?.atBottom)
    document.addEventListener('capsule-dock', onDock)
    return () => document.removeEventListener('capsule-dock', onDock)
  }, [])

  // На головній корінець стоїть на верхньому краї блакитного блоку (SkinTestStub у page.tsx)
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_SKIN_TEST_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_SKIN_TEST_EVENT, onOpen)
  }, [])

  if (!skinTabVisible(pathname)) return null

  return (
    <>
      {pathname !== '/' && !headerDocked && <SkinTestStub fixed />}

      {open && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-[rgba(20,22,60,0.35)] backdrop-blur-[6px]"
          onClick={() => setOpen(false)}
          data-lenis-prevent
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Skin Test"
            className="relative w-full max-w-[420px] bg-white rounded-[20px] px-6 pt-9 pb-7 text-center shadow-2xl ring-1 ring-[#DCD3F7]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Закрити"
              className="absolute top-3 right-3 h-9 w-9 grid place-items-center rounded-full text-[#6A55B8] hover:bg-[#F1EDFD]"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <h2 className="font-bebas uppercase text-[38px] leading-[40px] text-[#1F1A33]">
              Skin Test: дізнайся свій тип шкіри
            </h2>
            <p className="mt-4 font-gilroy text-[16px] leading-[23px] text-[#4A4560]">
              Не знаєш, який у тебе тип шкіри? Пройди короткий тест, дізнайся результат
              і отримай свій ідеальний догляд зі знижкою 10%.
            </p>
            <p className="mt-3 font-gilroy text-[13px] leading-[19px] text-[#7A7590]">
              18–19 питань, близько 3 хвилин. Знижка −10% діє, якщо додати в кошик увесь рекомендований догляд.
            </p>
            <Link
              href="/skin-test"
              onClick={() => setOpen(false)}
              className="mt-7 inline-flex w-full items-center justify-center h-[52px] bg-[#CBC3FA] hover:bg-[#D8D2FC] text-black uppercase font-semibold text-[17px] transition-colors"
            >
              Почати
            </Link>
          </div>
        </div>
      )}
    </>
  )
}
