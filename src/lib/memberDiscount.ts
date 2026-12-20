// The shop rewards order value with gifts. Registration does not change prices.
export const MEMBER_DISCOUNT_RATE: number = 0

// Only the complete set has a fixed price. Other items in the same cart still qualify.
export const ROSEMARY_SET_ID = '907da5d6-7d50-4ae7-97ea-18dc3a2706f8'
export const FIXED_PRICE_NOTE = 'Набір має фіксовану ціну.'
export const allowsExtraDiscount = (productId: string) => productId !== ROSEMARY_SET_ID

type Line = { productId: string; price: number | null | undefined; quantity: number }

export function cartDiscountLines(items: ReadonlyArray<{
  product_id: string
  product: { sale_price: number | null } | null
  quantity: number
}>): Line[] {
  return items.map(i => ({ productId: i.product_id, price: i.product?.sale_price, quantity: i.quantity }))
}

export function discountableSubtotal(lines: readonly Line[]): number {
  return lines.reduce((sum, line) => allowsExtraDiscount(line.productId)
    ? sum + Number(line.price || 0) * line.quantity : sum, 0)
}

export const MEMBER_DISCOUNT_LABEL = 'Знижка для учасників'

/** Discounted unit price. Rounded to whole ₴ — the store never shows kopiykas. */
export function memberPrice(price: number | null | undefined, productId: string): number {
  const base = Number(price)
  if (!Number.isFinite(base) || base <= 0) return 0
  if (!MEMBER_DISCOUNT_RATE || !allowsExtraDiscount(productId)) return base
  return Math.round(base * (1 - MEMBER_DISCOUNT_RATE))
}

/**
 * Discount for a whole cart. Computed per line and summed, so the total always
 * equals the sum of the per-item prices the customer saw — rounding the total in
 * one go instead would leave it a hryvnia off from the visible line prices.
 */
export function memberDiscountForLines(
  lines: readonly Line[]
): number {
  if (!MEMBER_DISCOUNT_RATE) return 0
  let discount = 0
  for (const line of lines) {
    const base = Number(line.price)
    const qty = Number(line.quantity)
    if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(qty) || qty <= 0) continue
    discount += (base - memberPrice(base, line.productId)) * qty
  }
  return discount
}
