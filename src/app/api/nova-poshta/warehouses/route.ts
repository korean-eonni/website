import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const NOVA_POSHTA_API = 'https://api.novaposhta.ua/v2.0/json/'
const API_KEY = process.env.EONNI_NP_KEY?.trim() || process.env.NOVA_POSHTA_API_KEY?.trim() || ''

const PAGE_SIZE = 500
const MAX_PAGES = 40
const CACHE_MS = 6 * 60 * 60 * 1000

type Point = {
  Ref: string
  Description: string
  Number: string
  TypeOfWarehouse: string
  CategoryOfWarehouse?: string
}

// Кеш — по МІСТУ, а не по кожному набраному слову (13.12.2026): раніше кожна
// літера в полі пошуку знову тягнула з Нової Пошти весь Київ (тисячі точок),
// і саме це інколи закінчувалось «Не вдалося завантажити список». Тепер список
// міста завантажується один раз, а пошук іде по ньому тут, без запитів до НП.
const CACHE = new Map<string, { data: Point[]; expires: number }>()
const INFLIGHT = new Map<string, Promise<Point[]>>()

async function fetchPage(cityRef: string, page: number): Promise<any[]> {
  let lastError: unknown = null
  // Нова Пошта інколи не відповідає з першого разу — до 4 спроб із паузою.
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 500 * attempt))
    try {
      const response = await fetch(NOVA_POSHTA_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: API_KEY,
          modelName: 'Address',
          calledMethod: 'getWarehouses',
          methodProperties: { CityRef: cityRef, Limit: PAGE_SIZE, Page: page },
        }),
        signal: AbortSignal.timeout(12000),
      })
      const data = await response.json()
      if (!data.success) throw new Error(JSON.stringify(data.errors))
      return (data.data || []) as any[]
    } catch (e) {
      lastError = e
      console.error('Nova Poshta API error:', e)
    }
  }
  throw lastError ?? new Error('nova-poshta-unavailable')
}

async function loadCity(cityRef: string): Promise<Point[]> {
  const cached = CACHE.get(cityRef)
  if (cached && cached.expires > Date.now()) return cached.data
  const running = INFLIGHT.get(cityRef)
  if (running) return running

  const job = (async () => {
    const rows: any[] = []
    let page = 1
    // Перша сторінка — одна; якщо вона повна, решту тягнемо паралельно по 4.
    const first = await fetchPage(cityRef, page)
    rows.push(...first)
    let more = first.length >= PAGE_SIZE
    page++
    while (more && page <= MAX_PAGES) {
      const batch = [page, page + 1, page + 2, page + 3].filter((p) => p <= MAX_PAGES)
      const pages = await Promise.all(batch.map((p) => fetchPage(cityRef, p)))
      for (const r of pages) {
        rows.push(...r)
        if (r.length < PAGE_SIZE) more = false
      }
      page += batch.length
    }
    const points: Point[] = rows.map((w: any) => ({
      Ref: w.Ref,
      Description: w.Description,
      Number: String(w.Number ?? ''),
      TypeOfWarehouse: w.TypeOfWarehouse,
      CategoryOfWarehouse: w.CategoryOfWarehouse,
    }))
    points.sort((a, b) => (parseInt(a.Number) || 0) - (parseInt(b.Number) || 0))
    CACHE.set(cityRef, { data: points, expires: Date.now() + CACHE_MS })
    if (CACHE.size > 500) CACHE.delete(CACHE.keys().next().value as string)
    return points
  })()
  INFLIGHT.set(cityRef, job)
  try {
    return await job
  } finally {
    INFLIGHT.delete(cityRef)
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[’'ʼ`"«»№#]/g, '').replace(/\s+/g, ' ').trim()

function matches(p: Point, query: string): boolean {
  const q = norm(query)
  if (!q) return true
  // «12» → відділення, номер яких починається з 12 (12, 120, 125…).
  if (/^\d+$/.test(q)) return p.Number.startsWith(q)
  const hay = norm(`${p.Number} ${p.Description}`)
  return q.split(' ').every((t) => hay.includes(t))
}

export async function POST(request: Request) {
  try {
    const { cityRef, search, kind } = await request.json()
    if (!cityRef) return NextResponse.json({ warehouses: [] })

    let cityPoints: Point[]
    try {
      cityPoints = await loadCity(String(cityRef))
    } catch {
      return NextResponse.json({ error: 'Нова Пошта зараз не відповідає. Спробуйте ще раз.', warehouses: [] }, { status: 502 })
    }

    const byKind = kind === 'postomat'
      ? cityPoints.filter((w) => w.CategoryOfWarehouse === 'Postomat')
      // Склади фулфілменту — не пункти видачі, покупцю їх не показуємо.
      : cityPoints.filter((w) => w.CategoryOfWarehouse !== 'Postomat' && w.CategoryOfWarehouse !== 'Fulfillment')
    const query = typeof search === 'string' ? search : ''
    const warehouses = byKind.filter((w) => matches(w, query))

    return NextResponse.json({ warehouses })
  } catch (error: any) {
    console.error('Failed to get warehouses:', error)
    return NextResponse.json({ error: 'Сталася помилка. Спробуйте ще раз.' }, { status: 500 })
  }
}
