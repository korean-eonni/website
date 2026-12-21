/**
 * «Подарункові набори» — набори зі знижкою (погоджено власницею 09.12.2026).
 * Показуються ЛИШЕ у вкладках /catalog?sets=1 і «Знижки» /catalog?sale=true (з 16.12.2026) (кнопка «Подарункові набори» на
 * постері з потягом). У звичайному каталозі, пошуку, брендах, каруселях
 * головної, «схожих товарах» і skin-test їх немає. Сторінка самого товару,
 * кошик і список бажань працюють як завжди.
 */
// Parts priced by the piece use the same quantity as the box. Never count
// a whole retail pack as the value of a few individually wrapped items.
const collagen = 'medicube-collagen-lifting-mask-тканинна--26'
const cooling = 'medicube-zero-pore-cooling-mask-зеро-пор-19'
const peptide = 'c4c01cd1-cff1-49dc-b98d-01fea1f5d274'
const deep = 'medicube-deep-peptide-radiance-mask-анти-41'
const lip = 'torriden-solid-in-ceramide-lip-essence-е-123'
const cherry = 'cj-wellcare-melamate-gummy-жувальні-марм-139'
const liver = 'lactofit-probiotic-liver-care-пробіотик--108'
const five = [peptide, 'medicube-pdrn-pink-vita-coating-mask-тка-91',
  'medicube-red-centella-mask-заспокійлива--90', collagen, cooling]
const componentIds: ReadonlyMap<string, readonly string[]> = new Map([
  ['eonni-gift-kiss-and-glow', [collagen, cooling, lip]],
  ['eonni-gift-five-days-of-beauty', five],
  ['eonni-gift-dreamy-evening', [peptide, deep, lip, cherry]],
  ['eonni-gift-five-nights', [...five, lip, cherry]],
  ['eonni-gift-daily-balance', [deep, collagen, cherry, liver]],
])
export const portionSets = new Map([
  ['eonni-gift-dreamy-evening', '5 мармеладок із 20'],
  ['eonni-gift-five-nights', '5 мармеладок із 20'],
  ['eonni-gift-daily-balance', '5 мармеладок із 20 та 10 стіків із 60'],
])
export const fixedGiftIds = new Set(Array.from(componentIds.keys()))
export function giftMoney(value: number) {
  return value.toLocaleString('uk-UA', {minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits:2}) + '\u00a0грн'
}
export function setParts(id: string) { return componentIds.get(id) }
export function separateTotal(id: string, products: readonly {
  id: string; sale_price: number | null; stock_quantity: number | null; coming_soon?: number | null; is_active?: number | null
}[]) {
  const ids = setParts(id)
  if (!ids) return undefined
  let cents = 0
  for (const key of ids) {
    const p = products.find(row => row.id === key)
    if (!p || !Number(p.is_active) || Number(p.coming_soon) || !(Number(p.stock_quantity) > 0) || !(Number(p.sale_price) > 0)) return undefined
    const share = key === cherry ? 5 / 20 : key === liver ? 10 / 60 : 1
    cents += Math.round(Number(p.sale_price) * 100) * share
  }
  return Math.round(cents) / 100
}

// A trio has its own percentage discount on the cream and pads. The sheet mask
// is included free, so it must never increase the comparison price.
export const medicubeTrios: ReadonlyMap<string, string> = new Map([
  ['eonni-gift-red-clear-skin', 'Крем і педи Red для шкіри, схильної до висипань'],
  ['eonni-gift-cica-calm', 'Крем і педи з центелою для заспокоєння шкіри'],
  ['eonni-gift-pdrn-pink-glow', 'Капсульний крем і гелеві педи з PDRN'],
  ['eonni-gift-vitamin-c-glow', 'Крем і педи з вітаміном C для сяяння'],
  ['eonni-gift-kojic-bright', 'Крем і педи з коєвою кислотою та куркумою'],
  ['eonni-gift-zero-pore', 'Крем і педи Zero Pore для догляду за порами'],
])

export const GIFT_SET_IDS: ReadonlySet<string> = new Set([
  ...Array.from(fixedGiftIds),
  ...Array.from(medicubeTrios.keys()),
  'fc8dea72-1b64-42fb-8151-47dd71d0c890', // Подарунковий набір «Глибоке зволоження»
  '2fe3463d-4ee4-4c28-8945-a7e5239828af', // Подарунковий набір «Сяяння та рівний тон»
  'f23f0ef0-d677-462c-b87e-ccc504c7dfdb', // Torriden, Dive-In Set
  '907da5d6-7d50-4ae7-97ea-18dc3a2706f8', // Medicube, Rosemary PDRN Set
  '15dc6bd3-d891-4d63-b042-d58a9ef0c16a', // Подарунковий набір «Без висипань» (Red, 13.12.2026)
  '7200c410-6a8f-4031-8700-fe1e6ec5cff2', // Подарунковий набір «Чисті пори» (Zero Pore, 13.12.2026)
])

/** SQL-умова «не набір» для listProducts (id — наші константи). */
export const NOT_GIFT_SET_SQL = `id NOT IN (${Array.from(GIFT_SET_IDS)
  .map((id) => `'${id.replace(/'/g, "''")}'`)
  .join(',')})`

// The serum duo is a shop set but remains visible in the regular catalog.
export const serumAndPadsId = 'medicube-pdrn-pink-collagen-bubble-serum-148'
export function isShopSetId(id: string) {
  return GIFT_SET_IDS.has(id) || id === serumAndPadsId
}

// The order total is already net of discounts. Only individual products count
// towards the extra Deep Vita C gift. This does not change the amount payable.
export function vitaSubtotal(total: number, lines: readonly {
  productId: string; price: number | null; quantity: number; discountTotal?: number
}[]) {
  const setCents = lines.reduce((sum, line) => isShopSetId(line.productId)
    ? sum + Math.round((Number(line.price) * line.quantity - (line.discountTotal ?? 0)) * 100)
    : sum, 0)
  return Math.max(0, Math.round(total * 100) - setCents) / 100
}

// Compare the two prices displayed for one box, before personal discounts.
export function giftSetSavings(product: {
  id: string
  separate_total?: number
  original_price: number | null
  sale_price: number | null
}): number {
  if (!isShopSetId(product.id)) return 0
  const original = Number(fixedGiftIds.has(product.id) ? product.separate_total : product.original_price)
  const sale = Number(product.sale_price)
  if (!Number.isFinite(original) || !(sale > 0 && sale < original)) return 0
  return (Math.round(original * 100) - Math.round(sale * 100)) / 100
}

export function boxDescription(id:string, description?:string|null) {
  if (!GIFT_SET_IDS.has(id)) return description
  return description?.replace(/Ціна набору на 10% нижча, ніж при купівлі засобів окремо, а тканинну маску/gi,'Тканинну маску')
}
