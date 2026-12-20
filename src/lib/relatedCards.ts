import { listProducts } from './productStore'
import { canRecommend } from './miniatures'
import { isPurchasable } from './stock'
import { GIFT_SET_IDS } from './giftSets'

// Only public, curated product IDs. Prices, pictures and availability come from the catalogue.
const groups = [
  [
    'medicube-age-r-booster-pro-косметологічн-105',
    'medicube-age-r-booster-pro-x2-pink-мульт-104',
    'medicube-age-r-booster-pro-x2-zo-friends-103',
    'medicube-age-r-booster-pro-косметологічн-106'
  ],
  [
    'mediheal-hyaluronate-toner-pad-тонер-пад-111',
    'mediheal-madecassoside-blemish-pad-заспо-112',
    'mediheal-teatree-trouble-pad-тонер-пади--114'
  ],
  [
    'mediheal-collagen-ampoule-pad-антивікові-109',
    'mediheal-pdrn-lifting-pad-ліфтинг-пади-з-113',
    'mediheal-hyaluronate-toner-pad-тонер-пад-111'
  ],
  [
    'mediheal-retinol-collagen-eye-patch-гідр-116',
    'mediheal-collagen-capsule-patch-vitamin--117'
  ],
  [
    'medicube-jelly-brush-силіконова-лопатка--93',
    'medicube-multi-pore-brush-face-mask-appl-56'
  ],
  [
    'medicube-jelly-brush-силіконова-лопатка--93',
    'medicube-collagen-milk-toning-wrapping-m-74',
    'medicube-collagen-night-wrapping-mask-ні-49',
    'medicube-pdrn-pink-caffeine-night-wrappi-20'
  ],
  [
    '0ab102c6-8ae2-4d5b-b846-966a1b449975',
    'medicube-age-r-glutathione-glow-serum-ан-23'
  ],
  [
    'ab000ee4-8846-4f04-bd73-33216cf588e8',
    '6c821cf7-c668-4c79-a956-3a327219985b',
    'medicube-deep-lifting-peptide-eye-cream--17'
  ],
  [
    'ab000ee4-8846-4f04-bd73-33216cf588e8',
    'medicube-collagen-glow-booster-milk-seru-67',
    'medicube-triple-collagen-serum-сироватка-75'
  ],
  [
    'medicube-kojic-acid-turmeric-pad-пади-з--81',
    'medicube-kojic-acid-turmeric-resurfacing-87',
    'medicube-kojic-acid-turmeric-vita-capsul-84',
    'medicube-vita-eye-gel-serum-гель-сироват-89'
  ],
  [
    'medicube-kojic-acid-turmeric-night-wrapp-82',
    'medicube-kojic-acid-turmeric-toning-clea-88',
    'medicube-kojic-acid-turmeric-vita-capsul-84',
    'medicube-kojic-acid-turmeric-vita-jelly--86'
  ],
  [
    'medicube-pdrn-pink-collagen-volume-multi-100',
    'medicube-pdrn-pink-collagen-bubble-serum-73',
    'medicube-pdrn-pink-collagen-capsule-crea-0',
    'medicube-pdrn-pink-collagen-glow-jelly-s-51'
  ],
  [
    'c4c01cd1-cff1-49dc-b98d-01fea1f5d274',
    'medicube-pdrn-pink-tension-up-mask-pdrn--5',
    'medicube-pdrn-pink-vita-coating-mask-тка-91',
    'medicube-pdrn-pink-collagen-gel-mask-pdr-4'
  ],
  [
    'medicube-red-centella-mask-заспокійлива--90',
    'medicube-exosome-cica-calming-pad-заспок-9',
    'medicube-super-cica-daily-quick-mask-екс-27',
    'medicube-exosome-cica-cream-відновлюваль-10'
  ],
  [
    'medicube-pdrn-pink-collagen-bubble-serum-73',
    'medicube-pdrn-pink-collagen-toning-gel-t-6',
    'medicube-pdrn-pink-collagen-bubble-serum-148'
  ],
  [
    'medicube-rosemary-pdrn-cooling-thickenin-95',
    'medicube-rosemary-pdrn-hair-scalp-condit-96',
    'medicube-rosemary-pdrn-scalp-serum-сиров-97'
  ],
  [
    'unove-deep-damage-repair-hair-mask-tende-125',
    'unove-deep-damage-repair-shampoo-шампунь-128',
    'unove-silk-oil-essence-warm-petals-олійн-131',
    'unove-water-essence-mist-двофазний-міст--127'
  ],
  [
    'unove-water-essence-mist-двофазний-міст--126',
    'unove-water-essence-mist-двофазний-міст--127',
    'unove-deep-damage-repair-hair-mask-tende-125'
  ],
  [
    'medicube-ultra-light-pdrn-pink-peptide-a-22',
    'medicube-ultra-light-pdrn-pink-peptide-a-21',
    'medicube-pdrn-pink-peptide-serum-сироват-37'
  ],
  [
    '594b717f-2ca9-44e9-b65b-c885bacdfee9',
    'medicube-deep-vita-c-daily-quick-mask-зв-44',
    'medicube-deep-vita-c-glutathione-brighte-85',
    'medicube-deep-vita-c-capsule-cream-капсу-69'
  ],
  [
    'medicube-deep-vita-c-pad-тонер-пади-з-ві-53',
    'medicube-deep-vita-c-capsule-cream-капсу-69',
    'medicube-deep-vita-c-capsule-serum-капсу-14'
  ],
  [
    'medicube-red-succinic-acid-peel-пілінг-с-12',
    'medicube-red-succinic-acid-peeling-pad-п-70',
    'medicube-red-succinic-acid-serum-сироват-57'
  ],
  [
    'medicube-pdrn-hydrating-gel-cleanser-гел-47',
    'medicube-pdrn-pink-cica-soothing-toner-з-16',
    'medicube-pdrn-pink-niacinamide-milky-ton-2'
  ],
  [
    'medicube-zero-pore-pad-2-0-двосторонні-т-45',
    '4cc8ea60-e973-49af-99c9-69f10f95947c',
    'medicube-zero-pore-toner-тонер-з-aha-bha-35'
  ],
  [
    'medicube-zero-keratin-pad-ферментні-пад--76',
    'medicube-zero-pore-cooling-mask-зеро-пор-19',
    '1d784a1a-8926-4237-bf5b-cbc4fd8b5927'
  ],
  [
    'medicube-hyaluronic-moisturizing-capsule-30',
    'medicube-hyaluronic-ceramide-jelly-cream-29',
    'medicube-hyaluronic-multi-peptide-serum--18'
  ],
  [
    'medicube-one-day-exosome-shot-2000-сиров-32',
    'medicube-pdrn-pink-collagen-exosome-shot-65',
    'medicube-pdrn-pink-collagen-exosome-shot-7'
  ],
  [
    '6a110a83-49c2-47b2-a19d-c7d038c4a7b2',
    '956efebf-bdd8-45f4-9a27-5ac72996efe4'
  ],
  [
    'torriden-cellmazing-lip-essence-есенція--122',
    'torriden-solid-in-ceramide-lip-essence-е-123'
  ],
  [
    'torriden-dive-in-low-molecular-hyaluroni-120',
    'torriden-dive-in-low-molecular-hyaluroni-121',
    'torriden-dive-in-low-molecular-hyaluroni-119'
  ]
]
const fullSizes = new Map([
  ['medicube-pdrn-pink-hyaluronic-moisturizi-92', 'medicube-pdrn-pink-hyaluronic-moisturizi-52'],
  ['medicube-zero-pore-one-day-cream-крем-дл-94', 'medicube-zero-pore-one-day-cream-крем-дл-55'],
  ['medicube-deep-vita-c-pad-тонер-пади-з-ві-80', 'medicube-deep-vita-c-pad-тонер-пади-з-ві-53'],
  ['medicube-exosome-cica-calming-pad-заспок-79', 'medicube-exosome-cica-calming-pad-заспок-9'],
  ['medicube-red-succinic-acid-peeling-pad-п-78', 'medicube-red-succinic-acid-peeling-pad-п-70'],
  ['medicube-zero-pore-pad-2-0-тонер-пади-з--77', 'medicube-zero-pore-pad-2-0-двосторонні-т-45'],
  ['unove-deep-damage-treatment-ex-незмивний-129', 'unove-deep-damage-repair-hair-mask-tende-125'],
])

export async function relatedCards(productId: string) {
  const ids = new Set(groups.filter(group => group.includes(productId)).flat())
  const standard = fullSizes.get(productId)
  if (standard) ids.add(standard)
  ids.delete(productId)
  if (!ids.size) return []
  // Values selected exclusively from the constants above, never the incoming slug.
  const filter = Array.from(ids, id => "'" + id.replace(/'/g, "''") + "'").join(',')
  const rows = await listProducts("is_active = 1 AND id IN (" + filter + ")", [
    'id', 'name', 'sale_price', 'original_price', 'discount_amount', 'image_url',
    'image_path', 'is_new', 'stock_quantity', 'coming_soon',
  ])
  return rows.filter(p => isPurchasable(p) && p.sale_price && canRecommend(p) && !GIFT_SET_IDS.has(p.id))
    .map(p => ({
      id: p.id, name: p.name, sale_price: p.sale_price, original_price: p.original_price,
      discount_amount: p.discount_amount, image_url: p.image_url, image_path: p.image_path,
      is_new: p.is_new, stock_quantity: p.stock_quantity, coming_soon: p.coming_soon,
    }))
}
