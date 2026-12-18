type Recommendation = { id: string; price: number | null }

/** Preview of SKINTEST10 for one of each recommended product, before other offers. */
export function skinTestPricing(routine: Recommendation[]) {
  const prices = routine.map(r => Math.round((Number(r.price) || 0) * 100))
  const eligible = new Set(routine.map(r => r.id)).size >= 3 &&
    prices.every(price => Number.isFinite(price) && price > 0)
  const subtotal = prices.reduce((sum, price) => sum + price, 0) / 100
  // Checkout rounds the discount once for the entire order, in whole hryvnias.
  const discount = eligible ? Math.round(subtotal * 0.1) : 0
  const total = Math.round((subtotal - discount) * 100) / 100

  // Distribute rounding across cards so their displayed prices add up to the total.
  const unit = prices.every(p => p % 100 === 0) ? 100 : 1
  const shares = prices.map(price => discount ? price * total / (subtotal * unit) : price / unit)
  const amounts = shares.map(Math.floor)
  const remainder = Math.round(total * 100 / unit) - amounts.reduce((a, b) => a + b, 0)
  const order = shares.map((share, i) => ({ i, fraction: share - amounts[i] }))
    .sort((a, b) => b.fraction - a.fraction)
  for (let i = 0; i < remainder; i++) amounts[order[i].i]++
  return { subtotal, discount, total, prices: amounts.map(n => n * unit / 100) }
}
