// Match the commercial name within one brand, never ingredients, tags or descriptions.
// Specific families precede broader ones. A card has only one home in the selector.
type Line = [id: string, name: string, pattern: RegExp]
const families: Record<string, Line[]> = {
  medicube: [
    ['kojic-acid', 'Kojic Acid Turmeric', /kojic acid turmeric/i],
    ['booster-pro', 'AGE-R Booster Pro', /booster pro/i],
    ['pdrn-pink', 'PDRN Pink', /pdrn pink/i],
    ['zero-pore', 'Zero Pore', /zero pore/i],
    ['deep-vita-c', 'Deep Vita C', /deep vita c/i],
    ['red', 'Red', /\bred\b/i],
    ['triple-collagen', 'Triple Collagen', /triple collagen/i],
    ['rosemary-pdrn', 'Rosemary PDRN', /rosemary pdrn/i],
    ['pdrn', 'PDRN', /\bpdrn\b/i],
    ['salmon-dna', 'Salmon DNA', /salmon dna/i],
    ['collagen', 'Collagen', /\bcollagen\b/i],
    ['egf-nad', 'EGF NAD+', /egf nad/i],
    ['glutathione-glow', 'AGE-R Glutathione Glow', /age-r glutathione glow/i],
    ['pro-glutathione', 'Pro Glutathione Glow', /pro glutathione glow/i],
    ['deep-vita-a', 'Deep Vita A', /deep vita a/i],
    ['txa-niacinamide', 'TXA Niacinamide', /txa niacinamide/i],
    ['exosome-cica', 'Exosome Cica', /exosome cica/i],
    ['one-day-exosome', 'One Day Exosome Shot', /one day exosome/i],
    ['hyaluronic', 'Hyaluronic', /hyaluronic/i],
    ['super-cica', 'Super Cica', /super cica/i],
    ['deep-peptide', 'Deep Peptide', /deep (lifting )?peptide/i],
    ['zero', 'Zero', /\bzero\b/i],
    ['sos', 'S.O.S', /s\.o\.s/i],
    ['hypochlorous', 'Hypochlorous Acid', /hypochlorous/i],
    ['accessories', 'Аксесуари', /brush|sponge|shower towel|cotton pads/i],
  ],
  mediheal: [
    ['teatree','Teatree', /teatree/i],
    ['phyto-enzyme','Phyto-Enzyme', /phyto-enzyme/i],
    ['collagen-capsule','Collagen Capsule', /collagen capsule/i],
    ['collagen-ampoule','Collagen Ampoule', /collagen ampoule/i],
    ['pdrn','PDRN Lifting', /pdrn lifting/i],
    ['hyaluronate','Hyaluronate', /hyaluronate/i],
    ['madecassoside','Madecassoside', /madecassoside/i],
    ['vitamin-c','Vitamin C', /vitamin c/i],
  ],
  torriden: [
    ['dive-in','DIVE-IN', /dive-in/i], ['solid-in','SOLID-IN', /solid-in/i],
    ['cellmazing','CELLMAZING', /cellmazing/i],
  ],
  unove: [
    ['deep-damage','Deep Damage', /deep damage/i],
    ['frizz-calming','Frizz-Calming Sleek', /frizz.calming/i],
    ['silk-oil','Silk Oil', /silk oil/i],
    ['water-essence','Water Essence', /water essence/i],
    ['glow-hand','Glow Hand', /glow hand/i],
  ],
  'boh-bioheal': [
    ['collagen-remodeling','Probioderm Collagen Remodeling', /collagen remodeling/i],
    ['collagen-essence','Probioderm Collagen Essence', /collagen essence/i],
  ],
  lactofit: [['gold','Gold', /gold/i], ['liver-care','Liver Care', /liver care/i]],
  'vt-cosmetics': [['pdrn','PDRN', /pdrn/i]],
  'cj-wellcare': [['melamate','MelaMate', /melamate/i]],
  'bb-lab': [['white-collagen','White Collagen', /white collagen/i]],
  vitahalo: [['pomegranate-collagen','Pomegranate Collagen', /pomegranate collagen/i]],
  skinfood: [['berry','Berry', /berry/i]],
  innerlab: [['rejuglow','RejuGlow', /rejuglow/i]],
}

export function productLine(slug: string, name: string) {
  const title = name.replace(/^.*?(?:medicube|mediheal|unove|torriden|lactofit|vitahalo|vt cosmetics|bioheal boh|cj wellcare|innerlab|bb lab|skinfood),?\s+/i, '').split(',')[0]
    .replace(/[‐‑–]/g, '-').replace(/\s+/g, ' ')
  const match = families[slug]?.find(([, , re]) => re.test(title))
  return match && { id: match[0], name: match[1] }
}

export function availableLines(slug: string, products: {name:string}[]) {
  const counts = new Map<string, number>()
  for (const p of products) {
    const line = productLine(slug, p.name)
    if (line) counts.set(line.id, (counts.get(line.id) || 0) + 1)
  }
  return (families[slug] || []).flatMap(([id, name]) => {
    const count = counts.get(id)
    return count ? [{ id, name, count }] : []
  })
}

export function lineHref(slug:string, id:string) {
  return '/brands/' + slug + '?series=' + encodeURIComponent(id)
}
