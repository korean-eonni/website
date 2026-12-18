import { listProducts } from '@/lib/productStore'
import { isUnavailable } from '@/lib/stock'

// Порядок відповідає розташуванню пристроїв на обох фотографіях.
const devices = [
  { id: 'medicube-age-r-booster-pro-косметологічн-105', model: 'Booster Pro', variant: 'Pink' },
  { id: 'medicube-age-r-booster-pro-x2-zo-friends-103', model: 'Booster Pro X2', variant: 'ZO&FRIENDS' },
  { id: 'medicube-age-r-booster-pro-x2-pink-мульт-104', model: 'Booster Pro X2', variant: 'Pink' },
  { id: 'medicube-age-r-booster-pro-косметологічн-106', model: 'Booster Pro', variant: 'Yellow' },
]

export type Booster = typeof devices[number] & {
  price: number
  original: number
  discount: number
  available: boolean
}

export async function boosterPoster(): Promise<Booster[]> {
  try {
    const ids = devices.map(({ id }) => `'${id.replace(/'/g, "''")}'`).join(',')
    const rows = await listProducts(`is_active = 1 AND id IN (${ids})`,
      ['id', 'sale_price', 'original_price', 'stock_quantity', 'coming_soon'], { cacheable: true })
    const items: Booster[] = []
    for (const device of devices) {
      const row = rows.find(r => r.id === device.id)
      if (!row || !(Number(row.sale_price) > 0)) return []
      const price = Number(row.sale_price)
      const original = Number(row.original_price)
      const discount = original > price ? Math.round(100 * (1 - price / original)) : 0
      items.push({ ...device, price, original, discount, available: !isUnavailable(row) })
    }
    return items.some(item => item.available && item.discount) ? items : []
  } catch (error) {
    console.error('[home] booster poster unavailable', error)
    return []
  }
}
