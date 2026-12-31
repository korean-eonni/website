import { sql } from '@vercel/postgres'
import { syncEonni, auditCheckbox, verifyCheckbox } from '@/lib/checkbox'
import { NextResponse } from 'next/server'
import { retryMail, verifyMailbox } from '@/lib/receiptMail'
import { retrySales } from '@/lib/checkboxQueue'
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
  await ensureUserSchema()
  if (new URL(request.url).searchParams.get('verify') === 'smtp') {
    return NextResponse.json({ smtp: await verifyMailbox().catch(() => false) })
  }
  if (new URL(request.url).searchParams.get('verify') === 'checkbox') {
    return NextResponse.json(await verifyCheckbox().catch(() => ({ error: 'checkbox-unavailable' })))
  }
  if (new URL(request.url).searchParams.get('verify') === 'receipts') {
    const {rows}=await sql<{id:string,total_amount:number}>`SELECT o.id,o.total_amount FROM orders o
      JOIN eonni_receipts r ON r.order_id=o.id WHERE r.historical ORDER BY o.created_at LIMIT 50`
    return NextResponse.json(await auditCheckbox(rows),{headers:{'Cache-Control':'private, no-store'}})
  }
  const [pending] = await Promise.all([retrySales(), retryMail()])
  return NextResponse.json({ pending })
}

export async function POST(request: Request) {
  const secret=process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization')!=='Bearer '+secret ||
    request.headers.get('x-eonni-action')!=='sync-offline') {
    return NextResponse.json({error:'unauthorized'},{status:401})
  }
  return NextResponse.json(await syncEonni())
}
