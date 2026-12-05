/**
 * One place that turns the admin product form into a ProductRecord.
 *
 * Both "add product" and "edit product" use this, so the two screens can never
 * drift apart — previously the edit screen silently dropped a dozen fields.
 */
import type { ProductRecord } from '@/lib/productStore'
import { resolveComingSoon } from '@/lib/stock'

/**
 * Відсоток знижки на бейджі завжди рахується з цін, коли є закреслена ціна:
 * раніше його вписували вручну, і він розходився з реальною різницею цін
 * (напр. 790 замість 1000 показувало −10% замість −21%).
 */
function discountOf(formData: FormData): number | null {
  const sale = numberOf(formData, 'sale_price')
  const original = numberOf(formData, 'original_price')
  if (sale !== null && original !== null && original > sale && sale > 0) {
    return Math.round((1 - sale / original) * 100)
  }
  return numberOf(formData, 'discount_amount')
}

export type ProductFormOptions = {
  /** Existing record when editing — used for id/created_at and as fallback. */
  existing?: ProductRecord | null
  /** Gallery URLs in slot order (1-12). */
  gallery: (string | null)[]
  /** Product id to write. */
  id: string
}

function textOf(formData: FormData, key: string, max?: number): string | null {
  const raw = String(formData.get(key) ?? '').trim()
  if (!raw) return null
  return max ? raw.slice(0, max) : raw
}

function numberOf(formData: FormData, key: string): number | null {
  const raw = formData.get(key)
  if (raw === null || String(raw).trim() === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

function boolOf(formData: FormData, key: string): number {
  return formData.get(key) ? 1 : 0
}

/**
 * Build a complete product record from the form.
 *
 * Checkboxes only appear in the payload when ticked, so an unticked box means
 * 0 — that is intentional and matches how the form is rendered (every product
 * form always renders all three flags).
 */
export function productFromForm(
  formData: FormData,
  { existing, gallery, id }: ProductFormOptions
): ProductRecord {
  const now = new Date().toISOString()
  const stockQuantity = numberOf(formData, 'stock_quantity')

  return {
    id,
    name: String(formData.get('name') ?? '').trim(),

    image_url: gallery[0] ?? null,
    image_path: null,
    image_url_2: gallery[1] ?? null,
    image_url_3: gallery[2] ?? null,
    image_url_4: gallery[3] ?? null,
    image_url_5: gallery[4] ?? null,
    image_url_6: gallery[5] ?? null,
    image_url_7: gallery[6] ?? null,
    image_url_8: gallery[7] ?? null,
    image_url_9: gallery[8] ?? null,
    image_url_10: gallery[9] ?? null,
    image_url_11: gallery[10] ?? null,
    image_url_12: gallery[11] ?? null,

    short_description: textOf(formData, 'short_description', 300),
    long_description: textOf(formData, 'long_description', 8000),

    supplier: textOf(formData, 'supplier', 80),
    cost_price: numberOf(formData, 'cost_price'),
    sale_price: numberOf(formData, 'sale_price'),
    original_price: numberOf(formData, 'original_price'),
    discount_amount: discountOf(formData),
    stock_quantity: stockQuantity,

    category: textOf(formData, 'category', 80),
    subcategory: textOf(formData, 'subcategory', 80),
    subcategory_2: textOf(formData, 'subcategory_2', 80),
    subcategory_3: textOf(formData, 'subcategory_3', 80),
    subcategory_4: textOf(formData, 'subcategory_4', 80),
    subcategory_5: textOf(formData, 'subcategory_5', 80),
    subcategory_6: textOf(formData, 'subcategory_6', 80),
    subcategory_7: textOf(formData, 'subcategory_7', 80),
    weight_grams: numberOf(formData, 'weight_grams'),
    tags: textOf(formData, 'tags', 400),
    sku: textOf(formData, 'sku', 40),
    barcode: textOf(formData, 'barcode', 40),
    brand: textOf(formData, 'brand', 80),

    volume_options: textOf(formData, 'volume_options', 200),
    rating: numberOf(formData, 'rating'),
    review_count: numberOf(formData, 'review_count'),

    age_group: textOf(formData, 'age_group', 40),
    ingredients: textOf(formData, 'ingredients', 4000),
    skin_type: textOf(formData, 'skin_type', 100),
    series: textOf(formData, 'series', 100),
    classification: textOf(formData, 'classification', 100),

    usage_instructions: textOf(formData, 'usage_instructions', 4000),
    clinical_proof: textOf(formData, 'clinical_proof', 4000),
    solves_problems: textOf(formData, 'solves_problems', 4000),
    key_ingredients: textOf(formData, 'key_ingredients', 4000),
    fit_skin: textOf(formData, 'fit_skin', 2000),
    compatibility: textOf(formData, 'compatibility', 4000),

    is_active: boolOf(formData, 'is_active'),
    is_new: boolOf(formData, 'is_new'),
    is_exclusive: boolOf(formData, 'is_exclusive'),
    // Out of stock always means "Скоро в наявності" — see resolveComingSoon().
    coming_soon: resolveComingSoon(stockQuantity, boolOf(formData, 'coming_soon')),

    created_at: existing?.created_at ?? now,
    updated_at: now,
  }
}
