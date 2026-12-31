import { saleId } from '@/lib/checkbox'
import { receiptState, processSale, processRefund } from '@/lib/checkboxQueue'
import ReceiptMail from './ReceiptMail'
import Shipment from './Shipment'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAuthed } from '@/lib/adminAuth'
import {
  getOrderById,
  getOrderItemsDetailed,
  getParcelPhotos,
  getBoxPrices,
  getUserById,
  getUserOrders,
  getOrdersByPhone,
  getOrdersByEmail,
  updateOrderStatus,
  updatePaymentStatus,
  type Order,
} from '@/lib/userStore'
import { deleteOrder, releaseOrderStock } from '@/lib/reservation'
import DeleteOrderButton from '@/components/admin/DeleteOrderButton'
import { computeOrderMoney } from '@/lib/orderProfit'
import { orderSource } from '@/lib/visitSource'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

const STATUS_LABELS: Record<Order['status'], string> = {
  pending: 'Новий',
  confirmed: 'Підтверджено',
  processing: 'Опрацьовується',
  shipped: 'Відправлено',
  delivered: 'Доставлено',
  cancelled: 'Скасовано',
}
const STATUS_ORDER: Order['status'][] = [
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled',
]
const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash_on_delivery: 'Накладений платіж',
  platon: 'Карткою онлайн',
  card: 'Переказ на картку',
  bank_transfer: 'Оплата на розрахунковий рахунок ФОП',
}
const PAYMENT_STATUS_LABELS: Record<string, string> = {
  pending: 'Очікує оплати',
  paid: 'Оплачено',
  failed: 'Помилка',
  refunded: 'Повернено',
}
const SHIPPING_LABELS: Record<string, string> = {
  nova_poshta: 'Нова Пошта',
  ukrposhta: 'Укрпошта',
}

const money = (n: number) => `₴${(Number(n) || 0).toLocaleString('uk-UA', { maximumFractionDigits: 2 })}`
const signed = (n: number) => {
  const r = Math.round(n)
  return r > 0 ? `+₴${r}` : r < 0 ? `−₴${Math.abs(r)}` : '₴0'
}
const BOX_LABELS: Record<string, string> = { small: 'Маленька', large: 'Велика' }
const normPhone = (p: string | null | undefined) => (p || '').replace(/\D/g, '')

function formatDate(iso: string) {
  return new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'Europe/Kyiv',
    day: '2-digit', month: 'long', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(new Date(iso))
}
function shortDate(iso: string) {
  return new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', year: '2-digit',
  }).format(new Date(iso))
}

async function setStatusAction(formData: FormData) {
  'use server'
  if (!isAuthed()) return
  const id = String(formData.get('id') || '')
  const status = String(formData.get('status') || '') as Order['status']
  if (id && STATUS_ORDER.includes(status)) {
    // 10.12.2026: скасування в адмінці повертає товар на склад і звільняє промокод
    // (раніше змінювався лише статус — товар назавжди лишався «Скоро в наявності»).
    if (status === 'cancelled') {
      const order = await getOrderById(id)
      const current = order?.payment_status ?? 'pending'
      const outcome = await releaseOrderStock(id, {
        status: 'cancelled',
        paymentStatus: current === 'pending' ? 'failed' : current,
        reason: 'Скасовано в адмінці',
        allowPaid: true,
      })
      if (outcome !== 'released') await updateOrderStatus(id, status)
    } else {
      await updateOrderStatus(id, status)
    }
  }
  if (id && status==='cancelled') await processRefund(id).catch(()=>console.error('Checkbox: refund pending',id))
  redirect(`/admin/orders/${id}`)
}

async function setPaymentAction(formData: FormData) {
  'use server'
  if (!isAuthed()) return
  const id = String(formData.get('id') || '')
  const payment = String(formData.get('payment') || '') as Order['payment_status']
  if (id && ['pending', 'paid', 'failed', 'refunded'].includes(payment)) {
    await updatePaymentStatus(id, payment)
    if (payment==='paid') await processSale(id).catch(()=>console.error('Checkbox: pending',id))
    if (payment==='refunded') await processRefund(id).catch(()=>console.error('Checkbox: refund pending',id))
  }
  redirect(`/admin/orders/${id}`)
}

async function deleteOrderAction(formData: FormData) {
  'use server'
  if (!isAuthed()) return
  const id = String(formData.get('id') || '')
  // confirm === 'DELETE' ставить лише крок підтвердження в адмінці — захист від
  // випадкового сабміту.
  const confirm = String(formData.get('confirm') || '')
  if (id && confirm === 'DELETE') {
    await deleteOrder(id)
  }
  redirect('/admin/orders')
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-1.5">
      <span className="text-[13px] text-[#999] w-[130px] shrink-0">{label}</span>
      <span className="text-[14px] text-black break-words">{children}</span>
    </div>
  )
}

export default async function AdminOrderDetailPage({ params, searchParams }: { params: { id: string }; searchParams: { np?: string; mail?: string } }) {
  if (!isAuthed()) {
    return (
      <main className="min-h-screen bg-[#F8F7FB] flex items-center justify-center p-6">
        <Link href="/admin" className="px-6 py-3 bg-[#4348AE] text-white rounded-lg font-semibold">
          Увійти в адмін
        </Link>
      </main>
    )
  }

  const order = await getOrderById(params.id)
  if (!order) {
    return (
      <main className="min-h-screen bg-[#F8F7FB] flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-[#666]">Замовлення не знайдено.</p>
        <Link href="/admin/orders" className="text-[#4348AE] underline">← До списку</Link>
      </main>
    )
  }

  const [items, parcelPhotos, boxPrices] = await Promise.all([
    getOrderItemsDetailed(order.id),
    getParcelPhotos(order.id),
    getBoxPrices(),
  ])
  const receipt = await receiptState(order.id)
  const m = computeOrderMoney(order, items, boxPrices)
  const anyFromCard = m.lines.some((l) => l.fromCurrentCard)

  // The account owner (if the order is tied to a registered user).
  const owner = order.user_id ? await getUserById(order.user_id) : null

  // Full order history for this customer — merged from account, phone and email,
  // so we can say "this is their Nth order".
  const [byUser, byPhone, byEmail] = await Promise.all([
    order.user_id ? getUserOrders(order.user_id) : Promise.resolve([] as Order[]),
    order.phone ? getOrdersByPhone(order.phone) : Promise.resolve([] as Order[]),
    order.email ? getOrdersByEmail(order.email) : Promise.resolve([] as Order[]),
  ])
  const historyMap = new Map<string, Order>()
  for (const o of [...byUser, ...byPhone, ...byEmail]) historyMap.set(o.id, o)
  const history = Array.from(historyMap.values()).sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  )
  const nth = history.findIndex((o) => o.id === order.id) + 1
  const total = history.length
  const registered = !!owner

  const ownerName = owner ? `${owner.first_name || ''} ${owner.last_name || ''}`.trim() : ''
  const orderName = `${order.first_name} ${order.last_name}`.trim()
  const ownerDiffers =
    !!owner &&
    (ownerName !== orderName ||
      (owner.phone && normPhone(owner.phone) !== normPhone(order.phone)) ||
      (owner.email || '').toLowerCase() !== (order.email || '').toLowerCase())

  return (
    <main className="min-h-screen bg-[#F8F7FB] py-8">
      <div className="max-w-[820px] mx-auto px-4 sm:px-6">
        <Link href="/admin/orders" className="text-[14px] text-[#4348AE] hover:underline">
          ← До списку замовлень
        </Link>

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 mt-3 mb-5">
          <div>
            <h1 className="font-bebas text-[38px] leading-none text-black">Замовлення</h1>
            <p className="font-mono text-[14px] text-[#666] mt-1">{order.id}</p>
            <p className="text-[13px] text-[#999] mt-1">{formatDate(order.created_at)}</p>
            {order.delivered_at && <p className="text-sm">Доставлено · {formatDate(order.delivered_at)}</p>}
            {order.cancelled_at && <p className="text-sm">Скасування · {formatDate(order.cancelled_at)}</p>}
            {order.refunded_at && <p className="text-sm">Повернення коштів · {formatDate(order.refunded_at)}</p>}
            {order.payment_confirmed_at && <p className="text-sm">Підтвердження оплати · {formatDate(order.payment_confirmed_at)}</p>}
          </div>
          <div className="text-right">
            <p className="font-bebas text-[34px] leading-none text-black">{money(order.total_amount)}</p>
            <span
              className={`inline-block mt-2 text-[12px] font-medium px-2 py-[2px] rounded-full ${
                registered ? 'bg-[#FDE68A] text-[#92400E]' : 'bg-[#FBCFE8] text-[#9D174D]'
              }`}
            >
              {registered ? 'Зареєстрований' : 'Не зареєстрований'}
            </span>
          </div>
        </div>

        {/* Customer order count */}
        <div className="bg-[#EFECFB] rounded-xl px-4 py-3 mb-5 text-[14px] text-[#4B3FA6]">
          {total > 1
            ? `Це ${nth}-е замовлення цього клієнта (усього ${total})`
            : 'Перше замовлення цього клієнта'}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {/* Client */}
          <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5">
            <h2 className="text-[15px] font-semibold mb-2">Отримувач</h2>
            <Row label="Ім'я">{orderName || '—'}</Row>
            <Row label="Телефон">
              <a href={`tel:${order.phone}`} className="text-[#4348AE] hover:underline">{order.phone}</a>
            </Row>
            <Row label="Email">
              <a href={`mailto:${order.email}`} className="text-[#4348AE] hover:underline">{order.email}</a>
            </Row>
          </section>

          {/* Delivery */}
          <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5">
            <h2 className="text-[15px] font-semibold mb-2">Доставка</h2>
            <Row label="Checkbox">{receipt.startsWith('Чек №') ?
            <a href={`https://api.checkbox.ua/api/v1/receipts/${saleId(order.id)}/pdf`} target="_blank" rel="noreferrer" className="text-[#4348AE] underline">{receipt} · PDF</a> : receipt}</Row>
            <ReceiptMail id={order.id} email={order.email} invalid={searchParams.mail==='invalid'} />
            <Row label="Спосіб">{SHIPPING_LABELS[order.shipping_method] || order.shipping_method}</Row>
            {order.shipping_city && <Row label="Місто">{order.shipping_city}</Row>}
            {order.shipping_warehouse && <Row label="Відділення">{order.shipping_warehouse}</Row>}
            {order.shipping_address && <Row label="Адреса">{order.shipping_address}</Row>}
            <Shipment o={order} subtotal={items.reduce((n,i)=>n+i.price*i.quantity,0)} error={searchParams.np} />
          </section>
        </div>

        {/* Account owner, when it differs from the order's own data */}
        {ownerDiffers && owner && (
          <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4">
            <h2 className="text-[15px] font-semibold mb-2">Власник акаунта</h2>
            <Row label="Ім'я">{ownerName || '—'}</Row>
            {owner.phone && <Row label="Телефон">{owner.phone}</Row>}
            <Row label="Email">{owner.email}</Row>
          </section>
        )}

        {/* Payment */}
        <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4">
          <h2 className="text-[15px] font-semibold mb-2">Оплата</h2>
          <Row label="Спосіб">{PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method}</Row>
          <Row label="Статус">
            {order.payment_status === 'pending' && order.payment_returned_at ? (
              <span className="font-semibold text-[#047857]">
                Очікуємо підтвердження — перевірте надходження в кабінеті Platon
              </span>
            ) : (
              PAYMENT_STATUS_LABELS[order.payment_status] || order.payment_status
            )}
          </Row>
          {order.payment_status === 'pending' && order.payment_returned_at && (
            <p className="text-[12px] text-[#666] mt-1">
              Покупець після оплати побачив «Дякуємо за замовлення», але Platon ще не надіслав
              підтвердження. Якщо гроші надійшли — поставте статус оплати «Оплачено».
            </p>
          )}
        </section>

        {/* Where the customer came from */}
        {(() => {
          const src = orderSource(order)
          return (
            <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4">
              <h2 className="text-[15px] font-semibold mb-2">Звідки прийшов покупець</h2>
              <Row label="Джерело">
                <span className="font-semibold">{src.label}</span>
                {src.detail ? <span className="text-[#666]"> — {src.detail}</span> : null}
              </Row>
              {src.landing && <Row label="Перша сторінка">{src.landing}</Row>}
            </section>
          )
        })()}

        {/* Items — with photo, prices, cost and the real plus per line */}
        <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4">
          <h2 className="text-[15px] font-semibold mb-3">Товари ({items.length})</h2>
          <div className="divide-y divide-[#F0F0F0]">
            {m.lines.map((l) => {
              const it = l.item
              const img = it.product_image || it.product_image_now
              const qty = Number(it.quantity) || 0
              return (
                <div key={it.id} className="flex gap-3 py-3">
                  <div className="w-[64px] h-[64px] shrink-0 rounded-lg bg-[#F8F7FB] border border-[#EEE] overflow-hidden">
                    {img && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[14px] text-black leading-snug">{it.product_name}</p>
                      <p className="text-[14px] font-medium whitespace-nowrap">{qty} шт</p>
                    </div>
                    <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-1.5 text-[13px]">
                      <div>
                        <p className="text-[#999] text-[11px]">Повна ціна</p>
                        <p className={l.isGift ? 'text-[#999]' : 'text-[#444]'}>{money(l.fullPrice)}</p>
                      </div>
                      <div>
                        <p className="text-[#999] text-[11px]">{l.isGift ? 'Ціна' : qty > 1 ? 'Середня ціна за шт.' : 'До сплати'}</p>
                        <p className="text-black font-medium">{l.isGift ? 'подарунок' : money(l.paidPrice)}</p>
                      </div>
                      <div>
                        <p className="text-[#999] text-[11px]">Собівартість</p>
                        <p className="text-[#444]">{l.cost === null ? '—' : money(l.cost)}</p>
                      </div>
                      <div>
                        <p className="text-[#999] text-[11px]">Плюс{qty > 1 ? ` (за ${qty} шт)` : ''}</p>
                        <p
                          className={`font-semibold ${
                            l.profit === null ? 'text-[#999]' : l.profit >= 0 ? 'text-[#047857]' : 'text-[#DC2626]'
                          }`}
                        >
                          {l.profit === null ? 'невідомо' : signed(l.profit)}
                        </p>
                      </div>
                    </div>
                    {!l.isGift && Math.abs(l.paidPrice - l.shelfPrice) >= 0.005 && (
                      <p className="mt-1 text-[11px] text-[#999]">
                        За {qty} шт. · {money(l.shelfPrice * qty)} − {money((l.shelfPrice - l.paidPrice) * qty)} = {money(l.paidPrice * qty)}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {m.estimatedAllocation && (
            <p className="mt-3 text-sm text-amber-800">Знижку за позиціями не збережено. Ціни після знижки та прибуток за кожною позицією орієнтовні. Підсумок замовлення враховує фактичну суму.</p>
          )}
          {/* Money summary */}
          <div className="border-t border-[#EEE] mt-2 pt-3 space-y-1.5 text-[14px]">
            {m.orderDiscount > 0 && (
              <>
                <div className="flex justify-between text-[#666]">
                  <span>Сума товарів за цінами сайту</span>
                  <span>{money(m.itemsSubtotal)}</span>
                </div>
                <div className="flex justify-between text-[#666]">
                  <span>Знижка на замовлення</span>
                  <span>−{money(m.orderDiscount)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between items-center">
              <span className="text-[#666]">Разом заплатили</span>
              <span className="font-bebas text-[24px]">{money(m.paidTotal)}</span>
            </div>
            <div className="flex justify-between text-[#666]">
              <span>Собівартість товарів{m.lines.some((l) => l.isGift) ? ' (разом з подарунками)' : ''}</span>
              <span>−{money(m.goodsCost)}</span>
            </div>
            <div className="flex justify-between text-[#666]">
              <span>
                Коробка
                {order.parcel_box ? ` (${BOX_LABELS[order.parcel_box] || order.parcel_box})` : ''}
              </span>
              <span>
                {!order.parcel_box
                  ? 'не вказано'
                  : m.boxCost === null
                    ? 'ціну не вказано'
                    : `−${money(m.boxCost)}`}
              </span>
            </div>
            <div className="flex justify-between items-center border-t border-[#EEE] pt-2">
              <span className="font-semibold">Чистий плюс із замовлення</span>
              <span className={`font-bebas text-[26px] ${m.profit >= 0 ? 'text-[#047857]' : 'text-[#DC2626]'}`}>
                {signed(m.profit)}
              </span>
            </div>
            <p className="text-[11px] text-[#999]">
              Без комісій Platon і Нової пошти та без витрат на рекламу.
              {m.missingCost && ' У деяких товарів не вказана собівартість — їх не враховано.'}
              {anyFromCard && ' Для старих позицій собівартість і повна ціна взяті з поточної картки товару.'}
            </p>
          </div>
        </section>

        {/* Parcel: box + photos */}
        <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold">Посилка</h2>
              <p className="text-[13px] text-[#666] mt-0.5">
                Коробка: {order.parcel_box ? BOX_LABELS[order.parcel_box] || order.parcel_box : 'не вказано'}
                {' · '}Фото: {parcelPhotos.length}
              </p>
            </div>
            <Link
              href={`/admin/orders/${encodeURIComponent(order.id)}/parcel`}
              className="h-10 px-4 inline-flex items-center bg-[#4348AE] text-white rounded-lg text-[14px] font-medium hover:bg-[#373B8A] transition-colors"
            >
              Прикріпити фото посилки
            </Link>
          </div>
          {order.parcel_note && (
            <p className="mt-2 text-[13px] text-[#444] whitespace-pre-wrap">
              <span className="text-[#999]">Подарунки в посилці: </span>
              {order.parcel_note}
            </p>
          )}
          {parcelPhotos.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {parcelPhotos.map((ph) => (
                <a key={ph.id} href={ph.url} target="_blank" rel="noreferrer" className="block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ph.url}
                    alt="Фото посилки"
                    className="w-[88px] h-[88px] object-cover rounded-lg border border-[#EEE]"
                    loading="lazy"
                  />
                </a>
              ))}
            </div>
          )}
        </section>

        {order.notes && (
          <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4">
            <h2 className="text-[15px] font-semibold mb-2">Примітки</h2>
            <p className="text-[14px] text-[#444] whitespace-pre-wrap">{order.notes}</p>
          </section>
        )}

        {/* Admin actions */}
        <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4">
          <h2 className="text-[15px] font-semibold mb-3">Керування</h2>
          <p className="text-sm mb-3">«Оплачено» запускає видачу чека без ТТН. Скасування оплаченого замовлення або «Повернено» запускає чек повного повернення. Кошти поверніть окремо через платіжний сервіс.</p>
          <div className="flex flex-wrap gap-4">
            <form action={setStatusAction} className="flex items-center gap-2">
              <input type="hidden" name="id" value={order.id} />
              <select
                name="status"
                defaultValue={order.status}
                className="h-10 px-3 border border-[#DDD] rounded-lg text-[14px] bg-white"
              >
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
              <button className="h-10 px-4 bg-[#4348AE] text-white rounded-lg text-[14px] font-medium">
                Зберегти статус
              </button>
            </form>

            <form action={setPaymentAction} className="flex items-center gap-2">
              <input type="hidden" name="id" value={order.id} />
              <select
                name="payment"
                defaultValue={order.payment_status}
                className="h-10 px-3 border border-[#DDD] rounded-lg text-[14px] bg-white"
              >
                <option value="pending">Очікує оплати</option>
                <option value="paid">Оплачено</option>
                <option value="failed">Помилка</option>
                <option value="refunded">Повернено</option>
              </select>
              <button className="h-10 px-4 border border-black text-black rounded-lg text-[14px] font-medium hover:bg-black hover:text-white transition-colors">
                Зберегти оплату
              </button>
            </form>
          </div>
        </section>

        {/* Customer history */}
        {history.length > 1 && (
          <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4 mb-8">
            <h2 className="text-[15px] font-semibold mb-3">Усі замовлення клієнта ({total})</h2>
            <div className="space-y-1.5">
              {history.slice().reverse().map((o) => (
                <a
                  key={o.id}
                  href={`/admin/orders/${o.id}`}
                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg transition-colors ${
                    o.id === order.id ? 'bg-[#EFECFB]' : 'hover:bg-[#F8F7FB]'
                  }`}
                >
                  <span className="font-mono text-[13px] text-[#444] truncate">{o.id}</span>
                  <span className="text-[13px] text-[#999] whitespace-nowrap">{shortDate(o.created_at)}</span>
                  <span className="text-[13px] text-[#666] whitespace-nowrap">
                    {STATUS_LABELS[o.status] || o.status}
                  </span>
                  <span className="text-[14px] font-medium whitespace-nowrap">{money(o.total_amount)}</span>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* Небезпечна зона — видалення */}
        <section className="bg-white rounded-2xl border border-[#F3C0C0] p-5 mt-4 mb-10">
          <h2 className="text-[15px] font-semibold mb-1 text-[#9B2C2C]">Небезпечна зона</h2>
          <p className="text-[13px] text-[#999] mb-3">
            Повністю видалити це замовлення. Потрібне окреме підтвердження.
          </p>
          <DeleteOrderButton orderId={order.id} action={deleteOrderAction} />
        </section>
      </div>
    </main>
  )
}
