/**
 * Звідки покупець прийшов на сайт — для КОЖНОГО замовлення (не лише Google Ads).
 *
 * На першій сторінці кожного візиту (sessionStorage) дивимось на referrer,
 * utm_*, gclid/fbclid і вбудований браузер Instagram/Facebook. Зовнішнє
 * джерело запам'ятовуємо на 30 днів (останнє зовнішнє перемагає); прямий
 * захід не стирає попереднє джерело — так видно, що людина спершу прийшла,
 * скажімо, з Instagram, а купила через день, набравши адресу.
 */

export const VISIT_SRC_STORAGE_KEY = 'eonni_visit_src'
const VISIT_SEEN_SESSION_KEY = 'eonni_visit_seen'
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

export const VISIT_SRC_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'gbraid',
  'wbraid',
  'fbclid',
] as const

type Param = (typeof VISIT_SRC_PARAMS)[number]

export type VisitSource = {
  /** ISO-час, коли людина зайшла з цього джерела */
  at: string
  landing_url: string
  referrer: string | null
  /** Сторінку відкрито у вбудованому браузері застосунку */
  in_app: 'instagram' | 'facebook' | 'tiktok' | 'telegram' | null
  params: Partial<Record<Param, string>>
}

function detectInApp(ua: string): VisitSource['in_app'] {
  if (/Instagram/i.test(ua)) return 'instagram'
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)) return 'facebook'
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return 'tiktok'
  if (/Telegram/i.test(ua)) return 'telegram'
  return null
}

function isExternal(v: VisitSource): boolean {
  if (Object.keys(v.params).length > 0) return true
  if (v.in_app) return true
  return Boolean(v.referrer)
}

function readStored(): VisitSource | null {
  try {
    const raw = localStorage.getItem(VISIT_SRC_STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as VisitSource
    const age = Date.now() - new Date(data.at).getTime()
    if (!(age >= 0 && age <= MAX_AGE_MS)) return null
    return data
  } catch {
    return null
  }
}

/** Браузер: запам'ятати джерело на першій сторінці візиту. */
export function captureVisitSource(): void {
  try {
    if (sessionStorage.getItem(VISIT_SEEN_SESSION_KEY)) return
    sessionStorage.setItem(VISIT_SEEN_SESSION_KEY, '1')

    const url = new URL(window.location.href)
    const params: VisitSource['params'] = {}
    for (const key of VISIT_SRC_PARAMS) {
      const v = url.searchParams.get(key)
      if (v) params[key] = v.slice(0, 300)
    }
    let referrer: string | null = null
    if (document.referrer) {
      try {
        const host = new URL(document.referrer).hostname
        if (host && host !== url.hostname && !host.endsWith('.' + url.hostname)) {
          referrer = document.referrer.slice(0, 500)
        }
      } catch {
        referrer = document.referrer.slice(0, 500)
      }
    }
    const data: VisitSource = {
      at: new Date().toISOString(),
      landing_url: url.toString().slice(0, 1000),
      referrer,
      in_app: detectInApp(navigator.userAgent || ''),
      params,
    }
    if (isExternal(data) || !readStored()) {
      localStorage.setItem(VISIT_SRC_STORAGE_KEY, JSON.stringify(data))
    }
  } catch {
    // сховище заблоковане — нічого не робимо
  }
}

/** Браузер: збережене джерело (не старше 30 днів). */
export function readVisitSource(): VisitSource | null {
  return readStored()
}

/** Сервер: перевірити й обрізати те, що надіслав браузер. */
export function sanitizeVisitSource(input: unknown): string | null {
  if (!input || typeof input !== 'object') return null
  const obj = input as Record<string, unknown>
  const rawParams = (obj.params && typeof obj.params === 'object' ? obj.params : {}) as Record<string, unknown>
  const params: VisitSource['params'] = {}
  for (const key of VISIT_SRC_PARAMS) {
    const v = rawParams[key]
    if (typeof v === 'string' && v) params[key] = v.slice(0, 300)
  }
  const at = typeof obj.at === 'string' ? obj.at.slice(0, 40) : ''
  const inApp = ['instagram', 'facebook', 'tiktok', 'telegram'].includes(obj.in_app as string)
    ? (obj.in_app as VisitSource['in_app'])
    : null
  const data: VisitSource = {
    at: Number.isNaN(new Date(at).getTime()) ? new Date().toISOString() : at,
    landing_url: typeof obj.landing_url === 'string' ? obj.landing_url.slice(0, 1000) : '',
    referrer: typeof obj.referrer === 'string' && obj.referrer ? obj.referrer.slice(0, 500) : null,
    in_app: inApp,
    params,
  }
  return JSON.stringify(data)
}

export function parseVisitSource(raw: string | null | undefined): VisitSource | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as VisitSource
  } catch {
    return null
  }
}

function hostOf(ref: string | null): string {
  if (!ref) return ''
  try {
    return new URL(ref).hostname.replace(/^www\./, '').toLowerCase()
  } catch {
    return ref.toLowerCase()
  }
}

const PAID_MEDIUMS = ['cpc', 'ppc', 'paid', 'paid_social', 'paidsocial', 'ads']

/** Зрозумілий підпис джерела для адмінки. */
export function describeVisitSource(v: VisitSource | null): { label: string; detail: string | null } {
  if (!v) return { label: 'Невідомо', detail: 'джерело не записане (замовлення до 15.12.2026 або браузер не дав зберегти)' }
  const p = v.params || {}
  const src = String(p.utm_source || '').trim().toLowerCase()
  const med = String(p.utm_medium || '').toLowerCase()
  const host = hostOf(typeof v.referrer === 'string' ? v.referrer : null)
  const campaign = p.utm_campaign ? `кампанія «${p.utm_campaign}»` : null

  if (p.gclid || p.gbraid || p.wbraid || (src === 'google' && PAID_MEDIUMS.includes(med))) {
    return { label: 'Реклама Google', detail: campaign }
  }
  const metaSrc = ['instagram', 'ig', 'facebook', 'fb', 'meta'].includes(src)
  if (metaSrc && PAID_MEDIUMS.includes(med)) {
    return { label: src.startsWith('f') ? 'Реклама Facebook' : 'Реклама Instagram', detail: campaign }
  }
  if (['chatgpt.com', 'chatgpt', 'chat.openai.com'].includes(src) ||
      (!src && !p.fbclid && ['chatgpt.com', 'chat.openai.com'].includes(host))) {
    return { label: 'ChatGPT', detail: src ? 'мітка utm_source' : 'перехід із ' + host }
  }
  if (src === 'instagram' || src === 'ig' || host.includes('instagram') || v.in_app === 'instagram') {
    return { label: 'Instagram (без реклами)', detail: campaign || 'посилання в профілі, сторіс або повідомленні' }
  }
  if (src === 'facebook' || src === 'fb' || host.includes('facebook') || host === 'fb.com' || host.endsWith('.fb.com') || v.in_app === 'facebook') {
    return { label: 'Facebook (без реклами)', detail: campaign }
  }
  if (p.fbclid) {
    return { label: 'Instagram або Facebook', detail: campaign }
  }
  if (src === 'tiktok' || host.includes('tiktok') || v.in_app === 'tiktok') return { label: 'TikTok', detail: campaign }
  if (src === 'telegram' || host === 't.me' || host.includes('telegram') || v.in_app === 'telegram') {
    return { label: 'Telegram', detail: campaign }
  }
  if (host.includes('viber')) return { label: 'Viber', detail: null }
  if (/(^|\.)google\./.test(host) || host.includes('googlequicksearchbox')) {
    return { label: 'Пошук Google (без реклами)', detail: null }
  }
  if (host.includes('bing.') || host.includes('duckduckgo') || host.includes('yahoo')) {
    return { label: 'Пошук (не Google)', detail: host }
  }
  if (src) return { label: `Джерело «${p.utm_source}»`, detail: campaign }
  if (host) return { label: 'Інший сайт', detail: host }
  return { label: 'Прямий захід', detail: 'набрали адресу, закладка або посилання без джерела' }
}

/** Шлях сторінки, на яку людина зайшла (без параметрів). */
export function landingPath(v: VisitSource | null): string | null {
  if (!v?.landing_url) return null
  try {
    return decodeURIComponent(new URL(v.landing_url).pathname)
  } catch {
    return null
  }
}

/** Підпис джерела для замовлення: visit_source, а для старих замовлень — клік Google Ads. */
export function orderSource(order: {
  visit_source?: string | null
  ad_attribution?: string | null
}): { label: string; detail: string | null; landing: string | null } {
  const v = parseVisitSource(order.visit_source)
  if (!v && order.ad_attribution) return { label: 'Реклама Google', detail: null, landing: null }
  return { ...describeVisitSource(v), landing: landingPath(v) }
}

type AttributedOrder = {
  visit_source?: string | null
  status: string
  payment_status: string
  total_amount: string | number
}

// Count completed payments once per order. Never expose query strings or private landing paths.
export function chatGptSummary(rows: AttributedOrder[]) {
  let paid = 0, pending = 0, cents = 0
  const pages = new Map<string, number>()
  for (const row of rows) {
    if (row.status === 'cancelled' || !['paid','pending'].includes(row.payment_status)) continue
    const source = orderSource(row)
    if (source.label !== 'ChatGPT') continue
    if (row.payment_status === 'paid') {
      paid++
      cents += Math.round(Number(row.total_amount) * 100)
    } else pending++
    const path = source.landing
    if (path && /^\/(?:(?:brands|product)\/[a-z0-9а-яіїєґ_-]+|brands|catalog|care-guide|authenticity|skin-test)?$/i.test(path)) {
      pages.set(path, (pages.get(path) || 0) + 1)
    }
  }
  return { paid, pending, revenue:cents / 100, topPages:Array.from(pages).sort((a,b) => b[1]-a[1]).slice(0,5) }
}
