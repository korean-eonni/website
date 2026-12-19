import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import type { Metadata } from 'next'
import CatalogContent from './CatalogContent'
import { listProducts, CARD_COLUMNS } from '@/lib/productStore'

// Render the URL's actual filters and first page in the initial HTML.
// Prices and stock are read once per request, just like the product page.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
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

/**
 * Рівно те, що потрібно картці й фільтрам каталогу.
 *
 * Довгі поля (опис, склад, клінічні дані, розділи сторінки товару, фото 2-12)
 * сюди не потрапляють: вони не показуються в каталозі, але важили більшу
 * частину сторінки.
 */
type CatalogProduct = {
  id: string
  name: string
  sale_price: number | null
  original_price: number | null
  discount_amount: number | null
  image_url: string | null
  image_path: string | null
  is_new: number
  is_exclusive: number
  category: string | null
  subcategory: string | null
  subcategory_2: string | null
  subcategory_3: string | null
  subcategory_4: string | null
  subcategory_5: string | null
  subcategory_6: string | null
  subcategory_7: string | null
  brand: string | null
  tags: string | null
  volume_options: string | null
  stock_quantity: number | null
  coming_soon: number | null
  is_active: number | null
  skin_type: string | null
  rating: number | null
}

export default async function CatalogPage() {
  let products: CatalogProduct[] = []
  try {
    const rawProducts = await listProducts('is_active = 1', CARD_COLUMNS)
    products = rawProducts.map(p => ({
      id: p.id,
      name: p.name,
      sale_price: p.sale_price,
      original_price: p.original_price,
      discount_amount: p.discount_amount,
      image_url: p.image_url,
      image_path: p.image_path,
      is_new: p.is_new,
      is_exclusive: p.is_exclusive,
      category: p.category,
      subcategory: p.subcategory,
      subcategory_2: p.subcategory_2 ?? null,
      subcategory_3: p.subcategory_3 ?? null,
      subcategory_4: p.subcategory_4 ?? null,
      subcategory_5: p.subcategory_5 ?? null,
      subcategory_6: p.subcategory_6 ?? null,
      subcategory_7: p.subcategory_7 ?? null,
      brand: p.brand,
      tags: p.tags,
      volume_options: p.volume_options,
      stock_quantity: p.stock_quantity,
      coming_soon: p.coming_soon ?? null,
      is_active: p.is_active ?? 1,
      skin_type: p.skin_type,
      rating: p.rating,
    }))
  } catch {
    // Fallback: CatalogContent will fetch client-side
  }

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
