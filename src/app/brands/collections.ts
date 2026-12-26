import { cache } from 'react'
import { notFound } from 'next/navigation'
import { brands } from '@/data/brands'
import { availableLines, lineHref, productLine } from '@/data/brandLines'
import { GIFT_SET_IDS } from '@/lib/giftSets'
import { catalogProducts } from '../catalog/catalogProducts'

export const brandCatalog = cache(async (slug: string, series?: string | string[]) => {
  const brand = brands.find(b => b.slug === slug)
  if (!brand) notFound()
  const products = (await catalogProducts(brand.name)).filter(p => !GIFT_SET_IDS.has(p.id))
  const lines = availableLines(slug, products)
  const selected = lines.find(l => l.id === series)
  const all = { id:'all-products', name:'Усі товари', count: products.length }
  return {
    options: lines.length ? [all, ...lines] : [],
    selected, active: series === all.id ? all : selected,
    path: selected ? lineHref(slug, selected.id) : '/brands/' + slug,
    products: selected ? products.filter(p => productLine(slug, p.name)?.id === selected.id) : products,
  }
})
