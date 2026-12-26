import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import Footer from '@/components/layout/Footer'
import { isPurchasable } from '@/lib/stock'
import { listingTitle } from '@/lib/merchantListing'
import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import { catalogProducts } from '../catalog/catalogProducts'

export const dynamic = 'force-dynamic'
const title = 'Зимовий догляд за обличчям і волоссям'
const description = 'Зволожувальні креми, сироватки й маски Medicube та засоби для волосся UNOVE. Обирай зимовий догляд за текстурою, форматом і ціною.'
export const metadata: Metadata = {
  title, description, alternates: { canonical: '/winter-care' },
  openGraph: { title, description, url: '/winter-care', images: DEFAULT_OG_IMAGES, locale: 'uk_UA' },
}

const groups = [
  {
    id: 'face', tab: 'Зволоження', title: 'Для обличчя',
    tip: 'Якщо шукаєш один засіб, почни з крему. Якщо вже маєш улюблений крем, під нього можна додати легку сироватку або тонер.',
    ids: ['medicube-hyaluronic-moisturizing-capsule-30','medicube-triple-collagen-toner-зволожуюч-3',
      'medicube-pdrn-pink-hyaluronic-moisturizi-52','medicube-hyaluronic-multi-peptide-serum--18'],
  },
  {
    id: 'masks', tab: 'Маски', title: 'Для вечора вдома',
    tip: 'На один вечір обери тканинну або гідрогелеву маску в окремій упаковці. Якщо любиш маски й користуєшся ними часто, придивись до великої пачки.',
    ids: ['medicube-red-centella-mask-заспокійлива--90','medicube-pdrn-pink-collagen-gel-mask-pdr-4',
      'medicube-super-cica-daily-quick-mask-екс-27','medicube-pdrn-pink-caffeine-night-wrappi-20'],
  },
  {
    id: 'hair', tab: 'Волосся', title: 'Для волосся',
    tip: 'Для кінчиків спробуй олійну есенцію. Для догляду після миття обери маску, яку треба змити, або незмивний засіб перед укладанням.',
    ids: ['unove-silk-oil-essence-warm-petals-олійн-131','unove-deep-damage-repair-hair-mask-tende-125',
      'unove-water-essence-mist-двофазний-міст--126','6cbf7f3f-508d-436c-868d-bee27d0f9b46'],
  },
]

export default async function WinterCare() {
  const products = await catalogProducts()
  const available = new Map(products.filter(p => isPurchasable(p) && Number(p.sale_price) > 0 &&
    (p.image_url || p.image_path)).map(p => [p.id, p]))
  const sections = groups.map(g => ({
    ...g, items: g.ids.flatMap(id => {
      const item = available.get(id)
      return item ? [item] : []
    }).sort((a,b) => Number(a.sale_price) - Number(b.sale_price)),
  })).filter(g => g.items.length)
  return <>
    <main className="mx-auto max-w-6xl px-4 py-5 sm:py-10 sm:px-8 text-[#1F203D] font-gilroy">
      <nav className="text-sm mb-4"><Link href="/" className="hover:underline">Головна</Link>　/　Зимовий догляд</nav>
      <header className="rounded-[28px] bg-gradient-to-br from-white via-[#F4F1FF] to-[#FFE8F0] px-5 py-6 sm:p-10">
        <h1 className="font-bebas text-[42px] sm:text-[64px] leading-none uppercase">Зимовий догляд</h1>
        <p className="mt-2 max-w-lg">Що сьогодні хочеться додати до догляду? Обери засіб для обличчя, маску на вечір або догляд для волосся.</p>
        <nav aria-label="Добірки" className="mt-5 flex flex-wrap gap-2">
          {sections.map(g => <a key={g.id} href={'#' + g.id} className="rounded-full bg-white border border-indigo-100 px-3 py-3 text-sm text-[#4348AE] font-semibold hover:border-indigo-600">{g.tab}</a>)}
        </nav>
      </header>
      {sections.map((group,index) => (
        <section key={group.id} id={group.id} className="mt-8 sm:mt-12 scroll-mt-32">
          <h2 className="text-2xl font-semibold">{group.title}</h2>
          <p className="mt-2 mb-4 max-w-2xl leading-snug text-[#494B63]">{group.tip}</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {group.items.map((p,i) => (
              <Link key={p.id} href={'/product/' + encodeURIComponent(p.id)} prefetch={false}
                className="group flex flex-col p-3 sm:p-5 gap-3 rounded-2xl bg-white border border-transparent hover:border-[#4348AE]">
                <Image src={(p.image_url || p.image_path)!} alt="" width={270} height={270}
                  sizes="(max-width: 640px) 42vw, 260px" priority={!index && i < 2} className="w-full aspect-square object-contain"/>
                <span className="text-sm sm:text-base font-semibold leading-snug group-hover:text-[#4348AE]">{listingTitle(p)}</span>
                <span className="mt-auto flex items-center justify-between text-[#4348AE] text-lg font-semibold">
                  {Number(p.sale_price).toLocaleString('uk-UA')} ₴<span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {!sections.length && <p className="my-8">Добірка зараз недоступна. <Link href="/catalog" className="underline">Перейти в каталог</Link></p>}
      <div className="my-10 rounded-3xl p-6 bg-white flex flex-wrap gap-4 items-center justify-between">
        <div><h2 className="text-xl font-semibold">Не знаєш, з чого почати?</h2><p>Підбери догляд для обличчя за допомогою Skin Test.</p></div>
        <Link href="/skin-test" className="bg-[#4348AE] text-white rounded-full px-6 py-3 font-semibold">Пройти тест →</Link>
      </div>
    </main>
    <Footer />
  </>
}
