import Link from 'next/link'
import { sql } from '@vercel/postgres'
import { isAuthed } from '@/lib/adminAuth'
import { normalizePhone } from '@/lib/phone'
import CopyAll from './CopyAll'

export const dynamic = 'force-dynamic'

type Row = { id: number; email: string | null; phone: string | null; created_at: string }

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('uk-UA', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
      timeZone: 'Europe/Kyiv',
    })
  } catch {
    return iso
  }
}

/** Підписники блоку «Підписатись на пропозиції» (10.12.2026). */
export default async function AdminSubscribersPage() {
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

  let rows: Row[] = []
  try {
    const res = await sql<Row>`SELECT id, email, phone, created_at FROM subscribers ORDER BY created_at DESC LIMIT 2000`
    rows = res.rows
  } catch {
    rows = [] // таблиці ще немає — ніхто не підписувався
  }

  const list = rows.map((r) => ({
    ...r,
    phone: r.phone ? normalizePhone(r.phone) || r.phone : null,
  }))
  const phones = list.map((r) => r.phone).filter(Boolean) as string[]
  const emails = list.map((r) => r.email).filter(Boolean) as string[]

  return (
    <main className="min-h-screen bg-[#F8F7FB] py-10">
      <div className="max-w-[900px] mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-8">
          <div>
            <h1 className="font-bebas text-[26px] sm:text-[40px] leading-tight sm:leading-none text-black break-words">Підписники на пропозиції</h1>
            <p className="text-[14px] text-[#666] mt-1">Усього: {list.length} · Телефонів: {phones.length} · Email: {emails.length}</p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <Link href="/admin/orders" className="h-10 px-4 inline-flex items-center rounded-lg border border-black text-black uppercase text-[14px] hover:bg-black hover:text-white transition-colors">
              Замовлення
            </Link>
            <Link href="/admin" className="h-10 px-4 inline-flex items-center rounded-lg border border-black text-black uppercase text-[14px] hover:bg-black hover:text-white transition-colors">
              Товари
            </Link>
          </div>
        </div>

        {(phones.length > 0 || emails.length > 0) && (
          <div className="flex flex-wrap gap-2 sm:gap-3 mb-5">
            {phones.length > 0 && <CopyAll text={phones.join('\n')} label="Скопіювати всі телефони" />}
            {emails.length > 0 && <CopyAll text={emails.join('\n')} label="Скопіювати всі email" />}
          </div>
        )}

        {list.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E5E5E5] p-10 text-center text-[#666]">
            Поки ніхто не підписався.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E5E5E5] p-5 sm:p-6">
            <ul className="space-y-1">
              {list.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px] border-t border-[#EEE] pt-2 first:border-0 first:pt-0">
                  <div className="flex flex-wrap items-center gap-3 min-w-0">
                    {r.phone && (
                      <>
                        <a href={`tel:${r.phone}`} className="text-[#4348AE] hover:underline">{r.phone}</a>
                        <a href={`viber://chat?number=${encodeURIComponent(r.phone)}`} className="text-[12px] px-2 py-[2px] rounded-full bg-[#F5F3FF] text-[#7360F2] font-medium">
                          Viber
                        </a>
                      </>
                    )}
                    {r.email && (
                      <a href={`mailto:${r.email}`} className="text-[#4348AE] hover:underline break-all">{r.email}</a>
                    )}
                  </div>
                  <span className="text-[12px] text-[#999]">{formatDate(r.created_at)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </main>
  )
}
