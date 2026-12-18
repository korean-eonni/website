/**
 * «Подарункові набори» — набори зі знижкою (погоджено власницею 09.12.2026).
 * Показуються ЛИШЕ у вкладках /catalog?sets=1 і «Знижки» /catalog?sale=true (з 16.12.2026) (кнопка «Подарункові набори» на
 * постері з потягом). У звичайному каталозі, пошуку, брендах, каруселях
 * головної, «схожих товарах» і skin-test їх немає. Сторінка самого товару,
 * кошик і список бажань працюють як завжди.
 */
export const GIFT_SET_IDS: ReadonlySet<string> = new Set([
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

// Full sizes listed in the box description. Free masks are excluded.
export const BOX_ITEMS: Record<string, string[]> = {
  'fc8dea72-1b64-42fb-8151-47dd71d0c890': [
    'medicube-pdrn-pink-niacinamide-whip-clea-1',
    'medicube-pdrn-pink-niacinamide-milky-ton-2',
    'medicube-hyaluronic-multi-peptide-serum--18',
    'medicube-hyaluronic-moisturizing-capsule-30',
  ],
  '7200c410-6a8f-4031-8700-fe1e6ec5cff2': [
    'medicube-zero-foam-cleanser-пінка-для-гл-28',
    'medicube-zero-pore-toner-тонер-з-aha-bha-35',
    'medicube-zero-pore-serum-2-0-сироватка-д-54',
    'medicube-zero-pore-cream-2-0-зволожуючий-68',
  ],
  '15dc6bd3-d891-4d63-b042-d58a9ef0c16a': [
    'medicube-red-foam-cleanser-пінка-для-вми-63',
    'medicube-red-succinic-acid-peeling-pad-п-70',
    'medicube-red-succinic-acid-serum-сироват-57',
    'medicube-red-erasing-cream-захисний-крем-13',
  ],
  '2fe3463d-4ee4-4c28-8945-a7e5239828af': [
    'medicube-kojic-acid-turmeric-toning-clea-88',
    'medicube-deep-vita-c-pad-тонер-пади-з-ві-53',
    'medicube-deep-vita-c-capsule-serum-капсу-14',
    'medicube-kojic-acid-turmeric-vita-capsul-84',
  ],
}

export function separatePrice(id:string, products: {id:string; sale_price:number|null}[]) {
  const ids = Object.prototype.hasOwnProperty.call(BOX_ITEMS,id) ? BOX_ITEMS[id] : []
  const prices = ids.map(sku => Number(products.find(p => p.id === sku)?.sale_price))
  return prices.every(p => p > 0) ? prices.reduce((a,b) => a+b,0) : 0
}

export function boxDescription(id:string, description?:string|null) {
  if (!Object.prototype.hasOwnProperty.call(BOX_ITEMS,id)) return description
  return description?.replace(/Ціна набору на 10% нижча, ніж при купівлі засобів окремо, а тканинну маску/gi,'Тканинну маску')
}
