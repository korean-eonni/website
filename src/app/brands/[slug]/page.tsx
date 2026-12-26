import type { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { brands } from '@/data/brands'
import { guides } from '@/data/brandGuides'
import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import SeriesNav from '../medicube/SeriesNav'
import CatalogContent from '../../catalog/CatalogContent'
import { brandCatalog } from '../collections'
import { BrandSchema, GuideDetails } from '../BrandGuide'

export const dynamic = 'force-dynamic'
type Props = { params: { slug: string }; searchParams: {series?:string|string[]} }
function entry(slug: string) {
  const brand = brands.find(b => b.slug === slug)
  if (!brand || !guides[slug]) notFound()
  return { brand, guide: guides[slug] }
}

export async function generateMetadata({params, searchParams}: Props): Promise<Metadata> {
  const {brand, guide} = entry(params.slug)
  const {selected, path:url} = await brandCatalog(brand.slug, searchParams.series)
  const title = selected ? brand.name + ' ' + selected.name + ' — ціни та наявність' : brand.name + ' в Україні — ' + guide.topic
  const description = selected ? 'Добірка ' + brand.name + ' ' + selected.name + ' в eonni. Ціни, наявність і доставка по Україні.' : guide.lead
  return { title, description, alternates: {canonical: url}, openGraph: {
    title: title + ' | eonni', description, url, type: 'website', locale: 'uk_UA', images: DEFAULT_OG_IMAGES,
  } }
}

export default async function BrandPage({params, searchParams}: Props) {
  const {brand, guide} = entry(params.slug)
  const { products, options, selected, active } = await brandCatalog(brand.slug, searchParams.series)
  const intro = (
    <div className="mx-auto max-w-[1440px] px-4 pt-5 font-gilroy text-black sm:px-8 sm:pt-8 lg:px-[72px] xl:px-[100px]">
      <nav aria-label="Навігація сторінкою" className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/" className="hover:underline">Головна</Link> / <Link href="/brands" className="hover:underline">Бренди</Link> / <span aria-current="page">{brand.name}</span>
      </nav>
      <div className="rounded-[24px] p-4 sm:p-8" style={{background: 'linear-gradient(120deg, #fff, ' + brand.tone + ' 58%, #eeedff)'}}>
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
          <div className="flex h-[66px] w-[158px] shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white sm:h-[150px] sm:w-[222px]">
            <Image src={brand.logo} width={172} height={88} alt="" priority className="h-auto max-h-[46px] w-auto max-w-[132px] object-contain sm:max-h-[84px] sm:max-w-[178px]" style={{transform:'scale(' + (brand.scale || 1) + ')'}} />
          </div>
          <div className="max-w-[790px]">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{brand.name}{selected && ' · ' + selected.name}</h1>
            {!selected && <p className="mt-2 text-base leading-relaxed text-[#39394D] sm:text-lg">{guide.lead}</p>}
            {products.length > 0 && !active && <a href="#all-products" className="mt-3 inline-block font-semibold text-[#393D95] underline underline-offset-4">
              Перейти до товарів ↓
            </a>}
          </div>
        </div>
        <GuideDetails slug={brand.slug} />
        <SeriesNav slug={brand.slug} options={options} selected={active?.id} />
      </div>
    </div>
  )
  return <>
    <BrandSchema slug={brand.slug} name={brand.name} line={selected}/>
    <CatalogContent key={brand.slug + (active?.id || '')} initialProducts={products} brandPage={{ name: brand.name, showAll:true, series:selected?.name, intro }} />
  </>
}
