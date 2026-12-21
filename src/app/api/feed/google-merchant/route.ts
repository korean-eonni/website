import { NextResponse } from 'next/server'
import { listProducts } from '@/lib/productStore'
import { portionSets, fixedGiftIds } from '@/lib/giftSets'
import { feedId } from '@/lib/feedId'
import { isPurchasable } from '@/lib/stock'
import { listingTitle, merchantType, shopSet } from '@/lib/merchantListing'
import { merchantPhotos } from '@/lib/merchantPhotos'
import { productGtin } from '@/lib/productIdentifiers'
import { merchantCategory } from '@/lib/merchantCategory'

export const revalidate = 3600 // refresh feed hourly

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://eonni.com.ua').trim().replace(/\/$/, '')

// Merchant Center only. The storefront and stock are independent of this list.
// Matches the separate new, sealed devices policy configured in Merchant Center.
const returnableDevices = new Set([
  'medicube-age-r-booster-pro-косметологічн-105',
  'medicube-age-r-booster-pro-x2-pink-мульт-104',
  'medicube-age-r-booster-pro-x2-zo-friends-103',
  'medicube-age-r-booster-pro-косметологічн-106'
])

const excludedMerchantOffers = new Set([
  ...Array.from(portionSets.keys()),
  'ce81910d-f4f4-48c2-ae0f-bd3ba03741bc',
  'cj-wellcare-melamate-gummy-жувальні-марм-139',
])

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function cutAtWord(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max + 1)
  const space = cut.lastIndexOf(' ')
  return (space > max * 0.6 ? cut.slice(0, space) : text.slice(0, max)).replace(/[\s,;:–—-]+$/, '')
}

function stripHtml(html: string | null | undefined): string {
  if (!html) return ''
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * Google Merchant Center product feed (XML).
 *
 * Submit this URL in Google Merchant Center:
 *   https://eonni.com.ua/api/feed/google-merchant
 *
 * Feed spec: https://support.google.com/merchants/answer/7052112
 */
export async function GET(request: Request) {
  let products
  try {
    products = await listProducts('is_active = 1')
  } catch (err) {
    console.error('[merchant-feed] listProducts failed:', err)
    return new NextResponse('Internal Server Error', { status: 500 })
  }

  // Optional ?limit=N — temporary cap while the Merchant Center account is
  // restricted (Google allows max 100 products during a suspension). Keeps the
  // products with the most stock.
  const limitParam = Number(new URL(request.url).searchParams.get('limit'))
  const limit = Number.isInteger(limitParam) && limitParam > 0 ? limitParam : null

  // Only products that are actually in stock — out-of-stock items are not
  // advertised in Google (owner's decision, 24.11.2026).
  let feedProducts = products.filter(
    // isPurchasable — ще й без «Скоро в наявності» (10.12.2026: такий товар
    // рекламувався як «в наявності», хоча кнопки «Купити» на сайті не було).
    (p) => !excludedMerchantOffers.has(p.id) && p.sale_price && p.sale_price > 0 && isPurchasable(p),
  )
  if (limit) {
    feedProducts = [...feedProducts]
      .sort((a, b) => (b.stock_quantity ?? 0) - (a.stock_quantity ?? 0))
      .slice(0, limit)
  }

  const items = feedProducts
    .map((p) => {
      const availability = 'in_stock'
      const description =
        stripHtml(p.short_description) ||
        stripHtml(p.long_description) ||
        p.name
      const [image, ...additional] = merchantPhotos(p)
      if (!image) return ''
      const id = escapeXml(feedId(String(p.sku || p.id)))
      // Обрізаємо ДО екранування і по цілому слову, щоб не лишалось «&am» чи пів слова.
      const title = escapeXml(cutAtWord(listingTitle(p), 150))
      const desc = escapeXml(cutAtWord(description, 5000))
      const gtin = productGtin(p.barcode)
      const category = merchantCategory(p)
      // Unknown isn't the same as never assigned. Only our own assembled
      // gift sets lack a manufacturer identifier for the complete set.
      const attributes = [
        returnableDevices.has(p.id) && /booster pro/i.test(p.name) ? '<g:return_policy_label>eonni_14_days</g:return_policy_label>' : '',
        gtin ? `<g:gtin>${gtin}</g:gtin>` :
          shopSet(p) ? '<g:identifier_exists>no</g:identifier_exists>' : '',
        ...additional.map(url => `<g:additional_image_link>${escapeXml(url)}</g:additional_image_link>`),
        category ? `<g:google_product_category>${category}</g:google_product_category>` : '',
      ].filter(Boolean).join('\n      ')
      const brand = p.brand ? escapeXml(p.brand) : 'eonni'
      const link = `${SITE_URL}/product/${encodeURIComponent(p.id)}`
      const salePrice = `${p.sale_price!.toFixed(2)} UAH`
      const regularPrice = !fixedGiftIds.has(p.id) && p.original_price
        ? `${p.original_price.toFixed(2)} UAH`
        : null

      return `
    <item>
      <g:id>${id}</g:id>
      <g:title>${title}</g:title>
      <g:description>${desc}</g:description>
      <g:link>${escapeXml(link)}</g:link>
      <g:image_link>${escapeXml(image)}</g:image_link>
      <g:availability>${availability}</g:availability>
      <g:condition>new</g:condition>
      <g:price>${regularPrice ?? salePrice}</g:price>${
        regularPrice ? `\n      <g:sale_price>${salePrice}</g:sale_price>` : ''
      }
      <g:brand>${brand}</g:brand>
      ${attributes}
      <g:product_type>${escapeXml(merchantType(p))}</g:product_type>
    </item>`
    })
    .join('')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>eonni — Корейська косметика</title>
    <link>${SITE_URL}</link>
    <description>Оригінальна корейська косметика з доставкою по Україні</description>${items}
  </channel>
</rss>`

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}
