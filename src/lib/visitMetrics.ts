// Opaque, first-party visit. Never reuse a cart token, account or ad click id.
export function validVisit(value: unknown): string | null {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : null
}

export function currentVisit(): string | null {
  try {
    if (navigator.doNotTrack === '1' || (navigator as Navigator & {globalPrivacyControl?: boolean}).globalPrivacyControl) return null
    const key = 'eonni:visit'
    const now = Date.now()
    const [id, last] = (localStorage.getItem(key) || '').split('|')
    const visit = validVisit(id) && now >= Number(last) && now - Number(last) < 30 * 60_000 ? id : crypto.randomUUID()
    localStorage.setItem(key, visit + '|' + now)
    return visit
  } catch { return null }
}

export function trackStep(kind: 'view_item' | 'begin_checkout' | 'suggest_view', productId?: string) {
  const visit = currentVisit()
  if (!visit) return
  void fetch('/api/store-events', {
    method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visit, kind, productId }),
  }).catch(() => {})
}
