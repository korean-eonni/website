import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const NOVA_POSHTA_API = 'https://api.novaposhta.ua/v2.0/json/'
const API_KEY = process.env.NOVA_POSHTA_API_KEY || ''
/** Типи точок Нової Пошти: «Поштомат» і «Поштомат ПриватБанку». */
const POSTOMAT_TYPE_REFS = ['f9316480-5f2d-425d-bc2c-ac7cd29decf0', '95dc212d-479c-4ffb-a8ab-8c1b9073d0bc']

export async function POST(request: Request) {
  try {
    const { cityRef, search, kind } = await request.json()

    if (!cityRef) {
      return NextResponse.json({ warehouses: [] })
    }

    // FindByString does server-side search across ALL warehouses of the city
    // (name or number), so even huge cities (Kyiv) return complete matches.
    const findByString = typeof search === 'string' ? search.trim() : ''

    // 10.12.2026: поштомати просимо в Нової Пошти окремо за типом — інакше в перших 50
    // точках великого міста (Київ) були самі відділення і список поштоматів був порожній.
    const typeRefs: (string | null)[] = kind === 'postomat' ? POSTOMAT_TYPE_REFS : [null]
    let failed = 0
    const fetchType = async (typeRef: string | null): Promise<any[]> => {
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
            // Відділення: беремо більше, бо поштомати відсіюємо нижче.
            Limit: typeRef ? 100 : 500,
            Page: 1,
          },
        }),
        signal: AbortSignal.timeout(8000),
      })
      const data = await response.json()
      if (!data.success) throw new Error(JSON.stringify(data.errors))
      return (data.data || []) as any[]
    }
    const results = await Promise.all(typeRefs.map(async (typeRef) => {
      // Нова Пошта інколи не відповідає з першого разу — пробуємо ще раз (10.12.2026),
      // інакше покупець бачив «поштоматів не знайдено» у Києві.
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await fetchType(typeRef)
        } catch (e) {
          console.error('Nova Poshta API error:', e)
        }
      }
      failed++
      return [] as any[]
    }))
    if (failed === typeRefs.length) {
      return NextResponse.json({ error: 'Нова Пошта зараз не відповідає. Спробуйте ще раз.', warehouses: [] }, { status: 502 })
    }
    const all = results.flat()
    const filtered = kind === 'postomat' ? all : all.filter((w) => w.CategoryOfWarehouse !== 'Postomat').slice(0, 150)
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

