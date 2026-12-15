'use client'

import './winter.css'
import { useEffect } from 'react'
import { WINTER_DECOR, CART_ADDED_EVENT } from '@/lib/winterDecor'

const FLAKE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 2l-2.5 2.5M12 2l2.5 2.5M12 22l-2.5-2.5M12 22l2.5-2.5"/></svg>'
const COLORS = ['#ffffff', '#C9B8FF', '#9FE6E0', '#FFC2DD', '#BFE6FF']

/** Видима іконка кошика в шапці. */
function findCart(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>('button[aria-label="Кошик"]'))
  return all.find((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }) ?? null
}

/**
 * Коли товар додано в кошик: з місця натискання розлітаються сніжинки,
 * капсула летить у кошик, кошик підстрибує. Без звуку (16.12.2026). Слухає подію з CartContext.
 */
export default function WinterCartBurst() {
  useEffect(() => {
    if (!WINTER_DECOR) return
    let lastX = window.innerWidth / 2
    let lastY = window.innerHeight / 2
    // 16.12.2026: БЕЗ ЗВУКУ — власниця: на сайті лише звуки сніжної кулі.
    // Тут тільки запам'ятовуємо місце натискання, звідки розлітаються сніжинки.
    const onDown = (e: PointerEvent) => {
      lastX = e.clientX
      lastY = e.clientY
    }

    const bump = (el: HTMLElement) => {
      el.classList.remove('wd-bump')
      void el.offsetWidth
      el.classList.add('wd-bump')
    }

    const onAdded = () => {
      try {
        const cx = lastX
        const cy = lastY
        for (let k = 0; k < 14; k++) {
          const s = document.createElement('span')
          s.className = 'wd-flake'
          s.innerHTML = FLAKE
          s.style.left = cx + 'px'
          s.style.top = cy + 'px'
          s.style.color = COLORS[k % COLORS.length]
          document.body.appendChild(s)
          const a = (Math.PI * 2 * k) / 14 + Math.random() * 0.4
          const d = 40 + Math.random() * 50
          const sc = 0.6 + Math.random() * 0.7
          s.animate(
            [
              { transform: 'translate(0,0) scale(.2) rotate(0)', opacity: 1 },
              { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 10}px) scale(${sc}) rotate(${120 + Math.random() * 120}deg)`, opacity: 1, offset: 0.6 },
              { transform: `translate(${Math.cos(a) * d * 1.2}px,${Math.sin(a) * d + 14}px) scale(${sc * 0.6}) rotate(260deg)`, opacity: 0 },
            ],
            { duration: 1000, easing: 'cubic-bezier(.2,.8,.3,1)' },
          ).onfinish = () => s.remove()
        }
        const cart = findCart()
        if (!cart) return
        const cr = cart.getBoundingClientRect()
        const dx = cr.left + cr.width / 2 - cx
        const dy = cr.top + cr.height / 2 - cy
        const fl = document.createElement('span')
        fl.className = 'wd-flyer'
        fl.style.left = cx + 'px'
        fl.style.top = cy + 'px'
        document.body.appendChild(fl)
        fl.animate(
          [
            { transform: 'translate(0,0) scale(.6) rotate(0)' },
            { transform: `translate(${dx * 0.45}px,${dy * 0.55 - 80}px) scale(1) rotate(180deg)`, offset: 0.5 },
            { transform: `translate(${dx}px,${dy}px) scale(.35) rotate(340deg)`, opacity: 0.8 },
          ],
          { duration: 850, easing: 'cubic-bezier(.45,0,.4,1)' },
        ).onfinish = () => {
          fl.remove()
          bump(cart)
        }
      } catch { /* прикраса не має ламати кошик */ }
    }

    window.addEventListener('pointerdown', onDown, { capture: true, passive: true })
    window.addEventListener(CART_ADDED_EVENT, onAdded)
    return () => {
      window.removeEventListener('pointerdown', onDown, { capture: true })
      window.removeEventListener(CART_ADDED_EVENT, onAdded)
    }
  }, [])

  return null
}
