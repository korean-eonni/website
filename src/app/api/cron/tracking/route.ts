import { NextResponse } from 'next/server'
import { refreshShipments } from '@/lib/nova'
import { ensureUserSchema } from '@/lib/userStore'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  await ensureUserSchema()
  return NextResponse.json({ checked: await refreshShipments() })
}
