import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import { brands, brandHref } from '@/data/brands'
import type { Metadata } from 'next'
import CatalogContent from './CatalogContent'
import { catalogProducts } from './catalogProducts'

// Render the URL's actual filters and first page in the initial HTML.
// Prices and stock are read once per request, just like the product page.
export const dynamic = 'force-dynamic'

const metadata: Metadata = {
  title: 'Каталог корейської косметики',
  description:
    'Каталог оригінальної корейської косметики eonni: догляд за обличчям, тілом, волоссям, БАДи та косметичні девайси. Medicube, Mediheal, Torriden, UNOVE, VT Cosmetics, LACTOFIT та інші бренди K-beauty.',
  alternates: { canonical: '/catalog' },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Каталог корейської косметики | eonni',
    description:
      'Оригінальна корейська косметика з доставкою по Україні. Догляд за обличчям, тілом, волоссям, БАДи K-beauty.',
    type: 'website',
    locale: 'uk_UA',
  },
}

export function generateMetadata({ searchParams }: {
  searchParams: Record<string, string | string[] | undefined>
}): Metadata {
  const brand = brands.find(b => b.name === searchParams.brand)
  if (brand && Object.keys(searchParams).length === 1) {
    return { ...metadata, alternates: { canonical: brandHref(brand.name) } }
  }
  return metadata
}

export default async function CatalogPage() {
  const products = await catalogProducts()

  const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://eonni.com.ua').trim().replace(/\/$/, '')
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Головна', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Каталог', item: `${SITE_URL}/catalog` },
    ],
  }

  return (
    <>
      <link rel="preload" href="/promo-gradient.webp" as="image" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <CatalogContent initialProducts={products} />
    </>
  )
}
