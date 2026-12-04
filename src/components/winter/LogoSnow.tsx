'use client'

import './winter.css'
import { useEffect, useRef } from 'react'
import { WINTER_DECOR } from '@/lib/winterDecor'

/**
 * Сніг на верхніх краях літер лого: нерівний, подекуди горбиком, подекуди майже
 * нема. Самі літери ніколи не закриті — все, що потрапило на них, стирається.
 * Полотно лягає поверх <img> лого з батьківського блоку.
 */
export default function LogoSnow({ src }: { src: string }) {
  const cvRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!WINTER_DECOR) return
    const cv = cvRef.current
    const box = cv?.parentElement
    if (!cv || !box) return
    const img = new window.Image()
    img.src = src
    const seed = [Math.random() * 6, Math.random() * 6, Math.random() * 6]
    const bumps = Array.from({ length: 7 }, () => [0.08 + Math.random() * 0.84, 0.35 + Math.random() * 0.4])

    const draw = () => {
      const el = box.querySelector('img')
      if (!el || !img.complete || !img.naturalWidth) return
      const iw = el.clientWidth
      const ih = el.clientHeight
      if (!iw || !ih) return
      // SVG вписується в <img> зі збереженням пропорцій, по центру
      const sc = Math.min(iw / img.naturalWidth, ih / img.naturalHeight)
      const w = iw
      const dw = img.naturalWidth * sc
      const h = img.naturalHeight * sc
      const ox = (iw - dw) / 2
      const oy = (ih - h) / 2
      const S = 3
      const pad = Math.ceil(h * 0.22)
      cv.style.width = w + 'px'
      cv.style.height = h + pad + 'px'
      cv.style.top = oy - pad + 'px'
      cv.width = Math.round(w * S)
      cv.height = Math.round((h + pad) * S)
      const off = document.createElement('canvas')
      off.width = Math.round(w * S)
      off.height = Math.round(h * S)
      const o = off.getContext('2d')
      const ctx = cv.getContext('2d')
      if (!o || !ctx) return
      o.drawImage(img, ox * S, 0, dw * S, off.height)
      const W = off.width
      const lim = Math.floor(off.height * 0.8) // нижче — підпис, на нього сніг не кладемо
      const d = o.getImageData(0, 0, W, off.height).data
      const tops: number[] = []
      for (let x = 0; x < W; x++) {
        let y = -1
        for (let yy = 0; yy < lim; yy++) {
          if (d[(yy * W + x) * 4 + 3] > 110) { y = yy; break }
        }
        tops.push(y)
      }
      const amp = (x: number) => {
        const u = x / W
        const v = 0.55 + 0.35 * Math.sin(u * 9 + seed[0]) + 0.25 * Math.sin(u * 23 + seed[1]) + 0.15 * Math.sin(u * 51 + seed[2])
        return Math.max(0, v)
      }
      const base = h * S * 0.15
      ctx.clearRect(0, 0, cv.width, cv.height)
      const grad = ctx.createLinearGradient(0, 0, 0, cv.height)
      grad.addColorStop(0, '#ffffff')
      grad.addColorStop(1, '#EAF5FF')
      ctx.fillStyle = grad
      const P = pad * S
      for (let x = 0; x < W; x++) {
        const y = tops[x]
        if (y < 0) continue
        let edge = 1
        for (let k = 1; k <= 6; k++) {
          const l = tops[x - k]
          const r = tops[x + k]
          if (l === undefined || l < 0 || Math.abs(l - y) > 4 * S || r === undefined || r < 0 || Math.abs(r - y) > 4 * S) edge = Math.min(edge, k / 7)
        }
        // на крутих боках заокруглених літер сніг не тримається — лише на маківках
        const l3 = tops[x - 3] ?? -1
        const r3 = tops[x + 3] ?? -1
        const slope = l3 < 0 || r3 < 0 ? 99 : Math.abs(r3 - l3) / 6
        const flat = Math.max(0, Math.min(1, 1.15 - slope / 1.1))
        const th = base * amp(x) * edge * flat
        if (th < 0.6 * S) continue
        ctx.beginPath()
        ctx.ellipse(x, y + P - th * 0.42 + S * 0.6, S * 0.9 + th * 0.25, th * 0.6, 0, 0, 6.283)
        ctx.fill()
      }
      for (const [u, rr] of bumps) {
        const x = Math.floor(W * u)
        const y = tops[x]
        if (y < 0) continue
        const l3 = tops[x - 4] ?? -1
        const r3 = tops[x + 4] ?? -1
        if (l3 < 0 || r3 < 0 || Math.abs(r3 - l3) > 3) continue // грудочки — лише на пласких маківках
        const r = base * rr
        ctx.beginPath()
        ctx.arc(x, y + P - r * 0.8, r, 0, 6.283)
        ctx.fill()
      }
      // сніг лишається тільки над літерами: збоку між літерами не звисає
      const mask = document.createElement('canvas')
      mask.width = cv.width
      mask.height = cv.height
      const m = mask.getContext('2d')
      if (m) {
        m.fillStyle = '#000'
        for (let x = 0; x < W; x++) {
          if (tops[x] >= 0) m.fillRect(x - 0.5, 0, 2, tops[x] + P + S)
        }
        ctx.globalCompositeOperation = 'destination-in'
        ctx.drawImage(mask, 0, 0)
      }
      // і не лягає на самі літери
      ctx.globalCompositeOperation = 'destination-out'
      ctx.drawImage(img, ox * S, P, dw * S, off.height)
      ctx.globalCompositeOperation = 'source-over'
    }

    img.onload = draw
    if (img.complete) draw()
    const ro = new ResizeObserver(draw)
    ro.observe(box)
    return () => ro.disconnect()
  }, [src])

  if (!WINTER_DECOR) return null
  return <canvas ref={cvRef} className="wd-logosnow" aria-hidden="true" />
}
