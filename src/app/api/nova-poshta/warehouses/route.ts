import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const NOVA_POSHTA_API = 'https://api.novaposhta.ua/v2.0/json/'
const API_KEY = process.env.NOVA_POSHTA_API_KEY || ''

const PAGE_SIZE = 500
const MAX_PAGES = 40
const CACHE_MS = 6 * 60 * 60 * 1000
const CACHE = new Map<string, { data: any[]; expires: number }>()

export async function POST(request: Request) {
  try {
    const { cityRef, search, kind } = await request.json()

    if (!cityRef) {
      return NextResponse.json({ warehouses: [] })
    }

    // FindByString does server-side search across ALL warehouses of the city
    // (name or number), so even huge cities (Kyiv) return complete matches.
    const findByString = typeof search === 'string' ? search.trim() : ''

    const typeRefs: (string | null)[] = [null]
    // 10.12.2026: беремо ВСІ точки міста (сторінками по 500), а не перші 100 —
    // покупець має бачити кожне відділення й поштомат. Список міста кешуємо на 6 год.
    const cacheKey = `${cityRef}|${findByString.toLowerCase()}`
    const cached = CACHE.get(cacheKey)
    let cityPoints: any[]
    if (cached && cached.expires > Date.now()) {
      cityPoints = cached.data
    } else {
      let failed = 0
      const fetchPage = async (typeRef: string | null, page: number): Promise<any[]> => {
        const response = await fetch(NOVA_POSHTA_API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey: API_KEY,
            modelName: 'Address',
            calledMethod: 'getWarehouses',
            methodProperties: {
              CityRef: cityRef,
              ...(findByString ? { FindByString: findByString } : {}),
              ...(typeRef ? { TypeOfWarehouseRef: typeRef } : {}),
              Limit: PAGE_SIZE,
              Page: page,
            },
          }),
          signal: AbortSignal.timeout(10000),
        })
        const data = await response.json()
        if (!data.success) throw new Error(JSON.stringify(data.errors))
        return (data.data || []) as any[]
      }
      const fetchAll = async (typeRef: string | null): Promise<any[]> => {
        const out: any[] = []
        for (let page = 1; page <= MAX_PAGES; page++) {
          let rows: any[] | null = null
          // Нова Пошта інколи не відповідає з першого разу — пробуємо ще раз.
          for (let attempt = 0; attempt < 3 && rows === null; attempt++) {
            if (attempt > 0) await new Promise((r) => setTimeout(r, 400 * attempt))
            try {
              rows = await fetchPage(typeRef, page)
            } catch (e) {
              console.error('Nova Poshta API error:', e)
            }
          }
          if (rows === null) throw new Error('nova-poshta-unavailable')
          out.push(...rows)
          if (rows.length < PAGE_SIZE) break
        }
        return out
      }
      const results = await Promise.all(typeRefs.map(async (typeRef) => {
        try {
          return await fetchAll(typeRef)
        } catch {
          failed++
          return [] as any[]
        }
      }))
      if (failed > 0) {
        return NextResponse.json({ error: 'Нова Пошта зараз не відповідає. Спробуйте ще раз.', warehouses: [] }, { status: 502 })
      }
      cityPoints = results.flat().map((w: any) => ({
        Ref: w.Ref,
        Description: w.Description,
        Number: w.Number,
        TypeOfWarehouse: w.TypeOfWarehouse,
        CategoryOfWarehouse: w.CategoryOfWarehouse,
      }))
      CACHE.set(cacheKey, { data: cityPoints, expires: Date.now() + CACHE_MS })
      if (CACHE.size > 500) CACHE.delete(CACHE.keys().next().value as string)
    }
    // Усі точки міста одним списком; поштомати й відділення розділяємо за категорією.
    const filtered = kind === 'postomat'
      ? cityPoints.filter((w) => w.CategoryOfWarehouse === 'Postomat')
      // Склади фулфілменту — не пункти видачі, покупцю їх не показуємо.
      : cityPoints.filter((w) => w.CategoryOfWarehouse !== 'Postomat' && w.CategoryOfWarehouse !== 'Fulfillment')
    const data = { data: filtered }

    const warehouses = data.data.map((w: any) => ({
      Ref: w.Ref,
      Description: w.Description,
      Number: w.Number,
      TypeOfWarehouse: w.TypeOfWarehouse,
      // "Branch" (відділення) | "Postomat" (поштомат) — used to split the list by type.
      CategoryOfWarehouse: w.CategoryOfWarehouse,
    }))

    // Sort by number
    warehouses.sort((a: any, b: any) => {
      const numA = parseInt(a.Number) || 0
      const numB = parseInt(b.Number) || 0
      return numA - numB
    })

    return NextResponse.json({ warehouses })
  } catch (error: any) {
    console.error('Failed to get warehouses:', error)
    return NextResponse.json({ error: 'Сталася помилка. Спробуйте ще раз.' }, { status: 500 })
  }
}

