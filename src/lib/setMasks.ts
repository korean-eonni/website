import { setParts } from './giftSets'

const collagen = 'medicube-collagen-lifting-mask-тканинна--26'
const cooling = 'medicube-zero-pore-cooling-mask-зеро-пор-19'
const peptide = 'c4c01cd1-cff1-49dc-b98d-01fea1f5d274'
const red = 'medicube-red-centella-mask-заспокійлива--90'
const bright = 'medicube-deep-vita-c-glutathione-brighte-85'
const ampoule = '594b717f-2ca9-44e9-b65b-c885bacdfee9'
const hyal = '9f202dbb-970c-457c-b9cd-2487d5cfc28d'
const deep = 'medicube-deep-peptide-radiance-mask-анти-41'

export const maskNames = new Map([
  [collagen, 'Collagen Lifting'], [cooling, 'Zero Pore Cooling'],
  [peptide, 'PDRN Pink Peptide Serum'], [red, 'Red Centellaca'],
  ['medicube-pdrn-pink-vita-coating-mask-тка-91', 'PDRN Pink Vita Coating'],
  [bright, 'Deep Vita C Glutathione Brightening'], [ampoule, 'Deep Vita C Ampoule'],
  [hyal, 'Hyaluronic Multi Peptide Serum'],
  ['1d784a1a-8926-4237-bf5b-cbc4fd8b5927', 'Zero Pore One Day Peptide Serum'],
  [deep, 'Deep Peptide Radiance'],
])
export const swapPrice = 189
const gift = new Map([
  ['eonni-gift-red-clear-skin', red], ['eonni-gift-cica-calm', hyal],
  ['eonni-gift-pdrn-pink-glow', peptide], ['eonni-gift-vitamin-c-glow', bright],
  ['eonni-gift-kojic-bright', ampoule], ['eonni-gift-zero-pore', cooling],
  ['fc8dea72-1b64-42fb-8151-47dd71d0c890', peptide],
  ['2fe3463d-4ee4-4c28-8945-a7e5239828af', bright],
  ['15dc6bd3-d891-4d63-b042-d58a9ef0c16a', red],
  ['7200c410-6a8f-4031-8700-fe1e6ec5cff2', cooling],
])
export function defaultMasks(id: string) {
  const one = gift.get(id)
  return one ? [one] : (setParts(id) || []).filter(key => maskNames.has(key))
}

export type MaskLine = { product_id:string; quantity:number; mask_choices?:string[] | null }
export type MaskOption = { id:string; image:string | null; stock:number }
export function maskPlan(id:string, choices:unknown) {
  const base = defaultMasks(id)
  if (!base.length || !Array.isArray(choices) || choices.length !== base.length ||
      !choices.every((key,i) => typeof key === 'string' && maskNames.has(key) && (key !== deep || key === base[i]))) return null
  // Only extra units come off the single-item shelf. A mask already packed
  // in this box can move to another slot without reserving it twice.
  const remaining = [...base]
  const reserve:string[] = []
  const changes:string[] = []
  choices.forEach((key:string,i:number) => {
    const at = remaining.indexOf(key)
    if (at >= 0) remaining.splice(at,1)
    else reserve.push(key)
    if (key !== base[i]) changes.push(maskNames.get(base[i]) + ' → ' + maskNames.get(key))
  })
  return { reserve, changes, remaining }
}

export function availableOptions(options:MaskOption[], other:MaskLine[], current:MaskLine, draft:string[], slot:number) {
  const counts = new Map(options.map(o => [o.id,o.stock]))
  const use = (key:string, qty:number) => counts.set(key,(counts.get(key) || 0) - qty)
  for (const line of other) {
    use(line.product_id,line.quantity)
    for (const key of line.mask_choices || defaultMasks(line.product_id)) use(key,line.quantity)
  }
  const original = defaultMasks(current.product_id)[slot]
  return options.filter(o => {
    if (o.id === original || o.id === draft[slot]) return false
    const plan = maskPlan(current.product_id,draft.map((v,i) => i===slot ? o.id : v))
    const count = draft.filter((k,i)=>i!==slot && k===o.id).length+1
    return plan && (counts.get(o.id) || 0) >= count * current.quantity
  })
}
