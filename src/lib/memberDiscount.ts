// All thresholds use the current merchandise subtotal, before order discounts.
export const ROSEMARY_SET_ID = '907da5d6-7d50-4ae7-97ea-18dc3a2706f8'
export const FIXED_PRICE_NOTE = 'На цей товар додаткова знижка не діє.'
export const FIRST_ORDER_TERMS = '−5% від 1 500 грн, −10% від 2 500 грн'
// Packaging is an order expense, never deducted per item.
export const MIN_REMAINDER = 50

export function firstOrderRate(subtotal: number) {
  return subtotal >= 2500 ? 10 : subtotal >= 1500 ? 5 : 0
}

export function memberPrice(price: number | null | undefined, rate: number): number {
  const base = Number(price)
  return Number.isFinite(base) && base > 0 ? Math.round(base * (100 - rate) / 100) : 0
}

// Evaluate on the server. Only the resulting flag is public. Use the higher tier
// even at 5% so a qualifying item cannot lose its discount as the basket grows.
export function qualifiesForDiscount(p: {
  id?: string; sale_price?: number | null; original_price?: number | null
  discount_amount?: number | null; cost_price?: number | null
}): boolean {
  const price = Number(p.sale_price)
  const cost = p.cost_price
  return !!p.id && p.id !== ROSEMARY_SET_ID && price > 0 &&
    !(Number(p.original_price) > price || Number(p.discount_amount) > 0) &&
    cost != null && Number.isFinite(cost) && cost >= 0 &&
    memberPrice(price, 10) - cost >= MIN_REMAINDER
}

type Line = { productId: string; price: number | null | undefined; quantity: number; eligible: boolean }

export function cartDiscountLines(items: ReadonlyArray<{
  product_id: string
  product: { sale_price: number | null; discount_eligible: boolean } | null
  quantity: number
}>): Line[] {
  return items.map(i => ({
    productId: i.product_id, price: i.product?.sale_price, quantity: i.quantity,
    eligible: i.product?.discount_eligible === true,
  }))
}

export function discountableSubtotal(lines: readonly Line[]): number {
  return lines.reduce((sum, l) => l.eligible ? sum + Number(l.price || 0) * l.quantity : sum, 0)
}

// One winner per order. Round unit prices in UAH just like the cart rows.
export function orderDiscounts(lines: readonly Line[], firstOrder: boolean, skinSavings: number) {
  const subtotal = lines.reduce((sum, l) => sum + Number(l.price || 0) * l.quantity, 0)
  const rate = firstOrderRate(subtotal)
  const potential = lines.reduce((sum, l) => rate && l.eligible
    ? sum + (Number(l.price) - memberPrice(l.price, rate)) * l.quantity : sum, 0)
  const memberDiscount = firstOrder && potential > skinSavings ? potential : 0
  const promoDiscount = memberDiscount ? 0 : skinSavings
  return {
    rate, memberDiscount, promoDiscount, discount: memberDiscount + promoDiscount,
    memberApplied: memberDiscount > 0, promoActive: promoDiscount > 0,
    memberLabel: `Перше замовлення −${rate}%`,
    firstOrderSavings: Math.max(0, potential - skinSavings),
    comparedOffers: firstOrder && potential > 0 && skinSavings > 0,
  }
}
