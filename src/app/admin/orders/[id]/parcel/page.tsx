import Link from 'next/link'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { del } from '@vercel/blob'
import { isAuthed } from '@/lib/adminAuth'
import {
  addParcelPhoto,
  getBoxPrices,
  getOrderById,
  getParcelPhotos,
  removeParcelPhoto,
  setBoxPrices,
  updateParcelInfo,
  type ParcelBox,
} from '@/lib/userStore'
import ParcelPhotoUploader from '@/components/admin/ParcelPhotoUploader'

export const dynamic = 'force-dynamic'

const BLOB_HOST = '.public.blob.vercel-storage.com/'

async function addPhotoAction(orderId: string, url: string) {
  'use server'
  if (!isAuthed()) throw new Error('Доступ лише для адміністратора')
  // Only our own Blob storage, only the parcels folder.
  if (!url.startsWith('https://') || !url.includes(BLOB_HOST) || !url.includes('/parcels/')) {
    throw new Error('Невірне посилання на фото')
  }
  const order = await getOrderById(orderId)
  if (!order) throw new Error('Замовлення не знайдено')
  await addParcelPhoto(orderId, url)
  revalidatePath(`/admin/orders/${orderId}/parcel`)
}

async function deletePhotoAction(formData: FormData) {
  'use server'
  if (!isAuthed()) return
  const orderId = String(formData.get('orderId') || '')
  const photoId = String(formData.get('photoId') || '')
  if (orderId && photoId) {
    const url = await removeParcelPhoto(photoId, orderId)
    if (url) {
      try {
        await del(url)
      } catch {
        /* файл уже прибрано — запис однаково видалено */
      }
    }
  }
  redirect(`/admin/orders/${encodeURIComponent(orderId)}/parcel`)
}

async function saveParcelAction(formData: FormData) {
  'use server'
  if (!isAuthed()) return
  const orderId = String(formData.get('orderId') || '')
  const rawBox = String(formData.get('box') || '')
  const box: ParcelBox | null = rawBox === 'small' || rawBox === 'large' ? rawBox : null
  const note = String(formData.get('note') || '').trim().slice(0, 2000) || null
  if (orderId) await updateParcelInfo(orderId, box, note)
  redirect(`/admin/orders/${encodeURIComponent(orderId)}/parcel?saved=1`)
}

async function saveBoxPricesAction(formData: FormData) {
  'use server'
  if (!isAuthed()) return
  const orderId = String(formData.get('orderId') || '')
  const parse = (k: string) => {
    const raw = String(formData.get(k) || '').replace(',', '.').trim()
    if (!raw) return null
    const n = Number(raw)
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
  }
  await setBoxPrices({ small: parse('small'), large: parse('large') })
  redirect(`/admin/orders/${encodeURIComponent(orderId)}/parcel?prices=1`)
}

export default async function ParcelPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { saved?: string; prices?: string }
}) {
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

  const [photos, prices] = await Promise.all([getParcelPhotos(order.id), getBoxPrices()])
  const orderHref = `/admin/orders/${encodeURIComponent(order.id)}`
  const boundAdd = addPhotoAction.bind(null, order.id)

  return (
    <main className="min-h-screen bg-[#F8F7FB] py-8">
      <div className="max-w-[820px] mx-auto px-4 sm:px-6">
        <Link href={orderHref} className="text-[14px] text-[#4348AE] hover:underline">
          ← До замовлення
        </Link>

        <h1 className="font-bebas text-[38px] leading-none text-black mt-3">Фото посилки</h1>
        <p className="font-mono text-[14px] text-[#666] mt-1">{order.id}</p>
        <p className="text-[14px] text-[#444] mt-1">
          {`${order.first_name} ${order.last_name}`.trim()}
        </p>

        {/* Photos */}
        <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-5">
          <h2 className="text-[15px] font-semibold mb-3">Фото ({photos.length})</h2>
          <ParcelPhotoUploader orderId={order.id} onUploaded={boundAdd} />

          {photos.length > 0 && (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {photos.map((ph) => (
                <div key={ph.id} className="relative rounded-xl overflow-hidden border border-[#EEE] bg-[#F8F7FB]">
                  <a href={ph.url} target="_blank" rel="noreferrer" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={ph.url} alt="Фото посилки" className="w-full aspect-square object-cover" loading="lazy" />
                  </a>
                  <form action={deletePhotoAction} className="absolute top-2 right-2">
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="photoId" value={ph.id} />
                    <button
                      className="h-8 px-3 rounded-lg bg-white/90 border border-[#DC2626] text-[#DC2626] text-[12px] font-medium hover:bg-[#DC2626] hover:text-white transition-colors"
                      title="Видалити фото"
                    >
                      Видалити
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Box + gifts */}
        <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4">
          <h2 className="text-[15px] font-semibold mb-3">Коробка і подарунки</h2>
          <form action={saveParcelAction}>
            <input type="hidden" name="orderId" value={order.id} />
            <div className="flex flex-wrap gap-3">
              {[
                { v: '', label: 'Не вказано' },
                { v: 'small', label: 'Маленька коробка' },
                { v: 'large', label: 'Велика коробка' },
              ].map((o) => (
                <label
                  key={o.v || 'none'}
                  className="flex items-center gap-2 px-4 h-11 border border-[#DDD] rounded-lg cursor-pointer has-[:checked]:border-[#4348AE] has-[:checked]:bg-[#F5F3FF]"
                >
                  <input
                    type="radio"
                    name="box"
                    value={o.v}
                    defaultChecked={(order.parcel_box || '') === o.v}
                    className="accent-[#4348AE]"
                  />
                  <span className="text-[14px]">{o.label}</span>
                </label>
              ))}
            </div>

            <label className="block text-[13px] text-[#666] mt-4 mb-1.5">
              Що поклала в подарунок (необовʼязково)
            </label>
            <textarea
              name="note"
              defaultValue={order.parcel_note || ''}
              rows={3}
              placeholder="Напр.: 2 маски Medicube, пробник крему"
              className="w-full px-3 py-2 border border-[#DDD] rounded-lg text-[14px] outline-none focus:border-[#4348AE] resize-y"
            />

            <div className="flex items-center gap-3 mt-3">
              <button className="h-10 px-5 bg-[#4348AE] text-white rounded-lg text-[14px] font-medium hover:bg-[#373B8A]">
                Зберегти
              </button>
              {searchParams.saved && <span className="text-[13px] text-[#047857]">Збережено ✓</span>}
            </div>
          </form>
        </section>

        {/* Box prices (shared by all orders) */}
        <section className="bg-white rounded-2xl border border-[#E5E5E5] p-5 mt-4 mb-10">
          <h2 className="text-[15px] font-semibold">Ціна коробок</h2>
          <p className="text-[13px] text-[#999] mt-0.5 mb-3">
            Одна на всі замовлення. Віднімається від плюсу замовлення, коли в ньому вказана коробка.
          </p>
          <form action={saveBoxPricesAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="orderId" value={order.id} />
            <label className="block">
              <span className="block text-[12px] text-[#666] mb-1">Маленька, ₴</span>
              <input
                name="small"
                inputMode="decimal"
                defaultValue={prices.small ?? ''}
                className="w-[120px] h-10 px-3 border border-[#DDD] rounded-lg text-[14px]"
              />
            </label>
            <label className="block">
              <span className="block text-[12px] text-[#666] mb-1">Велика, ₴</span>
              <input
                name="large"
                inputMode="decimal"
                defaultValue={prices.large ?? ''}
                className="w-[120px] h-10 px-3 border border-[#DDD] rounded-lg text-[14px]"
              />
            </label>
            <button className="h-10 px-5 border border-black text-black rounded-lg text-[14px] font-medium hover:bg-black hover:text-white transition-colors">
              Зберегти ціни
            </button>
            {searchParams.prices && <span className="text-[13px] text-[#047857]">Збережено ✓</span>}
          </form>
        </section>
      </div>
    </main>
  )
}
