/**
 * Registered-customer discount: 10% off, FIRST ORDER ONLY.
 *
 * Eligibility (logged in AND no previous order) is decided by the caller:
 * `userHasOrders()` on the server, `discountEligible` from AuthContext in the UI.
 *
 * Single source of truth for both the prices shown in the UI and the amount the
 * order API actually charges — they must never drift apart, or a customer would
 * be billed something different from what the page promised.
 */

export const MEMBER_DISCOUNT_RATE = 0.1

// Only the complete set has a fixed price. Other items in the same cart still qualify.
export const ROSEMARY_SET_ID = '907da5d6-7d50-4ae7-97ea-18dc3a2706f8'
export const FIXED_PRICE_NOTE = 'На цей набір додаткова знижка 10% не діє.'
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

/**
 * −10% тільки зареєстрованим на ПЕРШЕ замовлення (як було спочатку).
 * Тимчасова акція «−10% на всі замовлення» (27.11.2026) вимкнена на
 * прохання власниці 28.11.2026. Щоб знову дати знижку всім — поставити true.
 */
export const DISCOUNT_FOR_EVERYONE = false

export const MEMBER_DISCOUNT_LABEL = DISCOUNT_FOR_EVERYONE ? 'Знижка −10%' : 'Перше замовлення після реєстрації −10%'

/** Discounted unit price. Rounded to whole ₴ — the store never shows kopiykas. */
export function memberPrice(price: number | null | undefined, productId: string): number {
  const base = Number(price)
  if (!Number.isFinite(base) || base <= 0) return 0
  if (!allowsExtraDiscount(productId)) return base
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
  let discount = 0
  for (const line of lines) {
    const base = Number(line.price)
    const qty = Number(line.quantity)
    if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(qty) || qty <= 0) continue
    discount += (base - memberPrice(base, line.productId)) * qty
  }
  return discount
}
