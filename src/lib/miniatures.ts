// Size alone cannot distinguish a miniature from a full-size eye cream or serum.
const minis = new Set([
  'medicube-pdrn-pink-hyaluronic-moisturizi-92',
  'medicube-zero-pore-one-day-cream-крем-дл-94',
])

export function isMiniature(p: { id: string; name: string }) {
  if (minis.has(p.id)) return true
  // Match the product title, not a mention of an extra travel bottle in its description.
  const title = (p.name || '').split(',').slice(0, 2).join(' ')
  return /(?:^|[^a-zа-яіїєґ0-9])(?:mini|міні|мініатюра|travel[- ]size)(?![a-zа-яіїєґ0-9])/i.test(title)
}

export function canRecommend(p: { id: string; name: string }) {
  return !isMiniature(p)
}
