import { boxDescription } from '@/lib/giftSets'
import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getProduct, PRIVATE_PRODUCT_COLUMNS } from '@/lib/productStore'
import { InitialProductProvider } from './InitialProduct'
import { isPurchasable } from '@/lib/stock'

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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  let productMissing = false
  try {
    const product = await getProduct(decodeId(params.id))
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
      title,
      description,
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
  let faqJsonLd: Record<string, unknown> | null = null
  let missing = false
  let initialProduct: Record<string, unknown> | null = null

  try {
    const product = await getProduct(decodeId(params.id))
    if (!product) missing = true
    if (product) {
      // Для сторінки — без собівартості й постачальника, лише прості значення.
      const pub: Record<string, unknown> = JSON.parse(JSON.stringify(product))
      for (const col of PRIVATE_PRODUCT_COLUMNS) delete pub[col]
      initialProduct = pub
      const image = product.image_url || product.image_path || `${SITE_URL}/logo.svg`
      const productUrl = `${SITE_URL}/product/${encodeURIComponent(product.id)}`

      productJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        description: boxDescription(product.id, product.short_description) || boxDescription(product.id, product.long_description) || product.name,
        image: [image],
        brand: product.brand
          ? { '@type': 'Brand', name: product.brand }
          : undefined,
        category: product.category || undefined,
        sku: product.sku || product.id,
        offers: product.sale_price
          ? {
              '@type': 'Offer',
              url: productUrl,
              priceCurrency: 'UAH',
              price: product.sale_price,
              // 10.12.2026: передзамовлень немає — недоступний товар = OutOfStock.
              availability: isPurchasable(product)
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
              itemCondition: 'https://schema.org/NewCondition',
              hasMerchantReturnPolicy: {
                '@type': 'MerchantReturnPolicy',
                applicableCountry: 'UA',
                returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
                merchantReturnDays: 14,
                returnMethod: 'https://schema.org/ReturnByMail',
                returnFees: 'https://schema.org/FreeReturn',
              },
              shippingDetails: {
                '@type': 'OfferShippingDetails',
                shippingRate: {
                  '@type': 'MonetaryAmount',
                  value: '70',
                  currency: 'UAH',
                },
                shippingDestination: {
                  '@type': 'DefinedRegion',
                  addressCountry: 'UA',
                },
                deliveryTime: {
                  '@type': 'ShippingDeliveryTime',
                  handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
                  transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' },
                },
              },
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

      // FAQ schema — mirrors the FAQ section visible on every product page.
      faqJsonLd = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: 'Чи підходить цей засіб для чутливої шкіри?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Так, формула розроблена для чутливої та реактивної шкіри. Перед першим застосуванням рекомендуємо протестувати засіб на невеликій ділянці шкіри.',
            },
          },
          {
            '@type': 'Question',
            name: 'Як часто використовувати засіб?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Рекомендована частота — щодня, відповідно до інструкції на упаковці та етапу вашого догляду.',
            },
          },
          {
            '@type': 'Question',
            name: 'Можна використовувати ранком та ввечері?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Так, засіб підходить для ранкового та вечірнього догляду. У ранковій рутині завершіть догляд SPF.',
            },
          },
          {
            '@type': 'Question',
            name: 'Через скільки часу буде помітний результат?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Перші зміни помітні через 2-4 тижні регулярного використання. Стійкий результат — 6-8 тижнів.',
            },
          },
        ],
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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
      )}
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}
      <InitialProductProvider product={initialProduct}>{children}</InitialProductProvider>
    </>
  )
}
