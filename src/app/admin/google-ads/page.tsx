import Link from 'next/link'
import { isAuthed } from '@/lib/adminAuth'
import { getGoogleAdsOrders, getOrderItems, type OrderItem } from '@/lib/userStore'
import { parseAdAttribution } from '@/lib/adAttribution'
import { googlePaymentSummary } from '@/lib/paidConversions'
import { purchaseReport } from '@/lib/paidQueue'

export const dynamic = 'force-dynamic'

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString('uk-UA', {
      timeZone: 'Europe/Kyiv',
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function timeBetween(fromIso: string, toIso: string) {
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return '—'
  const min = Math.round(ms / 60000)
  if (min < 60) return `${min} хв`
  const h = Math.round(min / 60)
  if (h < 48) return `${h} год`
  return `${Math.round(h / 24)} дн`
}

const MATCH_TYPES: Record<string, string> = { e: 'точна', p: 'фразова', b: 'широка' }
const NETWORKS: Record<string, string> = {
  g: 'Пошук Google', s: 'Пошукові партнери', d: 'Медійна мережа', ytv: 'YouTube', x: 'Performance Max',
}
const DEVICES: Record<string, string> = { m: 'телефон', t: 'планшет', c: 'комп’ютер' }
const STATUS: Record<string, string> = {
  pending: 'Нове', confirmed: 'Підтверджено', processing: 'В роботі', shipped: 'Відправлено',
  delivered: 'Доставлено', cancelled: 'Скасовано',
}
const PAY: Record<string, string> = { pending: 'очікує', paid: 'оплачено', failed: 'не пройшла', refunded: 'повернено' }
const PAY_METHOD: Record<string, string> = {
  cash_on_delivery: 'Накладений платіж', platon: 'Картка онлайн', card: 'На картку', bank_transfer: 'Рахунок ФОП',
}

function landingPath(url: string) {
  try {
    const u = new URL(url)
    return u.pathname || '/'
  } catch {
    return url || '—'
  }
}

export default async function AdminGoogleAdsPage() {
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

  const orders = await getGoogleAdsOrders(500)
  const summary = googlePaymentSummary(orders)
  const report = await purchaseReport().catch(() => null)
  const itemsByOrder = new Map<string, OrderItem[]>()
  await Promise.all(
    orders.map(async (o) => {
      itemsByOrder.set(o.id, await getOrderItems(o.id))
    }),
  )

  const active = orders.filter((o) => o.status !== 'cancelled' && o.payment_status === 'paid')
  const cod = active.filter(o => o.payment_method === 'cash_on_delivery')
  const codRevenue = cod.reduce((sum, o) => sum + Number(o.total_amount), 0)
  const revenue = active.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0)

  return (
    <main className="min-h-screen bg-[#F8F7FB] py-10">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-8">
          <div>
            <h1 className="font-bebas text-[28px] sm:text-[40px] leading-none text-black">Замовлення з Google Ads</h1>
            <p className="text-[14px] text-[#666] mt-1">
              Замовлень: {orders.length} · Оплачено без скасувань: {active.length} · Виторг: ₴{revenue.toFixed(0)}
            </p>
            <p className="text-sm text-[#555] mt-1">
              З них післяплатою оплачено {cod.length} на суму {codRevenue.toLocaleString('uk-UA')} ₴
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <Link href="/admin/margins" className="h-10 px-4 inline-flex items-center rounded-lg bg-[#4348AE] text-white text-sm">Маржа товарів</Link>
            <Link href="/admin/orders" className="h-10 px-4 inline-flex items-center rounded-lg border border-black text-black uppercase text-[14px] hover:bg-black hover:text-white transition-colors">
              Замовлення
            </Link>
            <Link href="/admin" className="h-10 px-4 inline-flex items-center rounded-lg border border-black text-black uppercase text-[14px] hover:bg-black hover:text-white transition-colors">
              Товари
            </Link>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 sm:p-5 mb-6 text-[13px] text-[#555] leading-relaxed">
          Тут зібрано до 500 останніх замовлень із рекламними мітками Google. Дата в списку відповідає оформленню замовлення.
          У Google Ads покупка може відображатися за датою кліку.
          «Ключове слово» — слово з кампанії, на яке спрацювала реклама. Точні пошукові запити видно в Google Ads:
          Кампанії → Аналітика → «Пошукові запити».
        </div>

        <section className="bg-white rounded-2xl p-4 sm:p-5 mb-6 text-sm">
          <h2 className="font-semibold mb-2">Звірка оплат у магазині</h2>
          <p>Є код кліку Google і підтверджена оплата · {summary.count} на {summary.amount.toLocaleString('uk-UA')} ₴</p>
          <p>Післяплата · {summary.cod} на {summary.codAmount.toLocaleString('uk-UA')} ₴</p>
          <p>Картка Platon · {summary.card} на {summary.cardAmount.toLocaleString('uk-UA')} ₴</p>
          <p>З рекламною міткою, оплачено без коду кліку · {summary.noClick}. Скасовано або повернено · {summary.cancelled}.</p>
          {summary.missingTime > 0 && <p className="mt-2 text-amber-900">
            Для {summary.missingTime} оплат із кодом кліку немає точної дати підтвердження.
            Автоматичний імпорт попередніх замовлень вимкнено.
          </p>}
          <p className="mt-2 text-xs text-[#555]">Код кліку в замовленні не гарантує, що Google Ads зарахував покупку.</p>
        </section>
        <section className="bg-white rounded-2xl p-4 sm:p-5 mb-6 text-sm">
          <h2 className="font-semibold mb-2">Серверна передача оплат · весь магазин</h2>
          {report ? report.map(r => (
            <p key={r.channel} className="py-1">
              <strong>{r.channel === 'google' ? 'Google Ads' : 'Meta'}</strong>
              {r.enabled ? ' · увімкнено' : ' · вимкнено'}
              {r.feed ? <> · доступно для імпорту за 30 днів {r.available}</> :
                <> · у черзі {r.queued} · прийнято API {r.accepted}</>}
              <span className={r.review ? 'text-red-700 font-semibold' : ''}>{' · перевірити '}{r.review}</span>
              {r.attention.map(id => (
                <Link key={id} href={'/admin/orders/' + encodeURIComponent(id)}
                  className="ml-2 inline-block text-[#4348AE] underline">{id}</Link>
              ))}
            </p>
          )) : <p>Не вдалося завантажити стан передачі.</p>}
          <p className="mt-2 text-xs text-[#555]">Тут враховано лише серверні події. Зарахування покупок до реклами перевіряй у відповідному кабінеті.</p>
        </section>

        {orders.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center text-[#666]">
            Поки що жодного замовлення з реклами Google.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((o) => {
              const attr = parseAdAttribution(o.ad_attribution)
              const p = attr?.params ?? {}
              const keyword = p.keyword || p.utm_term || ''
              const items = itemsByOrder.get(o.id) ?? []
              return (
                <div key={o.id} className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                    <div>
                      <Link href={`/admin/orders/${o.id}`} className="font-semibold text-[#4348AE] hover:underline">
                        #{o.id}
                      </Link>
                      <div className="text-[13px] text-[#666] mt-0.5">Замовлено: {formatDate(o.created_at)}</div>
                      {o.payment_confirmed_at && <div className="text-sm">Підтвердження оплати · {formatDate(o.payment_confirmed_at)}</div>}
                    </div>
                    <div className="text-right">
                      <div className="font-bebas text-[28px] leading-none">₴{Number(o.total_amount).toFixed(0)}</div>
                      <div className="text-[12px] text-[#666] mt-1">
                        {STATUS[o.status] || o.status} · оплата: {o.payment_status === 'pending' && o.payment_returned_at ? 'очікує підтвердження Platon' : PAY[o.payment_status] || o.payment_status}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-[14px] mb-4">
                    <div><span className="text-[#999]">Ключове слово:</span> <b>{keyword || '—'}</b>{p.matchtype ? ` (${MATCH_TYPES[p.matchtype] || p.matchtype})` : ''}</div>
                    <div><span className="text-[#999]">Кампанія:</span> {p.utm_campaign || p.campaignid || '—'}</div>
                    <div><span className="text-[#999]">Де показано:</span> {p.network ? NETWORKS[p.network] || p.network : '—'}</div>
                    <div><span className="text-[#999]">Пристрій:</span> {p.device ? DEVICES[p.device] || p.device : '—'}</div>
                    <div><span className="text-[#999]">Клік по рекламі:</span> {formatDate(attr?.clicked_at)}</div>
                    <div><span className="text-[#999]">Від кліку до замовлення:</span> {attr ? timeBetween(attr.clicked_at, o.created_at) : '—'}</div>
                    <div className="sm:col-span-2 break-all"><span className="text-[#999]">Сторінка входу:</span> {attr ? landingPath(attr.landing_url) : '—'}</div>
                    <div><span className="text-[#999]">Оплата:</span> {PAY_METHOD[o.payment_method] || o.payment_method}</div>
                    <div><span className="text-[#999]">Місто:</span> {o.shipping_city || '—'}</div>
                  </div>

                  {items.length > 0 && (
                    <div className="border-t border-[#EEE] pt-3 space-y-1.5">
                      {items.map((it) => (
                        <div key={it.id} className="flex justify-between gap-4 text-[14px]">
                          <span>{it.product_name} <span className="text-[#999]">× {it.quantity}</span></span>
                          <span className="whitespace-nowrap">₴{(it.price * it.quantity).toFixed(0)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
