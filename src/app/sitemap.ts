import { availableLines, lineHref } from '@/data/brandLines'
import { GIFT_SET_IDS } from '@/lib/giftSets'
import type { MetadataRoute } from 'next'
import { listProducts } from '@/lib/productStore'
import { brands } from '@/data/brands'

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://eonni.com.ua').trim().replace(/\/$/, '')

export const revalidate = 3600 // refresh sitemap hourly

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${SITE_URL}/catalog`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/kyiv`, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${SITE_URL}/promotions`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/brands`, changeFrequency: 'weekly', priority: 0.8 },
    ...brands.map(b => ({ url: SITE_URL + '/brands/' + b.slug, changeFrequency: 'daily' as const, priority: 0.9 })),
    { url: SITE_URL + '/authenticity', changeFrequency: 'monthly', priority: 0.7 },
    { url: SITE_URL + '/care-guide', changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/winter-care`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${SITE_URL}/skin-test`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/contacts`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/payment-delivery`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/returns-exchange`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/business-terms`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${SITE_URL}/privacy-policy`, changeFrequency: 'monthly', priority: 0.3 },
  ]

  // A temporarily unavailable database should not produce a sitemap without products.
  const products = await listProducts('is_active = 1', ['id', 'updated_at', 'brand', 'name'])
  const productPages: MetadataRoute.Sitemap = products.map((p) => {
    const updated = Date.parse(p.updated_at)
    return {
      url: `${SITE_URL}/product/${encodeURIComponent(p.id)}`,
      lastModified: Number.isFinite(updated) && updated <= Date.now() ? new Date(updated) : undefined,
      changeFrequency: 'weekly',
      priority: 0.7,
    }
  })

  const lines = brands.flatMap(b => availableLines(b.slug,
    products.filter(p => p.brand === b.name && !GIFT_SET_IDS.has(p.id))
  ).filter(line => line.count > 1).map(line => ({
    url: SITE_URL + lineHref(b.slug, line.id), changeFrequency: 'weekly' as const, priority: 0.65,
  })))
  return [...staticPages, ...lines, ...productPages]
}
