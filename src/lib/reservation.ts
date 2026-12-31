import { ensurePromoSchema } from '@/lib/promoStore'
import { VITA_ID } from '@/lib/vitaGift'
import { refreshVitaHome, VITA_SLOTS } from '@/lib/vitaGiftStore'
import type { VercelPoolClient } from '@vercel/postgres'
import { db, sql } from '@vercel/postgres'
import type { Order } from '@/lib/userStore'
import { ensureUserSchema } from '@/lib/userStore'
import { ensureProductSchema } from '@/lib/productStore'
import { RESERVATION_MINUTES, RESERVATION_TIMER_ENABLED } from '@/lib/reservationWindow'

/**
 * Резерв складу під неоплачене онлайн-замовлення.
 *
 * Замовлення створюється (і залишки зменшуються) ДО того, як покупець заплатить
 * на стороні Platon. Якщо оплата не сталася — покупець закрив сторінку, банк
 * відмовив, Platon не відкрився — товар лишався зарезервованим назавжди й
 * ставав недоступним для інших покупців. Автоматичного повернення не було.
 *
 * Тепер резерв має строк: RESERVATION_MINUTES. Після нього замовлення
 * скасовується, а товар повертається на склад. Повернення транзакційне й
 * одноразове: позначка stock_released_at не дає віддати той самий товар двічі
 * (наприклад, якщо одночасно спрацювали cron і повернення покупця).
 */

export { RESERVATION_MINUTES } from '@/lib/reservationWindow'

export type ReleaseOutcome = 'released' | 'already-released' | 'not-found' | 'kept'

// Звичайні подарунки не резервуються. Кожен внутрішній ключ Vita відповідає
// одній додатковій упаковці, навіть якщо цей самий товар ще й купили.
async function reservedItems(client: VercelPoolClient, orderId: string) {
  return client.sql`
    SELECT product_id, SUM(quantity)::int AS qty, SUM(pieces)::int AS pieces,
      (SELECT kit_splits FROM order_items WHERE order_id=${orderId} AND kit_splits IS NOT NULL LIMIT 1) AS splits FROM (
      SELECT product_id, quantity, 0 AS pieces FROM order_items
      WHERE order_id = ${orderId} AND price > 0 AND kit_units IS NULL
      UNION ALL
      SELECT c.key, 0, c.value::int*oi.quantity FROM order_items oi
        CROSS JOIN LATERAL jsonb_each_text(oi.kit_units) c
      WHERE oi.order_id = ${orderId} AND oi.kit_units IS NOT NULL
      UNION ALL
      SELECT jsonb_array_elements_text(mask_reservations), quantity, 0 FROM order_items
      WHERE order_id = ${orderId} AND mask_reservations IS NOT NULL
      UNION ALL
      SELECT ${VITA_ID}::text, 1, 0 FROM promo_redemptions
      WHERE order_id = ${orderId} AND code IN (${VITA_SLOTS[0]}, ${VITA_SLOTS[1]}, ${VITA_SLOTS[2]})
    ) reserved GROUP BY product_id ORDER BY product_id
  `
}

async function restoreItems(client:VercelPoolClient,items:Record<string,unknown>[],now:string,unpaid:boolean) {
  if(items.length>1) await client.sql`SELECT id FROM products WHERE id IN
    (SELECT jsonb_array_elements_text(${JSON.stringify(items.map(i=>i.product_id))}::jsonb)) ORDER BY id FOR UPDATE`
  for (const item of items) {
    const packs = Number(item.qty)
    const units = Number(item.pieces)
    if (!(packs+units>0)) continue
    // Undo a virtual pack opening only for an unpaid reservation, and only
    // if its entire contents are still available. Never reseal initial loose stock.
    const split=unpaid ? (item.splits as Record<string,number>|null)?.[String(item.product_id)] || 0 : 0
    if(split) {
      const key=String(item.product_id)
      const {rows}=await client.sql`SELECT open_units,pack_size FROM products WHERE id=${key} FOR UPDATE`
      const size=Number(rows[0]?.pack_size)
      const closed=Math.min(split,Math.floor((Number(rows[0]?.open_units)+units)/size))
      if(closed>0) {
        await client.sql`UPDATE products SET stock_quantity=stock_quantity+${packs+closed},
          open_units=open_units+${units-closed*size}, coming_soon=0, updated_at=${now} WHERE id=${key}`
        continue
      }
    }
    await client.sql`UPDATE products SET
        stock_quantity=coalesce(stock_quantity,0)+${packs}+CASE WHEN pack_size=1 THEN ${units}::int ELSE 0 END,
        open_units=open_units+CASE WHEN pack_size>1 THEN ${units}::int ELSE 0 END,
        coming_soon=CASE WHEN pack_size=1 OR ${packs}::int>0 THEN 0 ELSE coming_soon END,
        updated_at=${now} WHERE id=${String(item.product_id)}`
  }
}

export type ReleaseOptions = {
  /** Новий статус замовлення (за замовчуванням — 'cancelled'). */
  status?: Order['status']
  /** Новий статус оплати (за замовчуванням — 'failed'). */
  paymentStatus?: Order['payment_status']
  /** Короткий рядок у примітки замовлення — щоб в адмінці було видно причину. */
  reason?: string
  /** Скасування власницею в адмінці: повертаємо товар навіть для оплаченого замовлення. */
  allowPaid?: boolean
}

/**
 * Повертає товар із замовлення на склад і закриває замовлення.
 *
 * Одна транзакція: рядок замовлення блокується (FOR UPDATE), позиції
 * повертаються на склад, замовлення отримує новий статус і позначку про
 * повернення. Повертаємо тільки ті позиції, які були зарезервовані.
 */
export async function releaseOrderStock(
  orderId: string,
  options: ReleaseOptions = {},
): Promise<ReleaseOutcome> {
  const status = options.status ?? 'cancelled'
  const paymentStatus = options.paymentStatus ?? 'failed'
  const now = new Date().toISOString()

  await ensureProductSchema()
  await ensureUserSchema()
  await ensurePromoSchema()

  const client = await db.connect()
  try {
    await client.sql`BEGIN`

    const { rows } = await client.sql`
      SELECT id, status, payment_status, notes, stock_released_at
      FROM orders WHERE id = ${orderId}
      FOR UPDATE
    `
    const order = rows[0]
    if (!order) {
      await client.sql`ROLLBACK`
      return 'not-found'
    }
    if (order.stock_released_at) {
      // Хтось уже повернув цей товар — другий раз не повертаємо.
      await client.sql`ROLLBACK`
      return 'already-released'
    }
    if (order.payment_status === 'paid' && paymentStatus !== 'refunded' && !options.allowPaid) {
      // Оплачене замовлення скасовує тільки повернення коштів.
      await client.sql`ROLLBACK`
      return 'kept'
    }

    const items = await reservedItems(client, orderId)

    await restoreItems(client,items.rows,now,order.payment_status==='pending')

    // Скасоване замовлення звільняє свій промокод — ним можна скористатися знову.
    await client.sql`DELETE FROM promo_redemptions WHERE order_id = ${orderId}`

    const note = options.reason ? `${order.notes ?? ''} | ${options.reason}` : (order.notes ?? null)
    await client.sql`
      UPDATE orders
      SET status = ${status},
          payment_status = ${paymentStatus},
          notes = ${note},
          cancelled_at = CASE WHEN ${status}::text = 'cancelled' THEN coalesce(cancelled_at,${now}) ELSE cancelled_at END,
          refunded_at = CASE WHEN ${paymentStatus}::text = 'refunded' THEN coalesce(refunded_at,${now}) ELSE refunded_at END,
          stock_released_at = ${now},
          updated_at = ${now}
      WHERE id = ${orderId}
    `

    await client.sql`COMMIT`
    if (items.rows.some(row => row.product_id === VITA_ID)) refreshVitaHome()
    return 'released'
  } catch (error) {
    try {
      await client.sql`ROLLBACK`
    } catch {
      /* транзакцію вже закрито */
    }
    throw error
  } finally {
    client.release()
  }
}

/** Коли резерв замовлення закінчується. */
export function reservationExpiresAt(createdAt: string): number {
  return new Date(createdAt).getTime() + RESERVATION_MINUTES * 60_000
}

/** Чи ще тримає це замовлення товар (чи можна повторити оплату). */
export function reservationIsAlive(order: Pick<Order, 'created_at'>): boolean {
  // Таймер вимкнено — резерв «не згорає», повторну оплату дозволено завжди.
  if (!RESERVATION_TIMER_ENABLED) return true
  return Date.now() < reservationExpiresAt(order.created_at)
}

/**
 * Скасовує всі прострочені резерви й повертає товар на склад.
 *
 * Викликається і за розкладом (cron), і перед створенням нового замовлення —
 * так покупець ніколи не побачить «немає в наявності» через чужу покинуту
 * оплату, навіть якщо cron не спрацював.
 */
export async function expireStaleReservations(): Promise<{ expired: string[] }> {
  // Таймер вимкнено — нічого не скасовуємо автоматично за часом; неоплаченими
  // замовленнями й поверненням товару керує власниця вручну в адмінці.
  if (!RESERVATION_TIMER_ENABLED) return { expired: [] }
  await ensureUserSchema()
  const cutoff = new Date(Date.now() - RESERVATION_MINUTES * 60_000).toISOString()

  const { rows } = await sql`
    SELECT id FROM orders
    WHERE payment_method = 'platon'
      AND payment_status = 'pending'
      AND status = 'pending'
      AND stock_released_at IS NULL
      AND payment_returned_at IS NULL
      AND created_at < ${cutoff}
    LIMIT 50
  `

  const expired: string[] = []
  for (const row of rows) {
    const id = String(row.id)
    try {
      const outcome = await releaseOrderStock(id, {
        status: 'cancelled',
        paymentStatus: 'failed',
        reason: `Резерв скасовано автоматично: оплату не завершено за ${RESERVATION_MINUTES} хв`,
      })
      if (outcome === 'released') expired.push(id)
    } catch (error) {
      console.error('Failed to expire reservation', id, error)
    }
  }
  return { expired }
}

/**
 * Звільняє ВЛАСНІ неоплачені резерви того самого покупця перед створенням
 * нового замовлення.
 *
 * Навіщо: покупець створює онлайн-замовлення (товар резервується), не доводить
 * оплату до кінця й одразу пробує оформити ще раз. Його ж попередній резерв, ще
 * «свіжий» (молодший за RESERVATION_MINUTES), тримає останню одиницю товару —
 * і нова спроба впирається в «немає в наявності». Для товарів із залишком 1 це
 * і виглядає як «не можу оплатити». Раніше такий резерв доводилось знімати
 * вручну в адмінці.
 *
 * Знімаємо лише НЕоплачені замовлення цього ж покупця (за cart_session або
 * user_id), які ще не повернули товар і де покупець не дійшов до сторінки
 * «дякуємо» (payment_returned_at). Оплачене замовлення releaseOrderStock не
 * чіпає. Якщо раптом оплата по звільненому прийде пізніше — її підхопить
 * рятувальна гілка в callback Platon.
 */
export async function releaseOwnPendingReservations(
  cartSession: string | null,
  userId: string | null,
): Promise<{ released: string[] }> {
  if (!cartSession && !userId) return { released: [] }
  await ensureUserSchema()

  const { rows } = await sql`
    SELECT id FROM orders
    WHERE payment_method = 'platon'
      AND payment_status = 'pending'
      AND status = 'pending'
      AND stock_released_at IS NULL
      AND payment_returned_at IS NULL
      AND (cart_session = ${cartSession} OR user_id = ${userId})
    LIMIT 20
  `

  const released: string[] = []
  for (const row of rows) {
    const id = String(row.id)
    try {
      const outcome = await releaseOrderStock(id, {
        status: 'cancelled',
        paymentStatus: 'failed',
        reason: 'Резерв звільнено: покупець оформлює нове замовлення',
      })
      if (outcome === 'released') released.push(id)
    } catch (error) {
      console.error('Failed to release own reservation', id, error)
    }
  }
  return { released }
}

/**
 * Повністю видаляє замовлення (разом із його позиціями та використаним
 * промокодом). Якщо замовлення ще тримало товар (резерв не знято,
 * stock_released_at порожній) — товар повертається на склад, щоб видалення не
 * «з'їло» залишок. Одна транзакція, рядок замовлення блокується (FOR UPDATE).
 *
 * Незворотно — викликати лише після підтвердження в адмінці.
 */
export async function deleteOrder(id: string): Promise<'deleted' | 'not-found'> {
  await ensureProductSchema()
  await ensureUserSchema()
  await ensurePromoSchema()
  const now = new Date().toISOString()

  const client = await db.connect()
  try {
    await client.sql`BEGIN`

    const { rows } = await client.sql`
      SELECT id, stock_released_at, payment_status FROM orders WHERE id = ${id} FOR UPDATE
    `
    const order = rows[0]
    if (!order) {
      await client.sql`ROLLBACK`
      return 'not-found'
    }

    if ((await client.sql`SELECT 1 FROM eonni_receipts WHERE order_id=${id}`).rows.length || order.payment_status==='paid') {
      throw Error('Замовлення з оплатою або фіскальним записом не можна видалити')
    }

    // Товар повертаємо лише якщо резерв ще не було знято (інакше повернули б
    // двічі).
    let refreshVita = false
    if (!order.stock_released_at) {
      const items = await reservedItems(client, id)
      refreshVita = items.rows.some(row => row.product_id === VITA_ID)
      await restoreItems(client,items.rows,now,order.payment_status==='pending')
    }

    await client.sql`DELETE FROM promo_redemptions WHERE order_id = ${id}`
    await client.sql`DELETE FROM order_items WHERE order_id = ${id}`
    await client.sql`DELETE FROM order_parcel_photos WHERE order_id = ${id}`
    await client.sql`DELETE FROM orders WHERE id = ${id}`

    await client.sql`COMMIT`
    if (refreshVita) refreshVitaHome()
    return 'deleted'
  } catch (error) {
    try {
      await client.sql`ROLLBACK`
    } catch {
      /* транзакцію вже закрито */
    }
    throw error
  } finally {
    client.release()
  }
}
