import Image from 'next/image'
import Link from 'next/link'
import Footer from '@/components/layout/Footer'
import { VITA_ID, VITA_NAME, VITA_THRESHOLD } from '@/lib/vitaGift'
import { vitaStock } from '@/lib/vitaGiftStore'
import { listingTitle } from '@/lib/merchantListing'
import { isPurchasable } from '@/lib/stock'
import { catalogProducts } from '../catalog/catalogProducts'
import Buy from './Buy'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Подарунок Medicube Deep Vita C | eonni', robots: { index: false } }
const picks = [
  'medicube-triple-collagen-toner-зволожуюч-3', 'medicube-hyaluronic-multi-peptide-serum--18',
  'medicube-hyaluronic-moisturizing-capsule-30', 'medicube-pdrn-pink-hyaluronic-moisturizi-52',
  'medicube-zero-pore-pad-2-0-двосторонні-т-45', 'medicube-exosome-cica-calming-pad-заспок-9',
  'medicube-pdrn-pink-caffeine-night-wrappi-20', 'unove-water-essence-mist-двофазний-міст--126',
]

export default async function VitaOffer() {
  const [stock, products] = await Promise.all([vitaStock(), catalogProducts()])
  const gift = products.find(p => p.id === VITA_ID)
  const photo = gift?.image_url || gift?.image_path
  const available = stock > 0 && Date.now() < Date.parse('2026-12-31T00:00:00+02:00')
  const cards = products.filter(p => picks.includes(p.id) && isPurchasable(p) && Number(p.sale_price) > 0 &&
    (p.image_url || p.image_path)).sort((a,b) => Number(a.sale_price) - Number(b.sale_price))
  return <>
    <main className="mx-auto max-w-5xl px-4 py-6 text-[#222349] font-gilroy">
      <section className="rounded-3xl bg-gradient-to-br from-[#202959] to-[#4b5399] text-white p-5 sm:p-9">
        {available ? <>
          <div className="flex items-center gap-4">
            {photo && <Image src={photo} alt={VITA_NAME} width={220} height={220} priority
              className="w-[29%] max-w-[160px] aspect-square bg-white rounded-2xl object-contain" />}
            <div><h1 className="font-bebas text-3xl sm:text-5xl leading-tight">30 масок у подарунок</h1>
              <p className="text-base sm:text-xl mt-1">{VITA_NAME}</p></div>
          </div>
          <p className="mt-5 text-lg leading-snug font-semibold">Подарунок додається автоматично, якщо після знижок сума товарів без урахування наборів становить від {VITA_THRESHOLD.toLocaleString('uk-UA')} грн.</p>
          <p className="my-3 text-sm">Одна упаковка на замовлення. До 30 грудня 2026 року включно або поки є подарунки. Перевір наявність подарунка в кошику перед оформленням.</p>
        </> : <><h1 className="font-bebas text-4xl">Подарунок Deep Vita C зараз недоступний</h1>
          <p className="my-3">Переглянь засоби для зимового догляду або весь каталог Eonni.</p></>}
        <div className="flex flex-wrap gap-3 items-center">
          <Link href="/catalog" className="bg-white text-[#343782] rounded-xl py-3 px-4 font-semibold">До каталогу →</Link>
          <Link href="/cart" className="underline underline-offset-4 p-2">До кошика</Link>
        </div>
      </section>
      {cards.length > 0 && <section className="mt-7">
        <h2 className="font-semibold text-2xl">Обери свій догляд</h2>
        <p className="mb-4 mt-1">Кожен засіб можна придбати окремо.</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {cards.map(p => <article key={p.id} className="flex flex-col gap-3 p-3 bg-white rounded-2xl">
            <Link href={'/product/' + encodeURIComponent(p.id)} prefetch={false} className="text-sm font-semibold">
              <Image src={(p.image_url || p.image_path)!} alt="" width={240} height={240} sizes="(max-width:640px) 42vw, 230px" className="w-full aspect-square object-contain mb-2" />
              {listingTitle(p)}
            </Link>
            <b className="mt-auto text-lg">{Number(p.sale_price).toLocaleString('uk-UA')} ₴</b>
            <Buy id={p.id} />
          </article>)}
        </div>
      </section>}
    </main>
    <Footer />
  </>
}
