import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { medicubeLogo } from '@/data/brands'
import { canRecommend } from '@/lib/miniatures'
import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import { productSearchMetadata } from '@/lib/productSearchMetadata'
import { isUnavailable } from '@/lib/stock'
import CatalogContent from '../../catalog/CatalogContent'
import { brandCatalog } from '../collections'
import { BrandSchema, GuideDetails } from '../BrandGuide'
import SeriesNav from './SeriesNav'

export const dynamic = 'force-dynamic'

type Props = { searchParams: { series?: string | string[] } }
export async function generateMetadata({searchParams}:Props):Promise<Metadata> {
  const {selected, path} = await brandCatalog('medicube', searchParams.series)
  const title = selected ? 'Medicube ' + selected.name + ' — ціни та наявність' : 'Medicube в Україні — Booster Pro, сироватки та педи'
  const description = selected ? 'Добірка Medicube ' + selected.name + ' в eonni. Перевір ціни та наявність товарів серії з доставкою по Україні.' : 'Креми та педи Kojic Acid Turmeric, сироватки PDRN Pink, Zero Pore і девайси AGE-R Booster Pro в eonni. Ціни, наявність і доставка по Україні.'
  return {
    title, description,
    alternates: { canonical: path },
    openGraph: { title: title + ' | eonni', description, url: path, images: DEFAULT_OG_IMAGES, type: 'website', locale: 'uk_UA' },
  }
}

// Curate by ID only. Names, availability, images and prices come from the same read as the grid.
const collections = [
  {
    id: 'kojic-acid', name: 'Kojic Acid Turmeric', label: 'Крем, педи, міст і нічна маска',
    ids: [
      'medicube-kojic-acid-turmeric-vita-capsul-84',
      'medicube-kojic-acid-turmeric-pad-пади-з--81',
      'medicube-kojic-acid-turmeric-vita-jelly--86',
      'medicube-kojic-acid-turmeric-night-wrapp-82',
    ],
  },
  {
    id: 'booster-pro', name: 'Booster Pro', label: 'Девайси для обличчя',
    ids: [
      'medicube-age-r-booster-pro-косметологічн-105',
      'medicube-age-r-booster-pro-косметологічн-106',
      'medicube-age-r-booster-pro-x2-pink-мульт-104',
      'medicube-age-r-booster-pro-x2-zo-friends-103',
    ],
  },
  {
    id: 'pdrn-pink', name: 'PDRN Pink', label: 'Сироватки, крем і педи',
    ids: [
      'medicube-pdrn-pink-peptide-serum-сироват-37',
      'medicube-pdrn-pink-collagen-bubble-serum-73',
      'medicube-pdrn-pink-hyaluronic-moisturizi-52',
      'medicube-pdrn-pink-collagen-toning-gel-t-6',
    ],
  },
  {
    id: 'zero-pore', name: 'Zero Pore', label: 'Педи, маска та крем',
    ids: [
      'medicube-zero-pore-pad-2-0-двосторонні-т-45',
      'medicube-zero-pore-pad-2-0-тонер-пади-з--77',
      'medicube-zero-pore-blackhead-mud-mask-гл-31',
      'medicube-zero-pore-cream-2-0-зволожуючий-68',
    ],
  },
]
const breadcrumbs = [
  { name: 'Головна', href: '/' },
  { name: 'Бренди', href: '/brands' },
  { name: 'Medicube', href: '/brands/medicube' },
]
const money = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 2 })

function MedicubeIntro({ products, selected, options }: {
  products: Awaited<ReturnType<typeof brandCatalog>>['products']
  options: Awaited<ReturnType<typeof brandCatalog>>['options']
  selected?: string
}) {
  const byId = new Map(products.filter(canRecommend).map(p => [p.id, p]))
  const groups = collections.map(group => ({
    ...group,
    items: group.ids.flatMap(id => {
      const p = byId.get(id)
      return p ? [p] : []
    }),
  })).filter(group => group.items.length > 0)

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-[72px] xl:px-[100px] pt-5 sm:pt-8 font-gilroy text-black">
      <nav aria-label="Навігація сторінкою" className="flex gap-2 text-sm mb-4">
        {breadcrumbs.slice(0, -1).map(b => (
          <span key={b.href}><Link href={b.href} className="hover:underline">{b.name}</Link>　/</span>
        ))}
        <span aria-current="page">Medicube</span>
      </nav>
      <div className="rounded-[22px] p-5 sm:p-9 bg-gradient-to-br from-white via-[#F6F3FF] to-[#FFE8F0]">
        <h1>
          <span className="sr-only">Medicube</span>
          <Image src={medicubeLogo} width={430} height={155} alt="" priority
            className="w-[166px] sm:w-[232px] max-w-full h-auto" />
          {selected && <span className="mt-3 block text-2xl font-semibold">{options.find(o => o.id === selected)?.name}</span>}
        </h1>
        {!selected && <p className="mt-5 text-base sm:text-lg">Обери Kojic Acid Turmeric для рівнішого тону, Zero Pore для відлущування або PDRN Pink для зволоження. Також у каталозі є пристрої AGE-R Booster Pro.</p>}
        <div className="mt-4"><GuideDetails slug="medicube" /></div>
        <SeriesNav slug="medicube" options={options} selected={selected} />
      </div>
      {!selected && groups.map((group, index) => (
        <section key={group.id} className="my-7 sm:my-10">
          <h2 className="text-[26px] sm:text-[32px] font-semibold">{group.name}</h2>
          <p className="text-[#595668] mb-4">{group.label}</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
            {group.items.map((p, i) => {
              const name = productSearchMetadata(p.name, '').title.replace(/^Medicube /i, '')
              const unavailable = isUnavailable(p)
              return (
                <Link key={p.id} href={'/product/' + encodeURIComponent(p.id)} prefetch={false}
                  className="flex flex-col gap-3 p-3 sm:p-5 rounded-2xl bg-white border border-transparent hover:border-[#4348AE] hover:text-[#4348AE] transition-colors">
                  <Image src={p.image_url || p.image_path || '/products/product-1.png'} alt=""
                    width={160} height={160} sizes="(min-width: 640px) 160px, 120px"
                    priority={index === 0 && i < 2} className="w-full h-[120px] sm:h-[160px] object-contain" />
                  <span className="font-semibold leading-snug break-words">{name}</span>
                  <span className="mt-auto flex items-baseline flex-wrap gap-x-2 font-semibold text-[#4348AE] text-lg">
                    {unavailable ? <span className="text-sm">Скоро в наявності</span> : p.sale_price == null ? 'Детальніше' : (
                      <>
                        <span>{money.format(p.sale_price)} ₴</span>
                        {p.original_price != null && p.original_price > p.sale_price &&
                          <del className="text-sm text-[#666] font-normal">{money.format(p.original_price)} ₴</del>}
                      </>
                    )}
                  </span>
                </Link>
              )
            })}
          </div>
          <Link href={'/brands/medicube?series=' + group.id} prefetch={false} className="mt-3 inline-block py-2 font-semibold text-[#393D95] hover:underline">Уся добірка {group.name} →</Link>
        </section>
      ))}
    </div>
  )
}

export default async function MedicubePage({ searchParams }:Props) {
  const {products, active:selected, options, selected:line} = await brandCatalog('medicube', searchParams.series)
  return (
    <>
      <BrandSchema slug="medicube" name="Medicube" line={line} />
      <CatalogContent
        key={selected?.id ?? 'overview'}
        initialProducts={products}
        brandPage={{
          name: 'Medicube',
          series: selected?.id === 'all-products' ? undefined : selected?.name,
          showAll: Boolean(selected),
          intro: <MedicubeIntro options={options} products={products} selected={selected?.id} />,
        }}
      />
    </>
  )
}
