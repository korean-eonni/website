const endpoint = 'https://api.novaposhta.ua/v2.0/json/'
const pageSize = 100
const cache = new Map<string, { expires: number; result: Page }>()
const pending = new Map<string, Promise<Page>>()

type Point = {
  Ref: string
  Description: string
  Number: string
  TypeOfWarehouse: string
  CategoryOfWarehouse?: string
}
type Page = { warehouses: Point[]; hasMore: boolean }
type Kind = 'branch' | 'postomat'

const normalize = (s: string) => s.toLowerCase().replace(/[’'ʼ`"«»№#]/g, '').replace(/[,\s]+/g, ' ').trim()

async function fetchPage(cityRef: string, kind: Kind, term: string, page: number): Promise<Page> {
  const methodProperties = {
    CityRef: cityRef,
    // The request uses "Warehouse" even though response rows say "Branch" or "DropOff".
    CategoryOfWarehouse: kind === 'postomat' ? 'Postomat' : 'Warehouse',
    Limit: pageSize,
    Page: page,
    ...(term ? { FindByString: term } : {}),
  }
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(4000),
    body: JSON.stringify({
      apiKey: process.env.EONNI_NP_KEY?.trim() || process.env.NOVA_POSHTA_API_KEY?.trim() || '',
      modelName: 'Address', calledMethod: 'getWarehouses', methodProperties,
    }),
  })
  if (!response.ok) throw new Error('carrier-http-' + response.status)
  const payload = await response.json()
  if (!payload.success || !Array.isArray(payload.data)) throw new Error('carrier-response')
  const rows: Point[] = payload.data
  const total = Number(payload.info?.totalCount)
  if (!rows.length && total > (page - 1) * pageSize) throw new Error('carrier-empty-page')
  const warehouses = rows.filter(w => w.Ref && w.Description && w.CategoryOfWarehouse !== 'Fulfillment'
    && (w.CategoryOfWarehouse === 'Postomat') === (kind === 'postomat'))
    .map(w => ({
      Ref: w.Ref, Description: w.Description, Number: String(w.Number ?? ''),
      CategoryOfWarehouse: w.CategoryOfWarehouse, TypeOfWarehouse: w.TypeOfWarehouse,
    }))
  return { warehouses, hasMore: Number.isFinite(total) ? page * pageSize < total : rows.length === pageSize }
}

async function loadPage(cityRef: string, kind: Kind, term: string, page: number): Promise<Page> {
  const key = JSON.stringify([cityRef, kind, term, page])
  const cached = cache.get(key)
  if (cached && cached.expires > Date.now()) return cached.result
  const running = pending.get(key)
  if (running) return running

  // Short bursts can fail for about a second. Space retries apart, with jitter
  // across instances. Do not start a further retry after a slow response.
  const job = (async () => {
    const start = Date.now()
    for (let attempt = 0; ; attempt++) {
      try {
        return await fetchPage(cityRef, kind, term, page)
      } catch (err) {
        if (attempt >= 2 || Date.now() - start > 4150) throw err
        await new Promise(resolve => setTimeout(resolve, 1150 + Math.random() * 250))
      }
    }
  })()
  pending.set(key, job)
  try {
    const result = await job
    if (result.warehouses.length) {
      cache.set(key, { result, expires: Date.now() + 15 * 60_000 })
      if (cache.size > 250) cache.delete(cache.keys().next().value as string)
    }
    return result
  } finally {
    pending.delete(key)
  }
}

export async function pickupPage(cityRef: string, kind: Kind, query: string, page: number): Promise<Page> {
  const q = normalize(query)
  const numeric = /^\d+$/.test(q)
  // FindByString matches a contiguous substring. A street and house number
  // can be separated by punctuation, so narrow by one word and match the rest locally.
  const tokens = q.split(' ')
  const words = query.toLowerCase().split(/[\s,’'ʼ`"«»№#]+/)
  const term = numeric ? '№' + q : words.reduce((a, b) => a.length >= b.length ? a : b)
  const result = await loadPage(cityRef, kind, term, page)
  if (!q) return result
  const warehouses = result.warehouses.filter(w => {
    if (numeric) return w.Number.startsWith(q)
    const text = normalize(w.Number + ' ' + w.Description)
    return tokens.every(token => text.includes(token))
  })
  return { warehouses, hasMore: result.hasMore }
}
