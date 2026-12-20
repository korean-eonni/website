type Recommendation = { id: string; price: number | null; eligible?: boolean }

export type SkinCode = 'SKINTEST5' | 'SKINTEST10'
export type SkinPromo = { code: SkinCode; ids: string[]; proof?: string }

// The same recommendations, in their original routine order, on the server and the results page.
export function skinPlans<T extends Recommendation & { slotKey: string }>(routine: T[]) {
  const priority = ['cream', 'cleanser', 'spf']
  const rank = (r: T) => priority.includes(r.slotKey) ? priority.indexOf(r.slotKey) : 3
  const ranked = [...routine].sort((a, b) => rank(a) - rank(b) || Number(a.price) - Number(b.price))
  return [1, Math.max(0, Math.min(3, routine.length - 1)), routine.length].map(n =>
    routine.filter(r => ranked.slice(0, n).includes(r)))
}

export function skinDiscount(code: string | null, ids: string[], lines: Recommendation[], subtotal: number) {
  const prices = new Map(lines.map(r => [r.id, Number(r.price)]))
  if (new Set(ids).size !== ids.length || !ids.every(id => (prices.get(id) ?? 0) > 0)) return 0
  if (code === 'SKINTEST5' && (ids.length === 2 || ids.length === 3)) {
    // One unit per recommended item. Extra quantities and unrelated products stay at their own price.
    const eligible = new Set(lines.filter(l => l.eligible !== false).map(l => l.id))
    const cents = ids.reduce((sum, id) => sum + (eligible.has(id) ? Math.round(prices.get(id)! * 100) : 0), 0)
    return Math.round(cents / 2000)
  }
  // Keep the existing full-routine promotion and previously activated carts.
  if (code === 'SKINTEST10' && ids.length >= 3 && subtotal > 0) return Math.round(subtotal * 0.1)
  return 0
}

export function skinTestPricing(routine: Recommendation[], code: SkinCode | null = 'SKINTEST10') {
  const prices = routine.map(r => Math.round((Number(r.price) || 0) * 100))
  const subtotal = prices.reduce((sum, price) => sum + price, 0) / 100
  // Checkout rounds the discount once for the entire order, in whole hryvnias.
  const eligibleTotal = prices.reduce((sum, p, i) => sum + (routine[i].eligible === false ? 0 : p), 0) / 100
  const discount = skinDiscount(code, routine.map(r => r.id), routine, eligibleTotal)
  const total = Math.round((subtotal - discount) * 100) / 100

  // Distribute rounding across cards so their displayed prices add up to the total.
  const unit = prices.every(p => p % 100 === 0) ? 100 : 1
  const shares = prices.map((price, i) => discount && routine[i].eligible !== false
    ? price * (eligibleTotal - discount) / (eligibleTotal * unit) : price / unit)
  const amounts = shares.map(Math.floor)
  const remainder = Math.round(total * 100 / unit) - amounts.reduce((a, b) => a + b, 0)
  const order = shares.map((share, i) => ({ i, fraction: share - amounts[i] }))
    .sort((a, b) => b.fraction - a.fraction)
  for (let i = 0; i < remainder; i++) amounts[order[i].i]++
  return { subtotal, discount, total, prices: amounts.map(n => n * unit / 100) }
}
