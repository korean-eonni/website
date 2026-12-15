'use client'

import './winter.css'
import { useEffect } from 'react'
import { WINTER_DECOR, CART_ADDED_EVENT } from '@/lib/winterDecor'
import { mixWithOtherAudio } from '@/lib/audioMix'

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
 * капсула летить у кошик, кошик підстрибує, звучить тихий світлий звук
 * (Web Audio, без файлів). Слухає подію з CartContext.
 */
export default function WinterCartBurst() {
  useEffect(() => {
    if (!WINTER_DECOR) return
    mixWithOtherAudio()
    let ac: AudioContext | null = null
    let out: GainNode | null = null
    let space: ConvolverNode | null = null
    let lastX = window.innerWidth / 2
    let lastY = window.innerHeight / 2

    // Звук дозволено запускати лише після дотику людини — готуємо його на першому натисканні.
    const unlock = () => {
      try {
        if (!ac) {
          const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
          if (!AC) return
          ac = new AC()
          const lp = ac.createBiquadFilter()
          lp.type = 'lowpass'
          lp.frequency.value = 6500
          out = ac.createGain()
          out.gain.value = 0.8
          out.connect(lp)
          lp.connect(ac.destination)
          space = ac.createConvolver()
          const len = ac.sampleRate * 2.6
          const ir = ac.createBuffer(2, len, ac.sampleRate)
          for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c)
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8)
          }
          space.buffer = ir
          const sg = ac.createGain()
          sg.gain.value = 0.5
          space.connect(sg)
          sg.connect(out)
        }
        if (ac.state === 'suspended') void ac.resume()
      } catch { /* без звуку */ }
    }
    // 15.12.2026: звук «прокидається» лише на натискання кнопки (додати в кошик) і
    // засинає через кілька секунд тиші — раніше він вмикався від будь-якого дотику
    // до сайту й на iPhone зупиняв музику людини.
    let idle: ReturnType<typeof setTimeout> | null = null
    const sleepSoon = () => {
      if (idle) clearTimeout(idle)
      idle = setTimeout(() => { if (ac && ac.state === 'running') void ac.suspend() }, 4000)
    }
    const onDown = (e: PointerEvent) => {
      lastX = e.clientX
      lastY = e.clientY
      const t = e.target as Element | null
      if (!t?.closest?.('button')) return
      unlock()
      sleepSoon()
    }

    const tw = (t: number, f: number, vol: number, dec: number, pan: number) => {
      if (!ac || !out || !space) return
      const o = ac.createOscillator()
      const g = ac.createGain()
      const p = ac.createStereoPanner()
      o.type = 'sine'
      o.frequency.value = f
      p.pan.value = pan
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(vol, t + 0.018)
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec)
      o.connect(g); g.connect(p); p.connect(out); p.connect(space)
      o.start(t); o.stop(t + dec + 0.05)
    }
    const chime = () => {
      if (!ac || ac.state !== 'running') return
      const t = ac.currentTime
      ;[1318.5, 1568, 2093, 2637].forEach((f, k) => tw(t + k * 0.07, f, 0.022 - k * 0.003, 0.7, (k - 1.5) * 0.25))
      tw(t + 0.62, 1568, 0.02, 1.1, 0.3)
    }
    const pop = () => {
      if (!ac || !out || !space || ac.state !== 'running') return
      const t = ac.currentTime
      const o = ac.createOscillator()
      const g = ac.createGain()
      o.type = 'sine'
      o.frequency.setValueAtTime(620, t)
      o.frequency.exponentialRampToValueAtTime(380, t + 0.12)
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.05, t + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22)
      o.connect(g); g.connect(out); g.connect(space)
      o.start(t); o.stop(t + 0.3)
    }
    const bump = (el: HTMLElement) => {
      el.classList.remove('wd-bump')
      void el.offsetWidth
      el.classList.add('wd-bump')
    }

    const onAdded = () => {
      try {
        if (ac && ac.state === 'suspended') void ac.resume().then(() => chime()).catch(() => {})
        else chime()
        sleepSoon()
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
          pop()
        }
      } catch { /* прикраса не має ламати кошик */ }
    }

    window.addEventListener('pointerdown', onDown, { capture: true, passive: true })
    window.addEventListener(CART_ADDED_EVENT, onAdded)
    return () => {
      window.removeEventListener('pointerdown', onDown, { capture: true })
      window.removeEventListener(CART_ADDED_EVENT, onAdded)
      if (idle) clearTimeout(idle)
      void ac?.close()
    }
  }, [])

  return null
}
