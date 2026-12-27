import { sql, type VercelPoolClient } from '@vercel/postgres'
import { revalidatePath } from 'next/cache'
import { ensurePromoSchema } from '@/lib/promoStore'
import { VITA_ENDS, VITA_ID, VITA_MIN_REMAINING, VITA_NAME } from '@/lib/vitaGift'

// Три внутрішні одноразові ключі на всю акцію, не промокоди покупців.
// Повернення резерву вже звільняє всі ключі відповідного замовлення.
export const VITA_SLOTS = ['auto:vita-dec26:1', 'auto:vita-dec26:2', 'auto:vita-dec26:3'] as const

export async function vitaStock(): Promise<number> {
  if (!process.env.POSTGRES_URL || Date.now() >= VITA_ENDS) return 0
  try {
    await ensurePromoSchema()
    const { rows } = await sql`
      SELECT stock_quantity FROM products
      WHERE id = ${VITA_ID} AND is_active = 1 AND COALESCE(coming_soon, 0) = 0
        AND stock_quantity > ${VITA_MIN_REMAINING}
        AND (SELECT COUNT(*) FROM promo_redemptions
             WHERE code IN (${VITA_SLOTS[0]}, ${VITA_SLOTS[1]}, ${VITA_SLOTS[2]})) < ${VITA_SLOTS.length}
    `
    return Number(rows[0]?.stock_quantity ?? 0)
  } catch (error) {
    console.error('[vita] availability check failed', error)
    return 0
  }
}

// Викликати в транзакції замовлення у тому ж порядку блокувань, що й платні товари.
export async function reserveVita(client: VercelPoolClient, orderId: string, now: string) {
  if (Date.now() >= VITA_ENDS) return null
  const product = await client.sql`
    SELECT image_url, image_path FROM products
    WHERE id = ${VITA_ID} AND is_active = 1 AND COALESCE(coming_soon, 0) = 0
      AND stock_quantity > ${VITA_MIN_REMAINING}
    FOR UPDATE
  `
  if (!product.rowCount) return null
  for (const code of VITA_SLOTS) {
    const claim = await client.sql`
      INSERT INTO promo_redemptions (code, order_id, created_at)
      VALUES (${code}, ${orderId}, ${now}) ON CONFLICT (code) DO NOTHING
    `
    if (!claim.rowCount) continue
    await client.sql`
      UPDATE products SET stock_quantity = stock_quantity - 1,
        coming_soon = CASE WHEN stock_quantity <= 1 THEN 1 ELSE 0 END, updated_at = ${now}
      WHERE id = ${VITA_ID}
    `
    const row = product.rows[0]
    return { productId: VITA_ID, name: VITA_NAME, image: row.image_url || row.image_path || '/icons/gift.svg' }
  }
  return null
}

export function refreshVitaHome() {
  // Збій кешу після COMMIT не повинен перетворити успішне замовлення на помилку.
  try { revalidatePath('/') } catch (error) { console.error('[vita] home refresh failed', error) }
}
