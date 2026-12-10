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
    const results = await Promise.all(typeRefs.map(async (typeRef) => {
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
            Limit: 100,
            Page: 1,
          },
        }),
      })
      const data = await response.json()
      if (!data.success) {
        console.error('Nova Poshta API error:', data.errors)
        return []
      }
      return (data.data || []) as any[]
    }))
    const data = { data: results.flat() }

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
    return NextResponse.json({ error: error.message || 'Failed to get warehouses' }, { status: 500 })
  }
}

