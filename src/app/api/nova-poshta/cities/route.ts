import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const NOVA_POSHTA_API = 'https://api.novaposhta.ua/v2.0/json/'
const API_KEY = process.env.EONNI_NP_KEY?.trim() || process.env.NOVA_POSHTA_API_KEY?.trim() || ''

export async function POST(request: Request) {
  try {
    const { search } = await request.json()

    if (!search || search.length < 2) {
      return NextResponse.json({ cities: [] })
    }

    const response = await fetch(NOVA_POSHTA_API, {
      method: 'POST',
      signal: AbortSignal.timeout(4500),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: API_KEY,
        modelName: 'Address',
        calledMethod: 'searchSettlements',
        methodProperties: {
          CityName: search,
          Limit: 20,
          Page: 1,
        },
      }),
    })

    const data = await response.json()

    if (!response.ok || !data.success) {
      return NextResponse.json({ cities: [] }, { status: 502 })
    }

    const cities = data.data?.[0]?.Addresses?.map((addr: any) => ({
      Ref: addr.DeliveryCity,        // city ref — used by getWarehouses
      SettlementRef: addr.Ref,       // settlement ref — used by searchSettlementStreets
      Description: addr.Present,
      AreaDescription: addr.Area,
    })) || []

    return NextResponse.json({ cities })
  } catch (error: any) {
    console.error('Failed to search cities:', error)
    return NextResponse.json({ error: 'Сталася помилка. Спробуйте ще раз.' }, { status: 500 })
  }
}

