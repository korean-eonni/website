import { NextResponse } from 'next/server'
import { maskOptions } from '@/lib/setMasksStore'

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json(await maskOptions(), {headers:{'Cache-Control':'no-store'}})
}
