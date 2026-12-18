import { NextResponse } from 'next/server'
import { vitaStock } from '@/lib/vitaGiftStore'

export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json({ stock: await vitaStock() }, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
