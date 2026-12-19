import { createHash } from 'crypto'

// Google limits g:id to 50 bytes; keep ids ASCII-only and short, with a stable hash suffix
export function feedId(raw: string): string {
  if (/^[!-~]{1,50}$/.test(raw)) return raw
  const hash = createHash('sha1').update(raw).digest('hex').slice(0, 8)
  const ascii = raw.replace(/[^!-~]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  return `${ascii.slice(0, 41).replace(/-$/, '')}-${hash}`
}
