import { GIFT_SET_IDS, giftSetSavings, separateTotal, setParts, portionSets, medicubeTrios } from '@/lib/giftSets'
import { listProducts } from '@/lib/productStore'
import { isPurchasable } from '@/lib/stock'
import GiftSelection from './GiftSelection'

const sets = Array.from(GIFT_SET_IDS)
const ids = Array.from(new Set(sets.concat(sets.flatMap(id => setParts(id) ?? []))))
const where = "is_active = 1 AND id IN (" + ids.map(id => "'" + id.replace(/'/g, "''") + "'").join(',') + ")"

// One selection spans several budgets, even when some of the sets sell out.
const groups = [
  [0,4,5,8], [1,3,6,9], [2,7,10],
]
const details: Record<string, string> = {
  'eonni-gift-kiss-and-glow': '2 маски та есенція для губ',
  'eonni-gift-five-days-of-beauty': '5 різних тканинних масок',
  'eonni-gift-five-nights': '5 масок, есенція для губ і 5 мармеладок з мелатоніном',
  'eonni-gift-dreamy-evening': '2 маски, есенція для губ і 5 мармеладок з мелатоніном',
  'eonni-gift-daily-balance': '2 маски, 10 стіків і 5 мармеладок з мелатоніном',
  'f23f0ef0-d677-462c-b87e-ccc504c7dfdb': 'Тонер, сироватка та крем',
  '907da5d6-7d50-4ae7-97ea-18dc3a2706f8': 'Догляд за волоссям із розмарином',
  'fc8dea72-1b64-42fb-8151-47dd71d0c890': 'Для сухої та зневодненої шкіри',
  '2fe3463d-4ee4-4c28-8945-a7e5239828af': 'З вітаміном С і коєвою кислотою',
  '7200c410-6a8f-4031-8700-fe1e6ec5cff2': 'Для догляду за розширеними порами',
  '15dc6bd3-d891-4d63-b042-d58a9ef0c16a': 'Для шкіри, схильної до висипань',
}

export default async function GiftBanner() {
  const products = await listProducts(where, ['id','name','sale_price','original_price','discount_amount','stock_quantity','is_active','coming_soon','image_url','image_path'], { cacheable: true })
    .catch(() => [])
  const cards = products.flatMap(p => {
    const image = p.image_path || p.image_url
    const price = Number(p.sale_price)
    if (!GIFT_SET_IDS.has(p.id) || !isPurchasable(p) || !(price > 0) || !image) return []
    const separate_total = separateTotal(p.id,products)
    const savings = giftSetSavings({ ...p, separate_total })
    const comparison = savings > 0 ? separate_total ?? p.original_price : null
    const title = p.name.match(/«([^»]+)»/)?.[1] || p.name.split(', ').slice(0,2).join(' ')
    const trio = medicubeTrios.get(p.id)
    const detail = trio ? trio + ' + маска в подарунок' : details[p.id]
    const discount = trio && savings > 0 ? Number(p.discount_amount) : 0
    return [{ id:p.id, image, price, comparison, savings, title, detail, discount, portion:portionSets.has(p.id) }]
  }).sort((a,b) => a.price - b.price)
  if (!cards.length) return null

  const count = Math.ceil(cards.length / 4)
  const picks = cards.length === 11 ? groups.map(group => group.map(i => cards[i]))
    : Array.from({length:count}, (_,i) => cards.filter((_,j) => j % count === i))
  return <GiftSelection picks={picks} minimum={cards[0].price} />
}
