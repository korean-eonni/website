'use client'

import './winter.css'
import { useEffect, useRef } from 'react'
import { WINTER_DECOR } from '@/lib/winterDecor'

/** «Сніг» з крихітних переливчастих капсул на головному банері. */
export default function CapsuleSnow({ count = 60 }: { count?: number }) {
  const cvRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!WINTER_DECOR) return
    const cv = cvRef.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const lite = window.matchMedia('(pointer:coarse)').matches
    const dpr = Math.min(lite ? 1.25 : 2, window.devicePixelRatio || 1)
    let W = 0
    let H = 0
    const size = () => {
      const r = cv.getBoundingClientRect()
      W = r.width
      H = r.height
      cv.width = W * dpr
      cv.height = H * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()
    const ro = new ResizeObserver(size)
    ro.observe(cv)
    const hues = [190, 260, 300, 330, 170]
    const n = W < 640 ? Math.round(count * 0.6) : count
    const P = Array.from({ length: n }, (_, i) => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 2 + Math.random() * 3.5,
      vy: 0.25 + Math.random() * 0.7,
      vx: (Math.random() - 0.5) * 0.3,
      ph: Math.random() * 6.28,
      h: hues[i % 5],
    }))
    // Кожну капсулу малюємо заздалегідь (по одній картинці на колір), а в кадрі лише копіюємо —
    // раніше на кожен кадр створювалось 60 градієнтів, і телефон гальмував на всьому сайті.
    const SPR = 48
    const sprites = new Map<number, HTMLCanvasElement>()
    for (const h of hues) {
      const c = document.createElement('canvas')
      c.width = c.height = SPR
      const g2 = c.getContext('2d')
      if (!g2) continue
      const r = SPR / 2
      const g = g2.createRadialGradient(r - r * 0.35, r - r * 0.35, 0, r, r, r)
      g.addColorStop(0, 'rgba(255,255,255,.95)')
      g.addColorStop(0.55, `hsla(${h},90%,85%,.75)`)
      g.addColorStop(1, `hsla(${h},80%,75%,.15)`)
      g2.fillStyle = g
      g2.beginPath()
      g2.arc(r, r, r, 0, 6.28)
      g2.fill()
      sprites.set(h, c)
    }
    // банер поза екраном — анімацію повністю зупиняємо (без замірів у кожному кадрі)
    let onScreen = true
    let raf = 0
    const frame = () => {
      raf = 0
      if (!onScreen || document.visibilityState !== 'visible') return
      ctx.clearRect(0, 0, W, H)
      for (const p of P) {
        p.ph += 0.02
        p.y += p.vy
        p.x += p.vx + Math.sin(p.ph) * 0.35
        if (p.y > H + 6) { p.y = -6; p.x = Math.random() * W }
        if (p.x < -6) p.x = W + 6
        if (p.x > W + 6) p.x = -6
        const img = sprites.get(p.h)
        if (img) ctx.drawImage(img, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2)
      }
      raf = requestAnimationFrame(frame)
    }
    const kick = () => { if (!raf && onScreen && document.visibilityState === 'visible') raf = requestAnimationFrame(frame) }
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; kick() })
    io.observe(cv)
    document.addEventListener('visibilitychange', kick)
    kick()
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', kick) }
  }, [count])

  if (!WINTER_DECOR) return null
  return <canvas ref={cvRef} className="wd-snow" aria-hidden="true" />
}
