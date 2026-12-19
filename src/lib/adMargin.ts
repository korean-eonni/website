// One unit per order. Amounts are in UAH. A missing cost is not a free item.
export const DEFAULT_PACKAGING = 100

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
  miniature: boolean
}

// The admin form stores a blank field as null and an explicit supplier gift as 0.
export function purchaseCost(raw: number | null | undefined) {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : null
}

export function moneyInput(text: string): number | null {
  const value = text.trim().replace(',', '.')
  return /^\d{1,7}(\.\d{1,2})?$/.test(value) ? Number(value) : null
}

export function allowance(row: MarginRow, other: number | null, postage: number | null, keep: number | null,
  packaging: number | null = DEFAULT_PACKAGING) {
  const cost = purchaseCost(row.cost)
  const gift = purchaseCost(row.giftCost)
  if (cost === null || gift === null || packaging === null || !Number.isFinite(packaging) || packaging < 0) {
    return { margin:null, limit:null }
  }
  const cents = (v: number) => Math.round(v * 100)
  const balance = cents(row.firstPrice) - cents(cost) - cents(gift) - cents(packaging)
  const margin = balance / 100
  if (row.miniature || other === null || keep === null || (row.freeShipping && postage === null)) {
    return { margin, limit:null }
  }
  const limit = (balance - cents(other) - cents(keep) - (row.freeShipping ? cents(postage!) : 0)) / 100
  return { margin, limit }
}
