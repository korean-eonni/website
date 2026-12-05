/**
 * Субкатегорії товару: основна + додаткові 2–7. Товар показується в каталозі
 * в кожній із них. Щоб додати ще слоти — допиши ключ сюди і колонку в
 * ensurePostgresSchema (productStore.ts).
 */
export const SUBCATEGORY_KEYS = [
  'subcategory',
  'subcategory_2',
  'subcategory_3',
  'subcategory_4',
  'subcategory_5',
  'subcategory_6',
  'subcategory_7',
] as const

export type SubcategoryKey = (typeof SUBCATEGORY_KEYS)[number]

export type WithSubcategories = Partial<Record<SubcategoryKey, string | null>>

/** Усі заповнені субкатегорії товару, без повторів. */
export function subcategoriesOf(p: WithSubcategories): string[] {
  const out: string[] = []
  for (const k of SUBCATEGORY_KEYS) {
    const v = (p[k] ?? '').trim()
    if (v && !out.includes(v)) out.push(v)
  }
  return out
}
