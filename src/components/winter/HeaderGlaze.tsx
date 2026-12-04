'use client'

import './winter.css'
import { useEffect, useRef } from 'react'
import { WINTER_DECOR } from '@/lib/winterDecor'
import { GLAZE_PROFILE } from './glazeProfile'

const CAPSULE_COLORS = ['#C9B8FF', '#9FE6E0', '#FFC2DD', '#BFE6FF', '#FFE3A6']

/** Глибина бурульок у будь-якій точці (0..1 по ширині), плавно між точками профілю. */
function buildDepth(): (u: number) => number {
  const depth = GLAZE_PROFILE.split(',').map((v) => Number(v) / 10)
  const N = depth.length - 1
  return (u) => {
    const f = Math.max(0, Math.min(N, u * N))
    const i = Math.floor(f)
    const t = f - i
    return depth[i] * (1 - t) + depth[Math.min(N, i + 1)] * t
  }
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))

/**
 * Глазур-бурульки і гірлянда з капсул уздовж низу шапки. Глазур повторює
 * заокруглені кути шапки (вони з'являються під час прокрутки) і плавно
 * ховається під них. Ставиться всередину блоку шапки з position:relative.
 */
export default function HeaderGlaze() {
  const svgRef = useRef<SVGSVGElement>(null)
  const pathRef = useRef<SVGPathElement>(null)
  const garlandRef = useRef<HTMLDivElement>(null)
  const wireRef = useRef<SVGPathElement>(null)

  useEffect(() => {
    if (!WINTER_DECOR) return
    const svg = svgRef.current
    const out = pathRef.current
    const host = svg?.parentElement
    if (!svg || !out || !host) return
    let dAt: ((u: number) => number) | null = null
    try { dAt = buildDepth() } catch { return }
    const TOP = 26 // скільки svg заходить під низ шапки
    let lastW = -1
    let lastR = -1
    let raf = 0

    const build = (W: number, R: number) => {
      const H = TOP + 30
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`)
      const lift = (x: number) => {
        if (R <= 0) return 0
        const c = x < R ? R - x : x > W - R ? x - (W - R) : 0
        return c ? R - Math.sqrt(Math.max(0, R * R - c * c)) : 0
      }
      const ease = Math.max(R, 6)
      const top: string[] = []
      const bot: string[] = []
      for (let x = 0; x <= W + 0.01; x += 0.5) {
        const y0 = TOP - lift(x) - 0.6
        const k = Math.min(smooth((x - ease * 0.35) / (ease * 1.1)), smooth((W - x - ease * 0.35) / (ease * 1.1)))
        top.push(`${x} ${y0.toFixed(2)}`)
        bot.push(`${x} ${(y0 + 0.6 + dAt!(x / W) * k).toFixed(2)}`)
      }
      out.setAttribute('d', 'M' + top.join('L') + 'L' + bot.reverse().join('L') + 'Z')
    }

    const buildGarland = (W: number) => {
      const g = garlandRef.current
      const wire = wireRef.current
      if (!g || !wire) return
      g.querySelectorAll('i').forEach((x) => x.remove())
      const w = g.clientWidth || W
      const n = Math.max(10, Math.round(w / 38))
      const segs = Math.max(4, Math.round(w / 220))
      const sag = 8
      let d = 'M0 0'
      for (let s = 0; s < segs; s++) {
        const x0 = (s * 100) / segs
        const x1 = ((s + 1) * 100) / segs
        d += ` Q${(x0 + x1) / 2} ${sag * 2} ${x1} 0`
      }
      wire.setAttribute('d', d)
      for (let k = 0; k < n; k++) {
        const xp = ((k + 0.5) / n) * 100
        const seg = 100 / segs
        const u = (xp % seg) / seg
        const y = 2 * u * (1 - u) * sag * 2 * (18 / 16)
        const i = document.createElement('i')
        i.style.left = xp + '%'
        i.style.top = y - 1 + 'px'
        i.style.setProperty('--c', CAPSULE_COLORS[k % CAPSULE_COLORS.length])
        i.style.animationDelay = (-(k * 0.37) % 2.8) + 's'
        i.style.transform = `rotate(${(u - 0.5) * -26}deg)`
        g.appendChild(i)
      }
    }

    // Ширина і заокруглення шапки змінюються під час прокрутки — перевіряємо щокадру,
    // а перебудовуємо лише коли щось справді змінилось.
    const tick = () => {
      const W = Math.round(host.clientWidth)
      const R = Math.round(parseFloat(getComputedStyle(host).borderBottomLeftRadius) || 0)
      if (W && (W !== lastW || R !== lastR)) {
        if (W !== lastW) buildGarland(W)
        build(W, R)
        lastW = W
        lastR = R
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  if (!WINTER_DECOR) return null
  return (
    <>
      <svg ref={svgRef} className="wd-glaze" aria-hidden="true">
        <path ref={pathRef} fill="rgba(255,255,255,.92)" />
      </svg>
      <div ref={garlandRef} className="wd-garland" aria-hidden="true">
        <svg preserveAspectRatio="none" viewBox="0 0 100 18">
          <path ref={wireRef} fill="none" stroke="rgba(255,255,255,.9)" strokeWidth=".35" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    </>
  )
}
