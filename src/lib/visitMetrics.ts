// Shared consent receipt. Unknown, malformed, expired or withdrawn permission is never an opt-in.
export type Choices = { analytics: boolean; ads: boolean }
export const privacyCookie = 'eonni_privacy'
export const lifetime = 180 * 86400
export const off: Choices = { analytics:false, ads:false }

export function receipt(cookies: string, now = Date.now()) {
  const token = cookies.split(';').map(v => v.trim()).find(v => v.startsWith(privacyCookie + '='))
  const match = token?.slice(privacyCookie.length + 1).match(/^v1\.([01])([01])\.(\d{13})$/)
  if (!match) return null
  const time = Number(match[3])
  if (time > now + 300000 || now - time >= lifetime * 1000) return null
  return { analytics:match[1] === '1', ads:match[2] === '1', time }
}

export function requestChoices(headers: Headers): Choices {
  if (headers.get('sec-gpc') === '1' || headers.get('dnt') === '1') return off
  return receipt(headers.get('cookie') || '') || off
}

export function privacySignal() {
  return typeof navigator !== 'undefined' && (navigator.doNotTrack === '1' ||
    !!(navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl)
}

export function browserChoices() {
  try { return privacySignal() ? null : receipt(document.cookie) } catch { return null }
}

// Opaque, first-party visit. Never reuse a cart token, account or ad click id.
export function validVisit(value: unknown): string | null {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : null
}

export function currentVisit(): string | null {
  try {
    if (!browserChoices()?.analytics) return null
    const key = 'eonni:visit'
    const now = Date.now()
    const [id, last] = (localStorage.getItem(key) || '').split('|')
    const visit = validVisit(id) && now >= Number(last) && now - Number(last) < 30 * 60_000 ? id : crypto.randomUUID()
    localStorage.setItem(key, visit + '|' + now)
    return visit
  } catch { return null }
}

export function trackStep(kind: 'view_item' | 'begin_checkout' | 'suggest_view', productId?: string) {
  const visit = currentVisit() // Only emit after explicit analytics consent.
  if (!visit) return
  void fetch('/api/store-events', {
    method: 'POST', keepalive: true, credentials: 'same-origin', referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visit, kind, productId }),
  }).catch(() => {})
}
