import { GIFT_LIMITS, fitsGiftBudget, compareBudgetGifts } from '@/lib/giftBudget'
import { GIFT_SET_IDS } from '@/lib/giftSets'
import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import type { Metadata } from 'next'
import Image from 'next/image'
import { Suspense } from 'react'
import CatalogContent from './CatalogContent'
import { listProducts, CARD_COLUMNS } from '@/lib/productStore'

/**
 * Публічна сторінка — її вміст однаковий для всіх, тож він кешується й
 * перебудовується не частіше ніж раз на 5 хвилин. Правка товару в адмінці
 * скидає кеш одразу (revalidatePath), тож чекати на ці 5 хвилин не доводиться.
 *
 * Кошик, оформлення, оплата та профіль лишаються динамічними — вони окремі
 * сторінки й цього кешу не бачать.
 */
export const revalidate = 300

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
 * Поки каталог вантажиться в браузері, у HTML уже є справжні товари (10.12.2026):
 * пошуковики бачать назви, ціни й посилання, а покупець — товари замість сірих плиток.
 */
function CatalogPreview({ products }: { products: CatalogProduct[] }) {
  if (products.length === 0) return <CatalogSkeleton />
  // До запуску фільтрів браузера показуємо бокси за ціною на їхніх місцях у спільному HTML.
  const boxes = products.filter(p => GIFT_SET_IDS.has(p.id))
    .sort((a, b) => (a.sale_price ?? 0) - (b.sale_price ?? 0))
  let nextBox = 0
  const preview = products.map(p => GIFT_SET_IDS.has(p.id) ? boxes[nextBox++] : p)
  // Спільний кешований HTML не знає параметрів URL. Для кожного бюджету передаємо
  // тільки індекси карток у потрібному порядку, без повторення даних товарів.
  const gifts = preview.map((product, index) => ({ product, index }))
    .filter(({ product }) => fitsGiftBudget(product, Math.max(...GIFT_LIMITS)))
    .sort((a, b) => compareBudgetGifts(a.product, b.product))
  const orders = Object.fromEntries(GIFT_LIMITS.map(limit => [
    limit, gifts.filter(({ product }) => Number(product.sale_price) <= limit).map(({ index }) => index),
  ]))
  return (
    <div className="min-h-screen bg-[#E2F9FF]">
      <div className="max-w-[1440px] mx-auto px-6 py-8">
        <h1 className="font-bebas uppercase text-black text-[40px] sm:text-[56px] leading-tight mb-8">Каталог</h1>
        <ul className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-6">
          {preview.map((p) => {
            const img = p.image_url || p.image_path
            return (
              <li key={p.id}>
                <a href={`/product/${encodeURIComponent(p.id)}`} className="block">
                  {img && (
                    <Image
                      src={img}
                      alt={p.name}
                      width={288}
                      height={288}
                      sizes="(min-width: 1280px) 288px, (min-width: 640px) 280px, 50vw"
                      loading="lazy"
                      className="aspect-square w-full h-auto object-cover rounded-lg bg-white/40 mb-3"
                    />
                  )}
                  <span className="block text-[14px] text-black line-clamp-3">{p.name}</span>
                  {p.sale_price ? <span className="block mt-1 font-semibold">₴{Math.round(Number(p.sale_price))}</span> : null}
                </a>
              </li>
            )
          })}
        </ul>
        {/* Лише тимчасовий список Suspense, до запуску інтерактивного каталогу. */}
        <script dangerouslySetInnerHTML={{ __html: `
          (() => {
            const limit = Number(new URLSearchParams(location.search).get('gift'))
            const order = ${JSON.stringify(orders)}[limit]
            if (!order) return
            const list = document.currentScript.previousElementSibling
            const cards = Array.from(list.children)
            list.replaceChildren(...order.map(i => cards[i]))
            list.previousElementSibling.textContent = 'Подарунки до ' + limit + ' ₴'
          })()
        ` }} />
      </div>
    </div>
  )
}

function CatalogSkeleton() {
  return (
    <div className="min-h-screen bg-[#E2F9FF]">
      <div className="animate-pulse">
        <div className="h-[200px] bg-[#E2F9FF]" />
        <div className="max-w-[1440px] mx-auto px-6 py-8">
          <div className="flex gap-8">
            <div className="w-[260px] space-y-4 hidden lg:block">
              <div className="h-8 bg-white/40 rounded w-32" />
              <div className="h-10 bg-white/40 rounded" />
              <div className="h-10 bg-white/40 rounded" />
            </div>
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => (
                <div key={i}>
                  <div className="aspect-square bg-white/40 mb-4 rounded-lg" />
                  <div className="h-[72px] bg-white/40 mb-2 rounded" />
                  <div className="h-[27px] w-[80px] bg-white/40 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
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
    const rawProducts = await listProducts('is_active = 1', CARD_COLUMNS, { cacheable: true })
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
      <link rel="preload" href="/promo-gradient.png" as="image" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <Suspense fallback={<CatalogPreview products={products} />}>
        <CatalogContent initialProducts={products} />
      </Suspense>
    </>
  )
}
