import { GIFT_SET_IDS } from './giftSets'
import { productSearchMetadata } from './productSearchMetadata'

type Item = { name: string; category: string | null; subcategory: string | null; id: string }
export const serumAndPadsId = 'medicube-pdrn-pink-collagen-bubble-serum-148'
export function shopSet(p: Item) {
  return GIFT_SET_IDS.has(p.id) || p.id === serumAndPadsId
}

// Most specific model first. Keep the original commercial name, pack and colour.
const kinds: [RegExp, string][] = [
  [/booster pro/i, 'Косметологічний пристрій'],
  [/s\.o\.s invisible/i, 'Гідроколоїдні патчі'],
  [/jelly brush/i, 'Лопатка для масок'], [/multi pore brush/i, 'Пензель для масок'],
  [/sponge/i, 'Спонж для вмивання'], [/cotton pads/i, 'Ватні диски'],
  [/shower towel/i, 'Рушник для душу'], [/booster gel/i, 'Гель-провідник'],
  [/hair mask|deep damage treatment/i, 'Маска для волосся'],
  [/shampoo/i, 'Шампунь'], [/conditioner/i, 'Кондиціонер для волосся'],
  [/scalp serum/i, 'Сироватка для шкіри голови'], [/water essence mist/i, 'Міст для волосся'],
  [/silk oil/i, 'Олійна есенція для волосся'], [/hand wash/i, 'Мило для рук'],
  [/hand cream/i, 'Крем для рук'], [/body lotion/i, 'Лосьйон для тіла'],
  [/body peel/i, 'Пілінг для тіла'], [/lip essence/i, 'Есенція для губ'],
  [/lip sleeping mask/i, 'Нічна маска для губ'], [/neck wrinkle/i, 'Крем для шиї'],
  [/eye cream/i, 'Крем для шкіри навколо очей'], [/eye gel serum/i, 'Гель-сироватка для повік'],
  [/eye patch|capsule patch (retinol|vitamin)/i, 'Патчі під очі'], [/patch/i, 'Патчі'],
  [/sunscreen stick/i, 'Сонцезахисний стік'], [/sun serum/i, 'Сонцезахисна сироватка'],
  [/sun cream/i, 'Сонцезахисний крем'], [/mud mask/i, 'Глиняна маска'],
  [/night wrapping/i, 'Нічна маска-плівка'], [/wrapping mask/i, 'Маска-плівка'],
  [/gel mask/i, 'Гідрогелева маска'], [/daily quick mask/i, 'Тканинні маски'],
  [/serum mask|ampoule mask|centellaca mask|collagen lifting mask/i, 'Тканинна маска'],
  [/mask/i, 'Маска для обличчя'], [/keratin pad/i, 'Гомаж-пед'],
  [/peeling pad/i, 'Пілінг-педи'], [/pad\b/i, 'Тонер-педи'],
  [/cleansing oil/i, 'Гідрофільна олія'], [/gel cleanser/i, 'Гель для вмивання'],
  [/cleanser|cleansing foam/i, 'Пінка для вмивання'], [/acid peel/i, 'Пілінг'],
  [/toner/i, 'Тонер'], [/multi balm/i, 'Мультибальзам'],
  [/capsule cream/i, 'Капсульний крем'], [/jelly cream/i, 'Желе-крем'],
  [/cream/i, 'Крем для обличчя'], [/mist serum/i, 'Міст-сироватка'],
  [/serum|exosome shot/i, 'Сироватка'], [/ampoule/i, 'Ампула для обличчя'],
  [/essence/i, 'Есенція'], [/probiotic/i, 'Пробіотик'],
  [/rejuglow/i, 'Порошкові стіки'], [/salmon dna collagen/i, 'Розчинні плівки'], [/collagen|rejuglow/i, 'Колаген'],
]
function kind(p: Item) {
  if (shopSet(p)) return 'Набори'
  const model = p.name.split(', ')[1] || ''
  return kinds.find(([pattern]) => pattern.test(model))?.[1]
}

export function merchantType(p: Item): string {
  const root = p.category === 'Тестери, мініатюри та аксесуари' ? 'Обличчя' : p.category
  const leaf = kind(p)
  return [root, p.subcategory, leaf].filter((v, i, a) => v && a.indexOf(v) === i).join(' > ') || 'Корейська косметика'
}

// Reorder existing catalogue fields instead of truncating the pack size off a long H1.
export function listingTitle(p: Item): string {
  const base = productSearchMetadata(p.name, '').title
  if (p.id === serumAndPadsId) return 'Набір Medicube PDRN Pink Collagen Bubble Serum + Gel Toner Pad'
  if (shopSet(p)) return p.name.startsWith('Подарунковий набір') ? p.name.split(' + ')[0] : base
  const label = kind(p)
  if (!label) return base
  if (/ — /.test(base) && !/Booster Pro|Red Centellaca Mask/i.test(base)) return base
  const model = base.replace(/ — [а-яіїєґ].*$/i, m => /^ — (рожевий|жовтий|чорний|білий|сірий)$/i.test(m) ? m : '')
  const pack = /Deep Vita C Ampoule Mask|Zero Pore One Day Peptide Serum Mask/i.test(model)
    ? ', 24 г, 1 шт.' : /Red Centellaca Mask/i.test(model) ? ', 25 г, 1 шт.'
      : /^BioHeal BOH Probioderm Collagen Essence Sun Cream.*[+]$/.test(model) ? ', 50 мл'
        : model === 'VT Cosmetics PDRN Essence 100' ? ', 30 мл' : ''
  return label + ' ' + model + pack
}
