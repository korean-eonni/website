import { separateTotal } from '@/lib/giftSets'
import { listProducts, CARD_COLUMNS } from '@/lib/productStore'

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
  separate_total?: number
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

export async function catalogProducts(brand?: string) {
  let products: CatalogProduct[] = []
  try {
    // Keep the entire price list for sets, but only send this brand to the browser.
    const rawProducts = await listProducts('is_active = 1', CARD_COLUMNS)
    products = rawProducts.filter(p => !brand || p.brand === brand).map(p => ({
      id: p.id,
      separate_total: separateTotal(p.id, rawProducts),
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
  return products
}
