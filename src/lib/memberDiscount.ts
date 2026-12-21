// All thresholds use the current merchandise subtotal, before order discounts.
export const ROSEMARY_SET_ID = '907da5d6-7d50-4ae7-97ea-18dc3a2706f8'
export const FIRST_TIER = 1500
export const SECOND_TIER = 2500

export function priceLabel(product: { original_price: number | null; sale_price: number | null }) {
  return Number(product.original_price) > Number(product.sale_price) ? 'Акційна ціна' : 'Спеціальна ціна'
}
export const FIRST_ORDER_TERMS = '−5% від 1 500 грн, −10% від 2 500 грн'
// Packaging is an order expense, never deducted per item.
export const MIN_REMAINDER = 50

export function firstOrderRate(subtotal: number) {
  return subtotal >= SECOND_TIER ? 10 : subtotal >= FIRST_TIER ? 5 : 0
}

// Snapshot the winning offer, never the other eligible but unused promotion.
// Skin Test rounds once per basket. Largest remainders preserve that total to a kopeck.
export function allocateLineDiscounts(
  lines: readonly Line[], result: ReturnType<typeof orderDiscounts>, code: string, ids: readonly string[],
): number[] {
  if (result.memberApplied) return lines.map(l => l.eligible
    ? Math.round((Number(l.price) - memberPrice(l.price, result.rate)) * l.quantity * 100) / 100 : 0)
  const remaining = new Set(ids)
  const weights = lines.map(l => !l.eligible ? 0 : Math.round(Number(l.price) * 100) *
    (code === 'SKINTEST5' ? Number(remaining.delete(l.productId)) : l.quantity))
  const sum = weights.reduce((a, b) => a + b, 0)
  const cents = Math.round(result.promoDiscount * 100)
  if (!cents || !sum) return lines.map(() => 0)
  const shares = weights.map(w => Math.floor(cents * w / sum))
  const leftover = cents - shares.reduce((a, b) => a + b, 0)
  const ranked = weights.map((w, i) => ({ i, remainder: cents * w % sum }))
    .sort((a, b) => b.remainder - a.remainder)
  for (let n = 0; n < leftover; n++) shares[ranked[n].i]++
  return shares.map(amount => amount / 100)
}

// Preview the very same basket before and after adding one eligible item.
// For guests, keep the price without signing in separate from the first-order offer.
export function previewAddOn(
  lines: readonly Line[], extra: Line, canClaimFirst: boolean, guest: boolean,
  skinBefore: number, skinAfter: number, freeFrom: number,
) {
  const subtotal = lines.reduce((sum, l) => sum + Number(l.price) * l.quantity, 0)
  const next = subtotal + Number(extra.price) * extra.quantity
  const before = orderDiscounts(lines, canClaimFirst, skinBefore)
  const after = orderDiscounts([...lines, extra], canClaimFirst, skinAfter)
  const shipping = subtotal < freeFrom && next >= freeFrom
  const tier = after.memberApplied && after.rate > before.rate && after.discount > before.discount
  if (!shipping && !tier) return null
  const total = next - after.discount
  return {
    tier: tier ? after.rate : 0, shipping, total, difference: total - (subtotal - before.discount),
    guestTotal: guest && after.memberApplied ? next - skinAfter : null,
    excluded: lines.some(line => !line.eligible),
  }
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
  return !!p.id && p.id !== ROSEMARY_SET_ID && !p.id.startsWith('eonni-gift-') && price > 0 &&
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
