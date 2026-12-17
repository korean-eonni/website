import { verifyCheckbox } from '@/lib/checkbox'
import { NextResponse } from 'next/server'
import { retryMail, verifyMailbox } from '@/lib/receiptMail'
import { retrySales } from '@/lib/checkboxQueue'
import { ensureUserSchema } from '@/lib/userStore'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== 'Bearer ' + secret) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  }
  await ensureUserSchema()
  if (new URL(request.url).searchParams.get('verify') === 'smtp') {
    return NextResponse.json({ smtp: await verifyMailbox().catch(() => false) })
  }
  if (new URL(request.url).searchParams.get('verify') === 'checkbox') {
    return NextResponse.json(await verifyCheckbox().catch(() => ({ error: 'checkbox-unavailable' })))
  }
  const [pending] = await Promise.all([retrySales(), retryMail()])
  return NextResponse.json({ pending })
}
