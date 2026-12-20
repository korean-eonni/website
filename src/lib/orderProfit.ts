import type { BoxPrices, Order, OrderItemDetailed } from '@/lib/userStore'

/**
 * Real money per order line, for the admin.
 *
 * `order_items.price` is the shelf price at order time (already including the
 * product's own sale). Only legacy orders need a proportional estimate.
 * Gifts (price 0) bring no money and cost their cost price.
 */

export type LineMoney = {
  item: OrderItemDetailed
  isGift: boolean
  /** Crossed-out «full» price per unit (≥ shelf price). */
  fullPrice: number
  /** Shelf price per unit at order time. */
  shelfPrice: number
  /** What the customer really paid per unit after order-level discounts. */
  paidPrice: number
  /** Cost per unit, or null when it is unknown. */
  cost: number | null
  /** paid − cost for the whole line (qty included), or null when cost unknown. */
  profit: number | null
  /** true when cost/full price came from today's product card, not the order snapshot. */
  fromCurrentCard: boolean
}

export type OrderMoney = {
  lines: LineMoney[]
  itemsSubtotal: number
  estimatedAllocation: boolean
  orderDiscount: number
  paidTotal: number
  goodsCost: number
  missingCost: boolean
  boxCost: number | null
  profit: number
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

export function computeOrderMoney(
  order: Pick<Order, 'total_amount' | 'parcel_box'>,
  items: OrderItemDetailed[],
  boxPrices: BoxPrices,
): OrderMoney {
  const itemsSubtotal = items.reduce((s, it) => s + Number(it.price) * Number(it.quantity), 0)
  const paidTotal = Number(order.total_amount) || 0
  const factor = itemsSubtotal > 0 ? paidTotal / itemsSubtotal : 1

  const goods = items.filter(it => Number(it.price) > 0)
  const exact = goods.every(it => {
    const d = num(it.discount_total)
    return d !== null && d >= 0 && d <= it.price * it.quantity
  }) && Math.round(goods.reduce((s, it) => s + it.price * it.quantity - Number(it.discount_total), 0) * 100) === Math.round(paidTotal * 100)
  const estimatedAllocation = !exact && goods.length > 1 && Math.round((itemsSubtotal - paidTotal) * 100) !== 0

  let missingCost = false
  const lines: LineMoney[] = items.map((it) => {
    const qty = Number(it.quantity) || 0
    const shelfPrice = Number(it.price) || 0
    const isGift = shelfPrice === 0

    const snapCost = num(it.cost_price)
    const cost = snapCost ?? num(it.product_cost_now)
    const snapOriginal = num(it.original_price)
    const original = snapOriginal ?? num(isGift ? it.product_sale_now : it.product_original_now)
    const fromCurrentCard = snapCost === null || (snapOriginal === null && original !== null)

    const fullPrice = Math.max(shelfPrice, original ?? 0)
    const paidPrice = exact && !isGift && qty ? (shelfPrice * qty - Number(it.discount_total)) / qty : shelfPrice * factor
    if (cost === null) missingCost = true
    const profit = cost === null ? null : (paidPrice - cost) * qty

    return { item: it, isGift, fullPrice, shelfPrice, paidPrice, cost, profit, fromCurrentCard }
  })

  const goodsCost = lines.reduce((s, l) => s + (l.cost ?? 0) * (Number(l.item.quantity) || 0), 0)
  const boxCost =
    order.parcel_box === 'small' ? boxPrices.small : order.parcel_box === 'large' ? boxPrices.large : null
  const profit = paidTotal - goodsCost - (boxCost ?? 0)

  return {
    lines,
    estimatedAllocation,
    itemsSubtotal,
    orderDiscount: Math.max(0, itemsSubtotal - paidTotal),
    paidTotal,
    goodsCost,
    missingCost,
    boxCost,
    profit,
  }
}
