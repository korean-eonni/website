import { listProducts, type ProductRecord } from '@/lib/productStore'
import { fixedGiftIds, portionSets } from '@/lib/giftSets'
import { feedId } from '@/lib/feedId'
import { isPurchasable } from '@/lib/stock'
import { listingTitle, merchantType } from '@/lib/merchantListing'
import { merchantPhotos } from '@/lib/merchantPhotos'
import { productGtin } from '@/lib/productIdentifiers'

export const dynamic = 'force-dynamic'

// UA draft for discovery. Do not submit to a US-default integration.
// Confirm the destination and currency with OpenAI before connecting this URL.
const store = 'https://eonni.com.ua'
const categories = new Set([
  'Обличчя', 'Волосся', 'Тіло', 'Косметичні девайси', 'Тестери, мініатюри та аксесуари',
])
const columns = [
  'id', 'name', 'brand', 'category', 'subcategory', 'short_description', 'long_description',
  'sale_price', 'original_price', 'is_active', 'coming_soon', 'stock_quantity', 'barcode',
  'image_url', 'image_path', ...Array.from({length: 11}, (_, i) => 'image_url_' + (i + 2)),
]

function plain(value?: string | null) {
  return (value || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/\s+/g, ' ').trim()
}

function photo(value: string) {
  try {
    const url = new URL(value, store)
    if (url.protocol !== 'https:' || url.username || url.password) return ''
    if (url.origin !== store && !url.hostname.endsWith('.public.blob.vercel-storage.com')) return ''
    return url.href.replace(/,/g, '%2C')
  } catch {
    return ''
  }
}

function offer(p: ProductRecord) {
  // Health supplements and mixed sets with gummies/probiotics stay out of this channel.
  if (!categories.has(p.category || '') || portionSets.has(p.id)) return
  const current = Math.round(Number(p.sale_price) * 100)
  if (!Number.isSafeInteger(current) || current <= 0) return
  const original = Math.round(Number(p.original_price) * 100)
  const discounted = !fixedGiftIds.has(p.id) && Number.isSafeInteger(original) && original > current
  const available = isPurchasable(p)
  const [image, ...extra] = merchantPhotos(p).map(photo).filter(Boolean)
  const title = plain(listingTitle(p))
  const description = plain(p.short_description) || plain(p.long_description)
  const brand = plain(p.brand)
  if (!image || !brand || !title || !description || !p.id) return
  return {
    item_id: feedId(p.id), title, description,
    url: store + '/product/' + encodeURIComponent(p.id),
    brand, seller_name: 'Eonni', seller_url: store, return_policy: store + '/returns-exchange',
    image_url: image, additional_image_urls: extra.join(','),
    product_category: plain(merchantType(p)), gtin: productGtin(p.barcode) || '',
    availability: available ? 'in_stock' : 'out_of_stock',
    price: ((discounted ? original : current) / 100).toFixed(2) + ' UAH',
    sale_price: discounted ? (current / 100).toFixed(2) + ' UAH' : '',
    target_countries: JSON.stringify(['UA']),
    is_eligible_search: String(available), is_eligible_checkout: 'false', is_ads_eligible: 'false',
  }
}

function cell(value: string) {
  const safe = /^[=+@-]/.test(value) ? "'" + value : value
  return '"' + safe.replace(/"/g, '""') + '"'
}

export async function GET() {
  const headers = {
    'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex',
    'X-Content-Type-Options': 'nosniff',
  }
  try {
    const products = await listProducts('is_active = 1', columns)
    const rows = products.map(offer).filter((row): row is NonNullable<typeof row> => !!row)
    if (!rows.length || new Set(rows.map(r => r.item_id)).size !== rows.length) {
      throw new Error('Empty or duplicate offers')
    }
    const lines = [Object.keys(rows[0]).join(','), ...rows.map(r => Object.values(r).map(cell).join(','))]
    return new Response(lines.join('\r\n') + '\r\n', {
      headers: {
        ...headers, 'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="eonni-chatgpt-ua.csv"',
      },
    })
  } catch {
    console.error('[chatgpt-ua] Failed to build product feed')
    return new Response('Catalog temporarily unavailable', {status: 503, headers})
  }
}
