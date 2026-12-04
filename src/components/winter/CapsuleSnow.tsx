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
    const dpr = Math.min(2, window.devicePixelRatio || 1)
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
    let raf = 0
    const frame = () => {
      // поза екраном (сторінку прокрутили / вкладка у фоні) не малюємо
      if (document.visibilityState === 'visible' && cv.getBoundingClientRect().bottom > 0) {
        ctx.clearRect(0, 0, W, H)
        for (const p of P) {
          p.ph += 0.02
          p.y += p.vy
          p.x += p.vx + Math.sin(p.ph) * 0.35
          if (p.y > H + 6) { p.y = -6; p.x = Math.random() * W }
          if (p.x < -6) p.x = W + 6
          if (p.x > W + 6) p.x = -6
          const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, 0, p.x, p.y, p.r)
          g.addColorStop(0, 'rgba(255,255,255,.95)')
          g.addColorStop(0.55, `hsla(${p.h},90%,85%,.75)`)
          g.addColorStop(1, `hsla(${p.h},80%,75%,.15)`)
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.r, 0, 6.28)
          ctx.fill()
        }
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [count])

  if (!WINTER_DECOR) return null
  return <canvas ref={cvRef} className="wd-snow" aria-hidden="true" />
}
