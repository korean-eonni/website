// One unit per order. Amounts are in UAH. A missing cost is not a free item.
export type MarginRow = {
  id: string
  merchantId: string
  name: string
  stock: number
  price: number
  firstPrice: number
  cost: number | null
  giftCost: number | null
  freeShipping: boolean
}

export function moneyInput(text: string): number | null {
  const value = text.trim().replace(',', '.')
  return /^\d{1,7}(\.\d{1,2})?$/.test(value) ? Number(value) : null
}

export function allowance(row: MarginRow, other: number | null, postage: number | null, keep: number | null) {
  if (!row.cost || row.cost <= 0 || row.giftCost === null) return { margin:null, limit:null }
  const cents = (v: number) => Math.round(v * 100)
  const balance = cents(row.firstPrice) - cents(row.cost) - cents(row.giftCost)
  const margin = balance / 100
  if (other === null || keep === null || (row.freeShipping && postage === null)) {
    return { margin, limit:null }
  }
  const limit = (balance - cents(other) - cents(keep) - (row.freeShipping ? cents(postage!) : 0)) / 100
  return { margin, limit }
}
