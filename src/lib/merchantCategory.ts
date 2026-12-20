import { shopSet } from './merchantListing'

// https://www.google.com/basepages/producttype/taxonomy-with-ids.en-US.txt
// Avoid assigning cosmetics to food, tools and other unrelated products.
export function merchantCategory(p: {
  id: string
  category: string | null
  subcategory: string | null
  name: string
}): number | undefined {
  if (shopSet(p)) return /Rosemary PDRN/i.test(p.name) ? 8452 : 6069
  switch (p.category) {
    case 'Health & Care':
      // Only the known ingestible products. Do not classify future health items by default.
      return /collagen|колаген|melamate|lactofit|rejuglow/i.test(p.name) ? 525 : undefined
    case 'Косметичні девайси':
      if (p.subcategory === 'Гель-провідник') return 567
      return /booster pro/i.test(p.name) ? 2958 : undefined
    case 'Волосся':
      if (/shampoo/i.test(p.name)) return 543615
      if (/conditioner/i.test(p.name)) return 543616
      return 486
    case 'Тіло':
      if (/body peel/i.test(p.name)) return 6262
      if (/shower towel/i.test(p.name)) return 576
      if (/hand wash/i.test(p.name)) return 3208
      if (/cream|lotion/i.test(p.name)) return 2592
      return 567
    case 'Обличчя':
      if (/s\.o\.s invisible patch/i.test(p.name)) return 481
      switch (p.subcategory) {
        case 'Ексфоліація': return 6262
        case 'Педи': return /peeling/i.test(p.name) ? 6262 : 5976
        case 'SPF': return 2844
        case 'Креми': return 2592
        case 'Догляд за губами': return 482
        case 'Очищення та демакіяж': return 2526
        case 'Тонери': return 543658
        case 'Маски': return 6262
        default: return 567
      }
    case 'Тестери, мініатюри та аксесуари':
      if (/cotton pads/i.test(p.name)) return 2958
      if (/cream/i.test(p.name)) return 2592
      if (/peeling pad/i.test(p.name)) return 6262
      if (/pad\b/i.test(p.name)) return 5976
      if (/brush|sponge/i.test(p.name)) return 2958
      if (/serum|toner/i.test(p.name)) return 567
  }
  // Leave uncertain cases to Google's automatic categorisation.
}
