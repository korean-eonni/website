import { NextResponse } from 'next/server'
import { isAuthed } from '@/lib/adminAuth'
import { messageId } from '@/lib/siteMessages'
import { inbox, markMessageRead } from '@/lib/siteMessageStore'

export const dynamic = 'force-dynamic'

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export async function GET(request: Request) {
  if (!isAuthed()) return reply({}, 401)
  const page = Number(new URL(request.url).searchParams.get('page'))
  if (!Number.isSafeInteger(page) || page < 0 || page > 100000) return reply({}, 400)
  try {
    return reply(await inbox(page))
  } catch {
    return reply({}, 503)
  }
}

export async function PATCH(request: Request) {
  if (!isAuthed()) return reply({}, 401)
  if (request.headers.get('sec-fetch-site') === 'cross-site' || request.headers.get('content-type') !== 'application/json') return reply({}, 403)
  const body = await request.json().catch(() => null)
  if (typeof body?.id !== 'string' || !messageId.test(body.id)) return reply({}, 400)
  try {
    return await markMessageRead(body.id) ? reply({ ok: true }) : reply({}, 404)
  } catch {
    return reply({}, 503)
  }
}
