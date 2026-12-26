import { NextResponse } from 'next/server'
import { messageId, validateMessage } from '@/lib/siteMessages'
import { receiveMessage } from '@/lib/siteMessageStore'

export async function POST(request: Request) {
  const error = (status: number) => NextResponse.json({ ok: false }, { status })
  if (request.headers.get('sec-fetch-site') === 'cross-site') return error(403)
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return error(415)
  if (Number(request.headers.get('content-length')) > 20000) return error(413)
  const body = await request.json().catch(() => null)
  if (!body || body.website || typeof body.id !== 'string' || !messageId.test(body.id)
    || typeof body.name !== 'string' || typeof body.phone !== 'string' || typeof body.message !== 'string') {
    return error(400)
  }
  const fields = validateMessage(body)
  if ('error' in fields) return error(400)
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
    if (!await receiveMessage({ ...fields, id: body.id }, ip)) return error(429)
    return NextResponse.json({ ok: true })
  } catch {
    return error(503)
  }
}
