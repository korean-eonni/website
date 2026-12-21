import { NextResponse } from 'next/server'
import { pickupPage } from '@/lib/npPickup'

export const dynamic = 'force-dynamic'
export const maxDuration = 12

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const { cityRef, search = '', kind = 'branch', page = 1 } = body ?? {}
  if (typeof cityRef !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(cityRef)
    || (kind !== 'branch' && kind !== 'postomat') || typeof search !== 'string' || search.length > 160
    || !Number.isInteger(page) || page < 1 || page > 500) {
    return NextResponse.json({ warehouses: [], error: 'Перевірте місто та параметри пошуку.' }, { status: 400 })
  }
  try {
    return NextResponse.json(await pickupPage(cityRef, kind, search, page))
  } catch (error) {
    console.error('Nova Poshta pickup lookup failed', error instanceof Error ? error.name : 'unknown')
    return NextResponse.json({ error: 'Нова Пошта зараз не відповідає. Спробуйте ще раз.', warehouses: [] }, { status: 502 })
  }
}
