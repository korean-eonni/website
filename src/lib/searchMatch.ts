/**
 * Пошук по каталогу (10.12.2026): розуміє інші форми слова («сироватку» →
 * «сироватка»), українське написання брендів («медікуб» → Medicube) і
 * «пади» → «педи». Кожне слово запиту має знайтися в тексті товару.
 */

const SYNONYMS: Array<[RegExp, string]> = [
  [/^пад(и|ів|ами|ах)?$/, 'педи'],
  [/^тонер-пад(и|ів|ами|ах)?$/, 'тонер-педи'],
  [/^(медікуб|медикуб|медікюб)\S*$/, 'medicube'],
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

export function normalizeSearchText(text: string): string {
  return text.toLowerCase().replace(/[’ʼ`]/g, "'").replace(/ё/g, 'е')
}

// Службові слова не мусять збігатися дослівно («патчі під очі» → «…під очима»).
const STOP_WORDS = new Set(['для', 'під', 'на', 'з', 'із', 'зі', 'і', 'й', 'та', 'від', 'в', 'у', 'до', 'по', 'проти'])

function stem(word: string): string {
  if (!/[а-яіїєґ]/.test(word)) return word
  // Короткі слова: лише остання голосна («очі» → «оч» знаходить «очима»).
  if (word.length < 5) return word.length >= 3 && /[аяуюиіеоь]$/.test(word) ? word.slice(0, -1) : word
  for (const end of ENDINGS) {
    if (word.endsWith(end) && word.length - end.length >= 4) return word.slice(0, -end.length)
  }
  return word
}

/** Слова запиту, готові до порівняння. */
export function searchTerms(query: string): string[] {
  return normalizeSearchText(query)
    .split(/\s+/)
    .filter((w) => w && !STOP_WORDS.has(w))
    .map((w) => {
      for (const [re, to] of SYNONYMS) if (re.test(w)) return to
      return stem(w)
    })
}

export function matchesSearch(haystack: string, terms: string[]): boolean {
  const text = normalizeSearchText(haystack)
  return terms.every((t) => text.includes(t))
}
