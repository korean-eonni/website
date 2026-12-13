import { NextResponse } from 'next/server'
import { recordSkinTestEvent, SKIN_TEST_EVENT_KINDS, type SkinTestEventKind } from '@/lib/skinTestStats'

export const dynamic = 'force-dynamic'

const SKIN_TYPES = new Set(['dry', 'normal', 'combination', 'oily'])
const GENDERS = new Set(['female', 'male', 'na'])

/** Подія Skin Test для лічильника в адмінці: start / complete / add_all. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const runId = typeof body.runId === 'string' ? body.runId.trim() : ''
    const kind = body.kind as SkinTestEventKind
    if (!/^[a-z0-9-]{8,64}$/i.test(runId) || !SKIN_TEST_EVENT_KINDS.includes(kind)) {
      return NextResponse.json({ ok: false }, { status: 400 })
    }
    const skinType = typeof body.skinType === 'string' && SKIN_TYPES.has(body.skinType) ? body.skinType : null
    const gender = typeof body.gender === 'string' && GENDERS.has(body.gender) ? body.gender : null
    await recordSkinTestEvent({ runId, kind, skinType, gender })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('skin-test event failed', e)
    // Лічильник не повинен заважати тесту — відповідаємо спокійно.
    return NextResponse.json({ ok: false })
  }
}
