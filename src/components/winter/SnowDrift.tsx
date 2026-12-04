import './winter.css'
import { WINTER_DECOR } from '@/lib/winterDecor'

/**
 * Хвиляста смужка снігу вздовж верхнього краю блоку (блок має бути relative).
 * `top` — замет лежить на краю (головна, над «Новинками»), `hang` — сніг звисає
 * з верхнього краю (низ сайту).
 */
export default function SnowDrift({ variant = 'top' }: { variant?: 'top' | 'hang' }) {
  if (!WINTER_DECOR) return null
  return (
    <div className="wd-drift" aria-hidden="true">
      <svg viewBox="0 0 1000 24" preserveAspectRatio="none">
        {variant === 'top' ? (
          <>
            <path fill="#fff" d="M0 0h1000v12c-30 6-60 9-100 5s-70-11-120-7-80 11-130 9-70-12-120-10-80 12-130 10-80-10-120-8-70 9-120 8-60-7-90-5s-40 6-70-2V0z" />
            <path fill="#F4FCFF" d="M0 0h1000v5c-60 4-140 3-220 1s-180-2-260 0-200 3-280 1-160-2-240-1V0z" />
          </>
        ) : (
          <path fill="#fff" d="M0 0h1000v10c-40 8-90 12-140 6s-80-10-130-4-90 12-140 8-70-10-120-8-80 10-130 8-80-8-120-6-70 8-120 6s-60-8-100-6V0z" />
        )}
      </svg>
    </div>
  )
}
