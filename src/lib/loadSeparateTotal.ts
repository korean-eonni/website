import { listProducts } from './productStore'
import { separateTotal, setParts } from './giftSets'

// IDs come only from the local component map, never from a URL or query.
export async function loadSeparateTotal(id: string) {
  const parts = setParts(id)
  if (!parts) return undefined
  const where = parts.map(key => "'" + key.replace(/'/g, "''") + "'").join(',')
  try {
    return separateTotal(id, await listProducts('id IN (' + where + ')',
      ['id', 'sale_price', 'stock_quantity', 'coming_soon', 'is_active']))
  } catch {
    // A temporary comparison failure should not hide the product itself.
    return undefined
  }
}
