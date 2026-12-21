import { redirect } from 'next/navigation'
import { isAuthed } from '@/lib/adminAuth'
import { listProducts } from '@/lib/productStore'
import { isPurchasable } from '@/lib/stock'
import { firstOrderRate, memberPrice, qualifiesForDiscount } from '@/lib/memberDiscount'
import { hasFreeShipping } from '@/lib/shipping'
import { isShopSetId } from '@/lib/giftSets'
import { qualifiesForVita, VITA_ID } from '@/lib/vitaGift'
import { vitaStock } from '@/lib/vitaGiftStore'
import { feedId } from '@/lib/feedId'
import { purchaseCost } from '@/lib/adMargin'
import { isMiniature } from '@/lib/miniatures'
import MarginTable from './MarginTable'

export const dynamic = 'force-dynamic'

export default async function MarginsPage() {
  if (!isAuthed()) redirect('/admin')
  const [products, stock] = await Promise.all([
    listProducts('is_active = 1', ['id','name','sku','sale_price','stock_quantity','coming_soon','cost_price','original_price','discount_amount']),
    vitaStock(),
  ])
  const gift = products.find(p => p.id === VITA_ID)
  const rows = products.filter(p => isPurchasable(p) && Number(p.sale_price) > 0).map(p => {
    const firstPrice = memberPrice(p.sale_price, qualifiesForDiscount(p) ? firstOrderRate(Number(p.sale_price)) : 0)
    const withGift = !isShopSetId(p.id) && qualifiesForVita(firstPrice, stock, p.id === VITA_ID ? 1 : 0)
    return {
      id:p.id, name:p.name, merchantId:feedId(String(p.sku || p.id)), stock:Number(p.stock_quantity),
      price:Number(p.sale_price), firstPrice, freeShipping:hasFreeShipping(Number(p.sale_price)),
      cost:purchaseCost(p.cost_price),
      giftCost:withGift ? purchaseCost(gift?.cost_price) : 0,
      miniature:isMiniature(p),
    }
  })
  return <MarginTable rows={rows} />
}
