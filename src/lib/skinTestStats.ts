import { sql } from '@vercel/postgres'

/**
 * Лічильник Skin Test (13.12.2026, на її прохання): скільки людей почали тест,
 * дійшли до результату й додали весь рекомендований догляд у кошик.
 * Одна подія кожного виду на одне проходження (run_id) — повторні запити не множать цифри.
 * Ніяких персональних даних: лише вид події, тип шкіри, стать із тесту і час.
 */
export type SkinTestEventKind = 'start' | 'complete' | 'add_all'
export const SKIN_TEST_EVENT_KINDS: SkinTestEventKind[] = ['start', 'complete', 'add_all']

let ready: Promise<void> | null = null
export function ensureSkinTestSchema(): Promise<void> {
  if (!ready) {
    ready = sql`
      CREATE TABLE IF NOT EXISTS skin_test_events (
        id SERIAL PRIMARY KEY,
        run_id TEXT NOT NULL,
        kind TEXT NOT NULL,
        skin_type TEXT,
        gender TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (run_id, kind)
      )
    `.then(() => undefined).catch((e) => { ready = null; throw e })
  }
  return ready
}

export async function recordSkinTestEvent(e: { runId: string; kind: SkinTestEventKind; skinType?: string | null; gender?: string | null }) {
  await ensureSkinTestSchema()
  await sql`
    INSERT INTO skin_test_events (run_id, kind, skin_type, gender)
    VALUES (${e.runId}, ${e.kind}, ${e.skinType ?? null}, ${e.gender ?? null})
    ON CONFLICT (run_id, kind) DO NOTHING
  `
}

export type SkinTestStats = {
  totals: Record<SkinTestEventKind, number>
  today: Record<SkinTestEventKind, number>
  week: Record<SkinTestEventKind, number>
  month: Record<SkinTestEventKind, number>
  firstAt: string | null
  byDay: { day: string; start: number; complete: number; add_all: number }[]
  bySkinType: { skin_type: string; n: number }[]
  ordersWithDiscount: number
}

const zero = (): Record<SkinTestEventKind, number> => ({ start: 0, complete: 0, add_all: 0 })

export async function getSkinTestStats(): Promise<SkinTestStats> {
  await ensureSkinTestSchema()
  const { rows } = await sql<{ kind: SkinTestEventKind; total: number; today: number; week: number; month: number }>`
    SELECT kind,
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'Europe/Kyiv')::date = (NOW() AT TIME ZONE 'Europe/Kyiv')::date)::int AS today,
      COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days')::int AS week,
      COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days')::int AS month
    FROM skin_test_events GROUP BY kind
  `
  const totals = zero(), today = zero(), week = zero(), month = zero()
  for (const r of rows) {
    if (!(r.kind in totals)) continue
    totals[r.kind] = r.total; today[r.kind] = r.today; week[r.kind] = r.week; month[r.kind] = r.month
  }
  const first = await sql<{ first_at: Date | string | null }>`SELECT MIN(created_at) AS first_at FROM skin_test_events`
  const firstRaw = first.rows[0]?.first_at ?? null
  const firstAt = firstRaw ? new Date(firstRaw).toISOString() : null
  const days = await sql<{ day: string; start: number; complete: number; add_all: number }>`
    SELECT to_char((created_at AT TIME ZONE 'Europe/Kyiv')::date, 'DD.MM.YYYY') AS day,
      COUNT(*) FILTER (WHERE kind = 'start')::int AS start,
      COUNT(*) FILTER (WHERE kind = 'complete')::int AS complete,
      COUNT(*) FILTER (WHERE kind = 'add_all')::int AS add_all
    FROM skin_test_events
    WHERE created_at > NOW() - INTERVAL '30 days'
    GROUP BY (created_at AT TIME ZONE 'Europe/Kyiv')::date
    ORDER BY (created_at AT TIME ZONE 'Europe/Kyiv')::date DESC
  `
  const types = await sql<{ skin_type: string; n: number }>`
    SELECT COALESCE(skin_type, '—') AS skin_type, COUNT(*)::int AS n
    FROM skin_test_events WHERE kind = 'complete'
    GROUP BY 1 ORDER BY 2 DESC
  `
  let ordersWithDiscount = 0
  try {
    const o = await sql<{ n: number }>`SELECT COUNT(*)::int AS n FROM orders WHERE (notes ILIKE '%SKINTEST10%' OR notes ILIKE '%SKINTEST5%') AND status <> 'cancelled'`
    ordersWithDiscount = o.rows[0]?.n ?? 0
  } catch { /* таблиці замовлень може не бути локально */ }
  return {
    totals, today, week, month,
    firstAt,
    byDay: days.rows,
    bySkinType: types.rows,
    ordersWithDiscount,
  }
}
