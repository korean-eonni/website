import { parseAdAttribution } from './adAttribution'
import { parseVisitSource } from './visitSource'
import { META_PIXEL_ID } from './metaPixel'

export type Channel = 'google' | 'meta'
export type Route = { channel: Channel; destination: string; agent: string | null }
type Source = { ad_attribution?: string | null; visit_source?: string | null }
export type Payment = Source & {
  id: string
  total_amount: number | string
  payment_confirmed_at: string
  payment_status: string
  status: string
}
const day = 86400000
const validId = (id?: string) => id && /^[a-zA-Z0-9_.~-]{5,299}$/.test(id)
const recent = (at: string, now: number) => {
  const age = now - Date.parse(at)
  return age >= 0 && age <= 30 * day
}

// Explicit production opt-in per destination. The old Drive credentials are unrelated.
export function destinations() {
  const env = process.env
  const live = env.VERCEL_ENV === 'production'
  const account = env.ADS_CUSTOMER_ID || ''
  const action = env.ADS_UPLOAD_ACTION_ID || ''
  const google = live && env.ADS_PAID_IMPORT === 'on' && /^\d{10}$/.test(account)
    && /^\d+$/.test(action) && env.ADS_OAUTH_CLIENT_ID && env.ADS_OAUTH_CLIENT_SECRET
    && env.ADS_OAUTH_REFRESH_TOKEN ? account + '/' + action : null
  const meta = live && env.META_PAID_IMPORT === 'on' && env.META_CAPI_TOKEN ? META_PIXEL_ID : null
  return { google, meta }
}

function googleClick(source: Source) {
  const ad = parseAdAttribution(source.ad_attribution)
  for (const key of ['gclid', 'gbraid', 'wbraid'] as const) {
    const id = ad?.params?.[key]
    if (ad && id && validId(id)) return { at: ad.clicked_at, identifiers: { [key]: id } }
  }
}

function metaClick(source: Source) {
  const visit = parseVisitSource(source.visit_source)
  const id = visit?.params?.fbclid
  if (visit && validId(id)) return { at: visit.at, fbc: 'fb.1.' + Date.parse(visit.at) + '.' + id }
}

// Called once, with allowlisted attribution. Never assign server ownership retroactively.
export function purchaseRoutes(source: Source, headers: Headers, now = Date.now()): Route[] {
  const routes: Route[] = []
  if (headers.get('sec-gpc') === '1' || headers.get('dnt') === '1') return routes
  const active = destinations()
  if (active.google) {
    const click = googleClick(source)
    if (click && recent(click.at, now)) routes.push({ channel:'google', destination:active.google, agent:null })
  }
  if (active.meta) {
    const click = metaClick(source)
    const agent = headers.get('user-agent')?.trim()
    if (click && recent(click.at, now) && agent && agent.length <= 512) {
      routes.push({ channel:'meta', destination:active.meta, agent })
    }
  }
  return routes
}

export function payload(route: Route, order: Payment, now = Date.now()) {
  const paid = Date.parse(order.payment_confirmed_at)
  const value = Number(order.total_amount)
  if (order.status === 'cancelled' || order.payment_status !== 'paid' ||
    !Number.isFinite(paid) || paid > now || !Number.isFinite(value) || value <= 0 ||
    !/^ORD-[A-Z0-9]+-[A-Z0-9]+$/.test(order.id)) return null
  if (route.channel === 'google') {
    const click = googleClick(order)
    if (!click || !(Date.parse(click.at) <= paid) || now - Date.parse(click.at) >= 90 * day) return null
    const [accountId, productDestinationId] = route.destination.split('/')
    const account = { accountType:'GOOGLE_ADS', accountId }
    return {
      destinations: [{ operatingAccount:account, loginAccount:account, productDestinationId }],
      events: [{
        eventTimestamp:new Date(paid).toISOString(), transactionId:order.id, eventSource:'WEB',
        conversionValue:value, currency:'UAH', adIdentifiers:click.identifiers,
      }],
    }
  }
  const click = metaClick(order)
  if (!route.agent || !click || !(Date.parse(click.at) <= paid) || now - paid >= 7 * day) return null
  return {
    data: [{
      event_name:'Purchase', event_id:order.id, event_time:Math.floor(paid / 1000),
      action_source:'website', event_source_url:'https://eonni.com.ua/checkout',
      user_data:{ fbc:click.fbc, client_user_agent:route.agent },
      custom_data:{ currency:'UAH', value, order_id:order.id },
    }],
  }
}

export type Outcome = 'accepted' | 'retry' | 'review'
export async function deliver(route: Route, order: Payment, signal: AbortSignal): Promise<Outcome> {
  const body = payload(route, order)
  if (!body || destinations()[route.channel] !== route.destination) return 'review'
  let token = process.env.META_CAPI_TOKEN
  const google = route.channel === 'google'
  if (google) {
    try {
      const auth = await fetch('https://oauth2.googleapis.com/token', {
        method:'POST', signal, redirect:'error', cache:'no-store',
        body:new URLSearchParams({
          grant_type:'refresh_token', client_id:process.env.ADS_OAUTH_CLIENT_ID!,
          client_secret:process.env.ADS_OAUTH_CLIENT_SECRET!, refresh_token:process.env.ADS_OAUTH_REFRESH_TOKEN!,
        }),
      })
      if (!auth.ok) return auth.status === 429 || auth.status >= 500 ? 'retry' : 'review'
      token = (await auth.json()).access_token
    } catch { return 'retry' }
  }
  if (!token) return 'review'
  const url = google ? 'https://datamanager.googleapis.com/v1/events:ingest'
    : 'https://graph.facebook.com/v25.0/' + META_PIXEL_ID + '/events'
  try {
    const response = await fetch(url, {
      method:'POST', signal, redirect:'error', cache:'no-store',
      headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + token },
      body:JSON.stringify(body),
    })
    if (response.status === 429 || response.status >= 500) return 'retry'
    if (!response.ok) return 'review'
    const result = await response.json()
    const accepted = google ? Boolean(result.requestId) : result.events_received === 1
    return accepted ? 'accepted' : 'review'
  } catch {
    // An interrupted request may have succeeded. Do not blindly replay it.
    return 'review'
  }
}
