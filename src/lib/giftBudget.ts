import { GIFT_SET_IDS } from './giftSets'
import { canRecommend } from './miniatures'
import { isUnavailable, type AvailabilityFields } from './stock'
import { subcategoriesOf, type WithSubcategories } from './subcategories'

type GiftProduct = WithSubcategories & AvailabilityFields & {
  id: string
  name: string
  sale_price: number | null
  category: string | null
}

export const GIFT_LIMITS = [500, 1000, 1500]

export function fitsGiftBudget(p: GiftProduct, limit: number) {
  const price = Number(p.sale_price)
  return price > 0 && price <= limit && canRecommend(p) && !isUnavailable(p) && !GIFT_SET_IDS.has(p.id)
    && !['Health & Care', 'Тестери та аксесуари', 'testers', 'health'].includes(p.category || '')
}

function isLipCare(p: GiftProduct) {
  return subcategoriesOf(p).includes('Догляд за губами')
}

export function compareBudgetGifts(a: GiftProduct, b: GiftProduct) {
  return Number(isLipCare(b)) - Number(isLipCare(a)) || Number(a.sale_price) - Number(b.sale_price)
}
