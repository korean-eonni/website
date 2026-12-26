'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'

type Props = {
  total: number
  count: number
  notify?: boolean
  inBasket?: boolean
  busy: boolean
  added: boolean
  disabled: boolean
  onAdd: () => Promise<void>
}

export default function StickyPurchase({ total, count, busy, added, disabled, notify, inBasket, onAdd }: Props) {
  const inline = useRef<HTMLButtonElement>(null)
  const [visible, show] = useState(false)
  const [bottom, dock] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => show(entry.intersectionRatio < 0.99), { threshold: [0, 0.99, 1] })
    if (inline.current) observer.observe(inline.current)
    const handle = (e: Event) => dock(!!(e as CustomEvent).detail?.atBottom)
    document.addEventListener('capsule-dock', handle)
    return () => {
      document.removeEventListener('capsule-dock', handle)
      observer.disconnect()
    }
  }, [])
  useEffect(() => {
    if (!visible) return
    const mq = window.matchMedia('(max-width: 767px)')
    const root = document.documentElement.style
    const update = () => root.setProperty('--buy-height', mq.matches ? 'calc(72px + env(safe-area-inset-bottom))' : '0px')
    update()
    mq.addEventListener('change', update)
    return () => {
      mq.removeEventListener('change', update)
      root.removeProperty('--buy-height')
    }
  }, [visible])
  const label = notify ? 'Повідомити про наявність' : busy ? 'Додаю…' : inBasket ? 'Перейти в кошик' : added ? '✓ Додано в кошик' : 'Додати в кошик'
  return <>
    <button ref={inline} tabIndex={visible && typeof window !== "undefined" && window.innerWidth < 768 ? -1 : 0} onClick={onAdd} disabled={disabled || (added && !inBasket)}
      className="w-full max-w-[605px] h-[50px] font-semibold uppercase tracking-wide bg-[#BCC2F4] hover:bg-[#A8AFEB] disabled:bg-[#4348AE] disabled:text-white">
      {label}
    </button>
    {visible && createPortal(
      <div data-sticky-buy className="fixed inset-x-0 z-40 flex items-center gap-3 border-t bg-white px-4 pt-3 shadow-lg md:hidden"
        style={{bottom: bottom ? 106 : 0, paddingBottom:'calc(12px + env(safe-area-inset-bottom))'}}>
        {!notify && <strong className="whitespace-nowrap text-base">{count > 1 && <small className="block">{count} шт.</small>}{total.toLocaleString('uk-UA',{maximumFractionDigits:2})} ₴</strong>}
        {added ? <Link href="/cart" className="flex-1 rounded-xl bg-[#4348AE] py-3 text-center font-semibold text-white">✓ Додано · До кошика →</Link> :
          <button className="h-12 flex-1 rounded-xl bg-[#4348AE] font-semibold text-white" onClick={onAdd} disabled={disabled}>{label}</button>}
      </div>, document.body)}
  </>
}
