/**
 * Пошук по каталогу.
 * 10.12.2026: інші форми слова («сироватку» → «сироватка»), українське написання
 * брендів («медікуб» → Medicube), «пади» → «педи».
 * 13.12.2026: слова в будь-якому порядку, дрібні помилки («сироватак», «кологен»),
 * кирилиця ↔ латиниця («пдрн» → PDRN, «krem» → крем) і запит, набраний в англійській
 * розкладці («rhtv» → «крем»). Кожне слово запиту має знайтися в тексті товару.
 */

const SYNONYMS: Array<[RegExp, string]> = [
  [/^пад(и|ів|ами|ах)?$/, 'педи'],
  [/^тонер-пад(и|ів|ами|ах)?$/, 'тонер-педи'],
  [/^(медікуб|медикуб|медікюб|медіккуб)\S*$/, 'medicube'],
  [/^(медіхіл|медихіл|медихил|медіхил)\S*$/, 'mediheal'],
  [/^(торіден|торриден|торрiден|торідень)\S*$/, 'torriden'],
  [/^(юнов|унове|юнове)\S*$/, 'unove'],
  [/^(лактофіт|лактофит)\S*$/, 'lactofit'],
]

// Закінчення від довших до коротших — відрізаємо одне.
const ENDINGS = [
  'ами', 'ями', 'ові', 'еві', 'ого', 'ему', 'ому', 'ими', 'іми', 'ної', 'ний', 'ній', 'ним',
  'их', 'іх', 'ах', 'ях', 'ом', 'ем', 'ою', 'ею', 'ий', 'ій', 'ої', 'ей', 'ів',
  'а', 'я', 'у', 'ю', 'и', 'і', 'е', 'о', 'ь',
]

// Службові слова не мусять збігатися дослівно («патчі під очі» → «…під очима»).
const STOP_WORDS = new Set(['для', 'під', 'на', 'з', 'із', 'зі', 'і', 'й', 'та', 'від', 'в', 'у', 'до', 'по', 'проти', 'and', 'for', 'with'])

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[’ʼ`]/g, "'")
    .replace(/ё/g, 'е')
    .replace(/ы/g, 'и')
    .replace(/э/g, 'е')
}

/** Текст → слова (без розділових знаків), для порівняння з помилками. */
function wordsOf(text: string): string[] {
  return text.split(/[^a-zа-яіїєґ0-9'+]+/).filter(Boolean)
}

function stem(word: string): string {
  if (!/[а-яіїєґ]/.test(word)) return word
  // Короткі слова: лише остання голосна («очі» → «оч» знаходить «очима»).
  if (word.length < 5) return word.length >= 3 && /[аяуюиіеоь]$/.test(word) ? word.slice(0, -1) : word
  for (const end of ENDINGS) {
    if (word.endsWith(end) && word.length - end.length >= 4) return word.slice(0, -end.length)
  }
  return word
}

// ── Кирилиця → латиниця (два варіанти: паспортний і «англійський на слух») ──
const CYR_LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ye', ж: 'zh', з: 'z', и: 'y', і: 'i',
  ї: 'yi', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
  ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ь: '', ю: 'yu', я: 'ya', "'": '',
}
// «медікуб» → medicub(e), «колаген» → colagen ≈ collagen, «гіалурон» → gialuron ≈ hyaluron
const CYR_LAT_EN: Record<string, string> = { ...CYR_LAT, г: 'g', к: 'c', и: 'i', х: 'h', ц: 'c', й: 'i', є: 'e', ї: 'i' }

function translit(word: string, table: Record<string, string>): string {
  let out = ''
  for (const ch of word) out += table[ch] ?? ch
  return out
}

// ── Латиниця → кирилиця ──
const LAT_CYR_PAIRS: Array<[string, string]> = [
  ['shch', 'щ'], ['zh', 'ж'], ['kh', 'х'], ['ts', 'ц'], ['ch', 'ч'], ['sh', 'ш'],
  ['yu', 'ю'], ['ya', 'я'], ['ye', 'є'], ['yi', 'ї'],
  ['a', 'а'], ['b', 'б'], ['c', 'к'], ['d', 'д'], ['e', 'е'], ['f', 'ф'], ['g', 'г'], ['h', 'х'],
  ['i', 'і'], ['j', 'й'], ['k', 'к'], ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'],
  ['q', 'к'], ['r', 'р'], ['s', 'с'], ['t', 'т'], ['u', 'у'], ['v', 'в'], ['w', 'в'], ['x', 'кс'],
  ['y', 'и'], ['z', 'з'],
]
function latToCyr(word: string): string {
  let out = ''
  let i = 0
  outer: while (i < word.length) {
    for (const [lat, cyr] of LAT_CYR_PAIRS) {
      if (word.startsWith(lat, i)) {
        out += cyr
        i += lat.length
        continue outer
      }
    }
    out += word[i]
    i++
  }
  return out
}

// ── Набрано не в тій розкладці: «rhtv» → «крем», «cthev» → «серум» ──
const EN_TO_UA_LAYOUT: Record<string, string> = {
  q: 'й', w: 'ц', e: 'у', r: 'к', t: 'е', y: 'н', u: 'г', i: 'ш', o: 'щ', p: 'з', '[': 'х', ']': 'ї',
  a: 'ф', s: 'і', d: 'в', f: 'а', g: 'п', h: 'р', j: 'о', k: 'л', l: 'д', ';': 'ж', "'": 'є',
  z: 'я', x: 'ч', c: 'с', v: 'м', b: 'и', n: 'т', m: 'ь', ',': 'б', '.': 'ю',
}
function fromWrongLayout(raw: string): string | null {
  const w = raw.toLowerCase()
  if (!/^[a-z[\];',.]+$/.test(w) || !/[a-z]/.test(w)) return null
  let out = ''
  for (const ch of w) out += EN_TO_UA_LAYOUT[ch] ?? ch
  return out
}

const hasCyr = (w: string) => /[а-яіїєґ]/.test(w)
const hasLat = (w: string) => /[a-z]/.test(w)

export type SearchTerm = {
  /** Усі написання одного слова запиту — досить, щоб знайшлося хоча б одне. */
  variants: string[]
}

function variantsFor(word: string): string[] {
  const out = new Set<string>()
  const add = (w: string) => {
    if (!w) return
    for (const [re, to] of SYNONYMS) if (re.test(w)) { out.add(to); return }
    out.add(stem(w))
  }
  add(word)
  if (hasCyr(word) && !hasLat(word)) {
    out.add(translit(word, CYR_LAT))
    out.add(translit(word, CYR_LAT_EN))
  } else if (hasLat(word) && !hasCyr(word) && !/\d/.test(word)) {
    add(latToCyr(word))
  }
  return Array.from(out).filter(Boolean)
}

/** Слова запиту, готові до порівняння. */
export function searchTerms(query: string): SearchTerm[] {
  const terms: SearchTerm[] = []
  for (const raw of query.trim().split(/\s+/)) {
    if (!raw) continue
    const norm = normalizeSearchText(raw)
    const parts = wordsOf(norm)
    const layout = fromWrongLayout(raw)
    if (parts.length === 0) continue
    // «Serum+Toner», «тонер-педи» тощо — кожна частина окремим словом.
    parts.forEach((w, idx) => {
      if (STOP_WORDS.has(w)) return
      const variants = variantsFor(w)
      // Розкладку пробуємо для всього слова цілком (там можуть бути «,» «.» «;»).
      if (layout && idx === 0) variantsFor(layout).forEach((v) => variants.push(v))
      // «тонер-педи» шукаємо і цілком.
      if (idx === 0 && parts.length > 1 && /-/.test(norm)) variants.push(norm)
      terms.push({ variants: Array.from(new Set(variants)) })
    })
  }
  return terms
}

/** Відстань Левенштейна з раннім виходом, коли вона вже більша за max. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      cur.push(v)
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

/**
 * Скільки помилок пробачаємо: коротким словам — жодної, довгим — до двох.
 * 15.12.2026: до 4 літер включно — без помилок (раніше «маск» ≈ «маса» з «масажер»).
 */
function allowedTypos(len: number): number {
  if (len < 5) return 0
  if (len < 8) return 1
  return 2
}

/** 2 — слово знайдено як є, 1 — знайдено з дрібною помилкою, 0 — не знайдено. */
function termScore(term: SearchTerm, text: string, words: string[]): number {
  for (const v of term.variants) if (text.includes(v)) return 2
  for (const v of term.variants) {
    const k = allowedTypos(v.length)
    if (k === 0 || /\d/.test(v)) continue
    for (const w of words) {
      if (w.length + k < v.length) continue
      // Перша літера має збігатися: інакше «педи» (pedi) ≈ «Medi» з Medicube/Mediheal,
      // і пошук «педи» видавав 130 товарів замість 20 (15.12.2026).
      if (w[0] !== v[0]) continue
      // Початок слова (основа без закінчення) або ціле слово.
      if (editDistance(v, w.slice(0, v.length), k) <= k) return 1
      if (editDistance(v, w, k) <= k) return 1
    }
  }
  return 0
}

export function matchesSearch(haystack: string, terms: SearchTerm[]): boolean {
  return searchScore(haystack, terms) > 0
}

/**
 * Наскільки товар підходить під запит: 0 — не підходить зовсім.
 * Точний збіг важить більше, ніж збіг із помилкою; збіг у назві — ще більше.
 */
export function searchScore(haystack: string, terms: SearchTerm[], name?: string | null): number {
  if (terms.length === 0) return 1
  const text = normalizeSearchText(haystack)
  const words = wordsOf(text)
  const nameText = name ? normalizeSearchText(name) : ''
  let score = 0
  for (const t of terms) {
    const s = termScore(t, text, words)
    if (s === 0) return 0
    score += s
    if (nameText && t.variants.some((v) => nameText.includes(v))) score += 1
  }
  return score
}
