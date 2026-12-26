import { brands } from '@/data/brands'
import { relatedCards } from '@/lib/relatedCards'
import { listingTitle } from '@/lib/merchantListing'
import { merchantPhotos } from '@/lib/merchantPhotos'
import { cache } from 'react'
import { loadSeparateTotal } from '@/lib/loadSeparateTotal'
import { qualifiesForDiscount } from '@/lib/memberDiscount'
import { productSearchMetadata } from '@/lib/productSearchMetadata'
import { boxDescription } from '@/lib/giftSets'
import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getProduct, PRIVATE_PRODUCT_COLUMNS } from '@/lib/productStore'
import { InitialProductProvider } from './InitialProduct'
import { isPurchasable } from '@/lib/stock'
import { productGtin } from '@/lib/productIdentifiers'

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://eonni.com.ua').trim().replace(/\/$/, '')

type Props = {
  params: { id: string }
  children: React.ReactNode
}

function decodeId(id: string): string {
  // Cyrillic IDs arrive percent-encoded in dynamic route params on some Next.js
  // builds; decode defensively so DB lookups don't silently miss.
  try {
    return decodeURIComponent(id)
  } catch {
    return id
  }
}

/** URL лише з ASCII: кодуємо кирилицю/пробіли, але не кодуємо вдруге вже закодоване. */
function safeUrl(u: string): string {
  // Кодуємо лише те, що не ASCII (кирилиця, пробіли); вже наявні %XX не чіпаємо.
  return u.replace(/[^!-~]/g, (c) => encodeURIComponent(c))
}

// Share the read between metadata and the page for this request only.
const readProduct = cache(getProduct)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  let productMissing = false
  try {
    const product = await readProduct(decodeId(params.id))
    // Метадані готуються до початку відповіді — тут notFound() дає справжній код 404.
    if (!product) productMissing = true
    if (!product) {
      return {
        title: 'Товар не знайдено',
        robots: { index: false, follow: false },
      }
    }

    const title = product.name
    const description =
      boxDescription(product.id, product.short_description) ||
      boxDescription(product.id, product.long_description)?.slice(0, 200) ||
      `${product.name} — оригінальна корейська косметика в eonni. Швидка доставка по Україні.`

    const canonical = `${SITE_URL}/product/${encodeURIComponent(product.id)}`
    const rawImage = product.image_url || product.image_path || null
    const ogImage = rawImage
      ? safeUrl(rawImage.startsWith('http') ? rawImage : `${SITE_URL}${rawImage.startsWith('/') ? '' : '/'}${rawImage}`)
      : null

    return {
      ...productSearchMetadata(title, description),
      title: listingTitle(product),
      alternates: { canonical },
      openGraph: {
        type: 'website',
        url: canonical,
        title,
        description,
        locale: 'uk_UA',
        siteName: 'eonni',
        // Фото самого товару. (Згенерована картинка opengraph-image не працювала:
        // Next обрізав кирилицю в її адресі, і прев'ю в месенджерах було порожнім.)
        images: ogImage ? [{ url: ogImage, alt: product.name }] : DEFAULT_OG_IMAGES,
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        ...(ogImage ? { images: [ogImage] } : {}),
      },
    }
  } catch (err) {
    console.error('[product/generateMetadata] error:', err)
    return { title: 'Товар' }
  } finally {
    if (productMissing) notFound()
  }
}

export default async function ProductLayout({ params, children }: Props) {
  let productJsonLd: Record<string, unknown> | null = null
  let breadcrumbJsonLd: Record<string, unknown> | null = null
  let missing = false
  let initialProduct: Record<string, unknown> | null = null

  try {
    const product = await readProduct(decodeId(params.id))
    if (!product) missing = true
    if (product) {
      // Для сторінки — без собівартості й постачальника, лише прості значення.
      const pub: Record<string, unknown> = JSON.parse(JSON.stringify(product))
      for (const col of PRIVATE_PRODUCT_COLUMNS) delete pub[col]
      pub.discount_eligible = qualifiesForDiscount(product)
      pub.separate_total = await loadSeparateTotal(product.id)
      pub.relatedCards = await relatedCards(product.id).catch(() => [])
      initialProduct = pub
      const image = product.image_url || product.image_path || `${SITE_URL}/logo.svg`
      const productUrl = `${SITE_URL}/product/${encodeURIComponent(product.id)}`

      const brand = brands.find(b => b.name === product.brand)
      const price = Number(product.sale_price)
      const original = Number(product.original_price)
      const photos = [image, ...merchantPhotos(product)].flatMap(src => {
        try {
          const url = new URL(src, SITE_URL)
          return ['http:', 'https:'].includes(url.protocol) ? [url.href] : []
        } catch { return [] }
      })
      productJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        '@id': productUrl + '#product', url: productUrl, mainEntityOfPage: productUrl,
        name: product.name,
        description: boxDescription(product.id, product.short_description) || boxDescription(product.id, product.long_description) || product.name,
        image: Array.from(new Set(photos)),
        brand: product.brand
          ? { '@type': 'Brand', name: product.brand, '@id': brand ? SITE_URL + '/brands/' + brand.slug + '#brand' : undefined }
          : undefined,
        category: product.category || undefined,
        sku: product.sku || product.id,
        gtin: productGtin(product.barcode),
        offers: Number.isFinite(price) && price > 0
          ? {
              '@type': 'Offer', '@id': productUrl + '#offer',
              seller: { '@type': 'OnlineStore', '@id': SITE_URL + '/#organization', name:'eonni', url:SITE_URL },
              url: productUrl,
              priceCurrency: 'UAH',
              price,
              priceSpecification:
                Number.isFinite(original) && original > price
                  ? {
                      '@type': 'UnitPriceSpecification',
                      priceType: 'https://schema.org/StrikethroughPrice',
                      price: original,
                      priceCurrency: 'UAH',
                    }
                  : undefined,
              // 10.12.2026: передзамовлень немає — недоступний товар = OutOfStock.
              availability: isPurchasable(product)
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
              itemCondition: 'https://schema.org/NewCondition',
            }
          : undefined,
        aggregateRating:
          product.rating && product.review_count
            ? {
                '@type': 'AggregateRating',
                ratingValue: product.rating,
                reviewCount: product.review_count,
              }
            : undefined,
      }

      // Breadcrumbs: Home › Catalog › Category › Product
      const crumbs: Array<{ name: string; url: string }> = [
        { name: 'Головна', url: SITE_URL },
        { name: 'Каталог', url: `${SITE_URL}/catalog` },
      ]
      if (product.category) {
        crumbs.push({
          name: product.category,
          url: `${SITE_URL}/catalog?category=${encodeURIComponent(product.category)}`,
        })
      }
      crumbs.push({ name: product.name, url: productUrl })

      breadcrumbJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.name,
          item: c.url,
        })),
      }
    }
  } catch (err) {
    console.error('[product/jsonld] error:', err)
  }
  // Неіснуючий товар — справжня сторінка 404 (а не «200 + Товар не знайдено»).
  if (missing) notFound()

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd).replace(/</g, '\\u003c') }}
        />
      )}
      <InitialProductProvider product={initialProduct}>{children}</InitialProductProvider>
    </>
  )
}
