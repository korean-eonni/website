import Link from 'next/link'
import { isAuthed } from '@/lib/adminAuth'
import { getSkinTestStats, type SkinTestStats } from '@/lib/skinTestStats'

export const dynamic = 'force-dynamic'

const SKIN_TYPE_UA: Record<string, string> = {
  dry: 'Суха', normal: 'Нормальна', combination: 'Комбінована', oily: 'Жирна', '—': 'Не визначено',
}

function pct(part: number, whole: number) {
  if (!whole) return '—'
  return `${Math.round((part / whole) * 100)}%`
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('uk-UA', {
      timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return iso
  }
}

/** Лічильник Skin Test (13.12.2026). Рахує з 13.12.2026 — раніше проходження ніде не зберігались. */
export default async function AdminSkinTestPage() {
  if (!isAuthed()) {
    return (
      <main className="min-h-screen bg-[#F8F7FB] flex items-center justify-center p-6">
        <div className="text-center">
          <h1 className="font-bebas text-[40px] text-black mb-4">Потрібен вхід</h1>
          <Link href="/admin" className="inline-block px-6 py-3 bg-[#4348AE] text-white rounded-lg font-semibold">
            Перейти до входу
          </Link>
        </div>
      </main>
    )
  }

  let stats: SkinTestStats | null = null
  let failed = false
  try {
    stats = await getSkinTestStats()
  } catch (e) {
    console.error('skin-test stats failed', e)
    failed = true
  }

  const periods = stats
    ? ([
        ['Сьогодні', stats.today],
        ['За 7 днів', stats.week],
        ['За 30 днів', stats.month],
        ['Усього', stats.totals],
      ] as const)
    : []

  return (
    <main className="min-h-screen bg-[#F8F7FB] py-8 sm:py-12">
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h1 className="font-bebas uppercase text-[36px] sm:text-[44px] text-black leading-none">Skin Test</h1>
          <Link href="/admin" className="h-10 px-4 rounded-lg border border-[#4348AE] text-[#4348AE] uppercase text-[14px] flex items-center hover:bg-[#F5F3FF]">
            ← До адмінки
          </Link>
        </div>

        {failed || !stats ? (
          <p className="rounded-xl bg-white p-6 text-[#9B2C2C]">Не вдалося завантажити дані. Оновіть сторінку трохи пізніше.</p>
        ) : (
          <>
            <p className="mb-6 text-[14px] text-[#666]">
              Рахуємо з 13.12.2026 (раніше проходження ніде не зберігались). Перша подія: {formatDate(stats.firstAt)}.
            </p>

            {/* Головне число */}
            <div className="grid gap-4 sm:grid-cols-3 mb-8">
              <div className="rounded-2xl bg-white p-5 border border-[#E5E5E5]">
                <p className="text-[13px] text-[#666]">Пройшли тест до кінця</p>
                <p className="mt-1 font-bebas text-[48px] leading-none text-[#4348AE]">{stats.totals.complete}</p>
                <p className="mt-1 text-[13px] text-[#666]">з {stats.totals.start} тих, хто почав ({pct(stats.totals.complete, stats.totals.start)})</p>
              </div>
              <div className="rounded-2xl bg-white p-5 border border-[#E5E5E5]">
                <p className="text-[13px] text-[#666]">Додали весь догляд у кошик</p>
                <p className="mt-1 font-bebas text-[48px] leading-none text-[#E84A8A]">{stats.totals.add_all}</p>
                <p className="mt-1 text-[13px] text-[#666]">{pct(stats.totals.add_all, stats.totals.complete)} від тих, хто дійшов до результату</p>
              </div>
              <div className="rounded-2xl bg-white p-5 border border-[#E5E5E5]">
                <p className="text-[13px] text-[#666]">Замовлень зі знижкою за тест</p>
                <p className="mt-1 font-bebas text-[48px] leading-none text-black">{stats.ordersWithDiscount}</p>
                <p className="mt-1 text-[13px] text-[#666]">за весь час, без скасованих</p>
              </div>
            </div>

            {/* По періодах */}
            <section className="rounded-2xl bg-white border border-[#E5E5E5] p-5 mb-8 overflow-x-auto">
              <h2 className="font-bebas uppercase text-[24px] text-black mb-3">По періодах</h2>
              <table className="w-full text-[14px]">
                <thead>
                  <tr className="text-left text-[#666]">
                    <th className="py-2 pr-4 font-normal">Період</th>
                    <th className="py-2 pr-4 font-normal">Почали</th>
                    <th className="py-2 pr-4 font-normal">Пройшли до кінця</th>
                    <th className="py-2 font-normal">Додали весь догляд</th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map(([label, v]) => (
                    <tr key={label} className="border-t border-[#F0F0F0]">
                      <td className="py-2 pr-4 text-black">{label}</td>
                      <td className="py-2 pr-4">{v.start}</td>
                      <td className="py-2 pr-4 font-semibold">{v.complete}</td>
                      <td className="py-2">{v.add_all}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <div className="grid gap-8 lg:grid-cols-2">
              {/* По днях */}
              <section className="rounded-2xl bg-white border border-[#E5E5E5] p-5 overflow-x-auto">
                <h2 className="font-bebas uppercase text-[24px] text-black mb-3">По днях (30 днів)</h2>
                {stats.byDay.length === 0 ? (
                  <p className="text-[14px] text-[#666]">Ще ніхто не проходив тест після запуску лічильника.</p>
                ) : (
                  <table className="w-full text-[14px]">
                    <thead>
                      <tr className="text-left text-[#666]">
                        <th className="py-2 pr-4 font-normal">День</th>
                        <th className="py-2 pr-4 font-normal">Почали</th>
                        <th className="py-2 pr-4 font-normal">До кінця</th>
                        <th className="py-2 font-normal">Весь догляд</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.byDay.map((d) => (
                        <tr key={d.day} className="border-t border-[#F0F0F0]">
                          <td className="py-2 pr-4 text-black">{d.day}</td>
                          <td className="py-2 pr-4">{d.start}</td>
                          <td className="py-2 pr-4 font-semibold">{d.complete}</td>
                          <td className="py-2">{d.add_all}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>

              {/* Типи шкіри */}
              <section className="rounded-2xl bg-white border border-[#E5E5E5] p-5">
                <h2 className="font-bebas uppercase text-[24px] text-black mb-3">Який тип шкіри виходить</h2>
                {stats.bySkinType.length === 0 ? (
                  <p className="text-[14px] text-[#666]">Даних ще немає.</p>
                ) : (
                  <ul className="space-y-2 text-[14px]">
                    {stats.bySkinType.map((t) => (
                      <li key={t.skin_type} className="flex items-center justify-between border-t border-[#F0F0F0] pt-2 first:border-0 first:pt-0">
                        <span className="text-black">{SKIN_TYPE_UA[t.skin_type] ?? t.skin_type}</span>
                        <span className="font-semibold">{t.n} <span className="font-normal text-[#666]">({pct(t.n, stats!.totals.complete)})</span></span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </main>
  )
}
