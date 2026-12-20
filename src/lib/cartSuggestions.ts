// Only reviewed product families can trigger an offer. Do not infer a skin
// condition from ingredient lists, unrelated descriptions or browsing history.
export const MAX_ADD_ON = 350

const themes = {
  calm: 'Для заспокоєння шкіри',
  pores: 'Догляд за порами',
  hydrate: 'Для зволоження',
  firm: 'Для пружності шкіри',
  tone: 'Для рівного тону',
}
type Theme = keyof typeof themes

// Exact titles prevent a new product, set or travel version from silently
// becoming a recommendation because it happens to mention an ingredient.
const choices: Record<Theme, string[]> = {
  calm: ['Medicube Red Centellaca Mask'],
  pores: ['Medicube Zero Pore Cooling Mask'],
  hydrate: ['Medicube Hyaluronic Multi Peptide Serum Mask'],
  firm: [
    'Medicube Collagen Lifting Mask', 'Medicube PDRN Pink Peptide Serum Mask',
    'Torriden Cellmazing Firming Patch', 'Medicube PDRN Pink Collagen Gel Mask',
    'Medicube EGF NAD Firming Gel Mask', 'BioHeal BOH Probioderm Collagen Remodeling Serum Gel Mask',
    'Medicube PDRN Pink Tension Up Mask',
  ],
  tone: [
    'Medicube Deep Vita C Ampoule Mask', 'Medicube Deep Vita C Glutathione Brightening Mask',
    'Torriden Cellmazing Brightening Capsule Patch',
  ],
}

export function shortTitle(name: string) {
  return name.split(',').slice(0, 2).map(part => part.trim()).join(' ').replace(/\s+/g, ' ')
}

function themeOf(name: string): Theme | null {
  const title = shortTitle(name)
  if (/\b(body|hair|scalp|shampoo|brush|lip|device|booster pro|neck)\b/i.test(title)) return null
  // An explicit blemish-care indication takes priority over any line name.
  // "постакне" by itself can also describe a dark-spot product.
  if (/(?:^|[^а-яіїєґ])(?:анти)?акне|висипан|\bacne\b/i.test(name)) {
    return /^(?:Medicube |Torriden |(?:100\+100 педів )?Mediheal )/.test(title) ? 'calm' : null
  }
  for (const theme of Object.keys(choices) as Theme[]) {
    if (choices[theme].includes(title)) return theme
  }
  if (/^(Medicube (Red |S\.O\.S Invisible Patch|Exosome Cica |Super Cica |PDRN Pink Cica )|(?:100\+100 педів )?Mediheal (Teatree |Madecassoside ))/i.test(title)) return 'calm'
  if (/^Medicube Zero (Pore |Foam Cleanser)/i.test(title)) return 'pores'
  if (/^(Torriden Dive-In |Medicube (Hyaluronic |PDRN Pink Hyaluronic |PDRN Hydrating )|(?:100\+100 педів )?Mediheal Hyaluronate )/i.test(title)) return 'hydrate'
  if (/^(Medicube (Triple Collagen |Collagen |PDRN Pink (Collagen |Peptide |Tension )|EGF NAD |Deep Lifting Peptide )|(?:100\+100 педів )?Mediheal (Collagen |PDRN Lifting )|BioHeal BOH Probioderm Collagen )/i.test(title)) return 'firm'
  if (/^(Medicube (Kojic Acid Turmeric |Deep Vita C |TXA Niacinamide |AGE-R Glutathione )|(?:100\+100 педів )?Mediheal Vitamin C )/i.test(title)) return 'tone'
  return null
}

export function cartTheme(names: string[]) {
  const signals = new Set(names.map(themeOf))
  if (!signals.size || signals.has(null)) return null
  // A neutral hydration step can accompany a specific routine. Never bridge
  // conflicting goals (e.g. blemishes + pigmentation) with a generic upsell.
  if (signals.size > 1) signals.delete('hydrate')
  if (signals.has('calm') && signals.has('pores')) signals.delete('pores')
  if (signals.size !== 1) return null
  const theme = Array.from(signals)[0]
  return theme && { label: themes[theme], titles: choices[theme] }
}

export type AddOn = { id: string; title: string; price: number; image: string }

export function isReviewedAddOn(title: string) {
  return Object.values(choices).some(entries => entries.includes(title))
}

export function pickAddOn(
  options: AddOn[], titles: string[], basket: {id: string; name: string}[], gap: number,
) {
  if (!(gap > 0 && gap <= MAX_ADD_ON)) return null
  const fits = options.filter(o => o.price >= gap && o.price <= MAX_ADD_ON &&
    titles.includes(o.title) && !basket.some(p => p.id === o.id || shortTitle(p.name) === o.title))
  return fits.sort((a,b) => a.price - b.price || titles.indexOf(a.title) - titles.indexOf(b.title))[0] ?? null
}
