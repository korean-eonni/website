'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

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

  if (!skinTabVisible(pathname)) return null

  return (
    <>
      {/* Суцільна смужка біля самого низу: iPhone (Safari 26) фарбує нею свою прозору нижню
          панель, тож під плашкою не просвічують товари — як на koreanstory */}
      <div aria-hidden className="fixed inset-x-0 bottom-0 h-[3px] bg-white z-[59] pointer-events-none" />
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Skin Test: дізнайся свій тип шкіри"
        className="fixed bottom-0 left-1/2 -translate-x-1/2 z-[60] w-[174px] h-[38px] rounded-t-[12px] bg-gradient-to-r from-[#C6D4FF] via-[#DCCBFA] to-[#F6C9E2] hover:brightness-105 text-[#1F1A33] font-gilroy flex items-center justify-center gap-2 shadow-[0_-6px_20px_-10px_rgba(67,72,174,0.6)] transition-colors"
      >
        {/* ромбик — той самий, що крапка над «і» в логотипі eonni */}
        <svg viewBox="129.128 0 8.896 8.93" className="h-[11px] w-[11px] shrink-0" fill="currentColor" aria-hidden>
          <path d="M138.024 4.46509L133.576 8.93002L129.128 4.46509L133.576 0L138.024 4.46509Z" />
        </svg>
        <span className="flex flex-col items-start leading-tight">
          <span className="text-[13px] font-bold uppercase tracking-[0.04em]">Skin Test</span>
          <span className="text-[10px] font-semibold">дізнайся тип шкіри</span>
        </span>
      </button>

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
