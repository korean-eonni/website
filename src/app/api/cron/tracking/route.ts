import { NextResponse } from 'next/server'
import { retrySales } from '@/lib/checkboxQueue'
import { refreshShipments, verifySender } from '@/lib/nova'
import { ensureUserSchema } from '@/lib/userStore'

export const dynamic = 'force-dynamic'
// Next 14.2 can cache the HTTP queries made by @vercel/postgres even in a dynamic GET.
export const fetchCache = 'force-no-store'
export const maxDuration = 60

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  if (new URL(request.url).searchParams.get('verify') === 'sender') {
    return NextResponse.json(await verifySender().catch(() => ({ error: 'sender-unavailable' })))
  }
  const start = Date.now()
  await ensureUserSchema()
  const checked = await refreshShipments()
  if (checked && Date.now() - start < 15000) await retrySales()
  return NextResponse.json({ checked })
}
