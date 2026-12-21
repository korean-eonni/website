import { db } from '@vercel/postgres'
import { randomUUID } from 'crypto'
import type { Route as PurchaseRoute } from './paidConversions'
import type { Order } from '@/lib/userStore'
import { vitaSubtotal } from '@/lib/giftSets'
import { swapPrice } from '@/lib/setMasks'
import { VITA_ID, VITA_THRESHOLD } from '@/lib/vitaGift'
import { reserveVita, refreshVitaHome } from '@/lib/vitaGiftStore'

/**
 * Створення замовлення разом із резервуванням залишків — однією транзакцією.
 *
 * Раніше залишки зменшувались по черзі окремими запитами: якщо першого товару
 * вистачало, а другого вже ні, замовлення не створювалось, покупець бачив
 * помилку — але залишок першого товару лишався зменшеним. Спроба повернути
 * його викликом tryDecrementStock(id, -quantity) не працювала взагалі: та
 * функція відхиляє будь-яку кількість <= 0. Тобто кожна невдала спроба
 * замовлення «з'їдала» товар зі складу й могла зробити його недоступним для
 * наступних покупців.
 *
 * Тут перевірка залишків, їх зменшення, створення замовлення та його позицій
 * відбуваються в межах однієї транзакції: або все, або нічого. Повертати
 * залишки вручну більше не потрібно — це робить ROLLBACK.
 */

export type OrderLine = {
  discountTotal: number
  productId: string
  quantity: number
  productName: string
  maskReservations?: string[]
  kitUnits?:Record<string,number>|null
  productImage: string | null
  price: number
}

/** Безкоштовна маска-подарунок: окрема позиція замовлення на 0 ₴. */
export type OrderGift = {
  productId: string
  name: string
  image: string
}

export type OrderDraft = Omit<Order, 'id' | 'created_at' | 'updated_at'>

export type CreateOrderResult =
  | { ok: true; orderId: string; createdAt: string; vitaGift: boolean }
  | { ok: false; status: number; error: string; vitaUnavailable?: boolean }

export async function createOrderWithStock(args: {
  metricVisit?: string | null
  purchaseRoutes?: PurchaseRoute[]
  adsReceipt?: string | null
  withdrawalHash?: string | null
  draft: OrderDraft
  lines: OrderLine[]
  /** Подарунки не резервуються: їх запас ведеться вручну, і брак маски
   *  ніколи не має блокувати замовлення. */
  gifts: OrderGift[]
  /** Одноразовий промокод (уже перевірений). Записується тією ж транзакцією. */
  promoCode?: string | null
  /** Лише перевірка обіцянки на екрані, не право на подарунок. */
  expectVita?: boolean
}): Promise<CreateOrderResult> {
  const { draft, lines, gifts, promoCode } = args

  // Скільки одиниць кожного товару потрібно всього — той самий товар може
  // прийти двома позиціями, і перевіряти їх окремо було б неправильно.
  const needed = new Map<string, number>()
  const swaps = new Set<string>()
  const units = new Map<string,number>()
  for (const line of lines) {
    if (line.kitUnits) {
      for (const [id,amount] of Object.entries(line.kitUnits)) {
        units.set(id,(units.get(id)||0)+amount*line.quantity)
      }
      for (const key of line.maskReservations || []) swaps.add(key)
      continue
    }
    needed.set(line.productId, (needed.get(line.productId) ?? 0) + line.quantity)
    for (const key of line.maskReservations || []) {
      swaps.add(key)
      needed.set(key, (needed.get(key) ?? 0) + line.quantity)
    }
  }

  const client = await db.connect()
  try {
    await client.sql`BEGIN`
    const now = new Date().toISOString()
    const orderId =
      'ORD-' + Date.now().toString(36).toUpperCase() + '-' + randomUUID().slice(0, 4).toUpperCase()
    const eligible = vitaSubtotal(draft.total_amount, lines) >= VITA_THRESHOLD
    const products = new Set([...Array.from(needed.keys()),...Array.from(units.keys())])
    // Lock all physical rows in one deterministic order before projection triggers run.
    const splits:Record<string,number>={}
    if (eligible) products.add(VITA_ID)
    if (products.size>1 || units.size) {
      const locked=await client.sql`SELECT id,open_units,pack_size FROM products WHERE id IN
        (SELECT jsonb_array_elements_text(${JSON.stringify(Array.from(products))}::jsonb)) ORDER BY id FOR UPDATE`
      for (const row of locked.rows) {
        const gap=(units.get(row.id)||0)-Number(row.open_units)
        if(row.pack_size>1 && gap>0) splits[row.id]=Math.ceil(gap/row.pack_size)
      }
    }
    let vita: OrderGift | null = null

    // Ідемо по товарах у сталому порядку: два одночасних замовлення беруть
    // рядки в тій самій послідовності й не блокують одне одного намертво.
    for (const productId of Array.from(products).sort()) {
      const qty = needed.get(productId) ?? 0
      const pieces = units.get(productId)||0
      if (!qty && !pieces) {
        vita = await reserveVita(client, orderId, now)
        continue
      }

      // Перевірка й зменшення — одним запитом, тому між ними неможливо
      // «протиснути» чуже замовлення. Умови ті самі, що й на решті сайту:
      // товар активний, не позначений «Скоро в наявності», залишку досить.
      // Продаж останньої одиниці одразу вмикає позначку очікування, щоб вона
      // не суперечила залишку.
      const reserved = await client.sql`
        UPDATE products
        SET stock_quantity = stock_quantity - ${qty} - GREATEST(0, (${pieces} - open_units + pack_size - 1) / pack_size),
            open_units = open_units - ${pieces} + pack_size * GREATEST(0, (${pieces} - open_units + pack_size - 1) / pack_size),
            coming_soon = CASE WHEN (stock_quantity - ${qty}) * pack_size + open_units - ${pieces} < pack_size THEN 1 ELSE 0 END,
            updated_at = ${now}
        WHERE id = ${productId}
          AND is_active = 1
          AND kit_recipe IS NULL
          AND (COALESCE(coming_soon, 0) = 0 OR (stock_quantity=0 AND open_units>0))
          AND (stock_quantity - ${qty}) * pack_size + open_units >= ${pieces}
          AND stock_quantity >= ${qty}
          AND (${!swaps.has(productId)} OR sale_price = ${swapPrice})
      `

      if (reserved.rowCount === 0) {
        if (swaps.has(productId)) {
          await client.sql`ROLLBACK`
          return {ok:false,status:409,error:'Вибраної маски вже не вистачає або вона недоступна. Поверніться до кошика й змініть вибір.'}
        }
        // Дивимось, чому саме не вдалося, щоб сказати це покупцеві людською
        // мовою, і скасовуємо все, що встигли зарезервувати.
        const { rows } = await client.sql`
          SELECT name, stock_quantity, is_active, coming_soon
          FROM products WHERE id = ${productId}
        `
        await client.sql`ROLLBACK`

        const p = rows[0]
        const name = (p?.name as string) || productId
        if (!p || Number(p.is_active) !== 1) {
          return { ok: false, status: 409, error: `Товар недоступний: ${name}` }
        }
        if (Number(p.coming_soon ?? 0) > 0) {
          return { ok: false, status: 409, error: `Товару немає в наявності: ${name}` }
        }
        const left = Number(p.stock_quantity ?? 0)
        return {
          ok: false,
          status: 409,
          error:
            left > 0
              ? `Недостатньо на складі: ${name}`
              : `Товару немає в наявності: ${name}`,
        }
      }
      if (eligible && productId === VITA_ID) vita = await reserveVita(client, orderId, now)
    }

    if (!vita && args.expectVita) {
      await client.sql`ROLLBACK`
      return {
        ok: false, status: 409, vitaUnavailable: true,
        error: 'Подарунок Medicube Deep Vita C вже недоступний. Перевірте кошик і підтвердьте замовлення ще раз.',
      }
    }

    await client.sql`
      INSERT INTO orders (
        id, user_id, guest_email, guest_phone, status, total_amount,
        shipping_method, shipping_city, shipping_warehouse, shipping_address,
        payment_method, payment_status, first_name, last_name, phone, email,
        notes, tracking_number, np_destination, cart_session, ad_attribution, visit_source, metric_visit, created_at, updated_at
      ) VALUES (
        ${orderId}, ${draft.user_id}, ${draft.guest_email}, ${draft.guest_phone}, ${draft.status}, ${draft.total_amount},
        ${draft.shipping_method}, ${draft.shipping_city}, ${draft.shipping_warehouse}, ${draft.shipping_address},
        ${draft.payment_method}, ${draft.payment_status}, ${draft.first_name}, ${draft.last_name}, ${draft.phone}, ${draft.email},
        ${draft.notes}, ${draft.tracking_number}, ${draft.np_destination ?? null}, ${draft.cart_session ?? null}, ${draft.ad_attribution ?? null}, ${draft.visit_source ?? null}, ${args.metricVisit ?? null}, ${now}, ${now}
      )
    `

    const ownerSession = draft.user_id ? null : (draft.cart_session ?? null)
    const attributed = new Set<string>()
    for (const line of lines) {
      const first = !attributed.has(line.productId)
      attributed.add(line.productId)
      await client.sql`
        INSERT INTO order_items (id, order_id, product_id, product_name, product_image, quantity, price, created_at, cost_price, original_price, discount_total, mask_reservations, kit_units, kit_splits, suggestion_visit)
        VALUES (${randomUUID()}, ${orderId}, ${line.productId}, ${line.productName}, ${line.productImage}, ${line.quantity}, ${line.price}, ${now},
                (SELECT cost_price FROM products WHERE id = ${line.productId}),
                (SELECT original_price FROM products WHERE id = ${line.productId}), ${line.discountTotal},
                ${!line.kitUnits && line.maskReservations?.length ? JSON.stringify(line.maskReservations) : null}::jsonb,
                ${line.kitUnits ? JSON.stringify(line.kitUnits) : null}::jsonb,
                ${line===lines[0] && Object.keys(splits).length ? JSON.stringify(splits) : null}::jsonb,
                (SELECT suggestion_visit FROM cart_items
                 WHERE ${first} AND product_id = ${line.productId} AND suggestion_visit = ${args.metricVisit ?? null}::uuid
                   AND (user_id = ${draft.user_id} OR (user_id IS NULL AND session_id = ${ownerSession}))
                 ORDER BY created_at DESC LIMIT 1))
      `
    }

    for (const gift of vita ? [...gifts, vita] : gifts) {
      await client.sql`
        INSERT INTO order_items (id, order_id, product_id, product_name, product_image, quantity, price, created_at, cost_price, original_price)
        VALUES (${randomUUID()}, ${orderId}, ${gift.productId}, ${'Подарунок — ' + gift.name}, ${gift.image}, ${1}, ${0}, ${now},
                (SELECT cost_price FROM products WHERE id = ${gift.productId}),
                (SELECT sale_price FROM products WHERE id = ${gift.productId}))
      `
    }

    if (promoCode) {
      const used = await client.sql`
        INSERT INTO promo_redemptions (code, order_id, created_at)
        VALUES (${promoCode}, ${orderId}, ${now})
        ON CONFLICT (code) DO NOTHING
      `
      if (used.rowCount === 0) {
        await client.sql`ROLLBACK`
        return { ok: false, status: 409, error: `Промокод ${promoCode} уже використано` }
      }
    }

    // Ownership is committed with the order. If queuing fails, keep the browser path.
    if (args.purchaseRoutes?.length) {
      await client.sql`SAVEPOINT analytics`
      try {
        for (const route of args.purchaseRoutes) {
          await client.sql`INSERT INTO paid_conversions (order_id, channel, destination, agent, consent_receipt, withdrawal_hash)
            VALUES (${orderId}, ${route.channel}, ${route.destination}, ${route.agent}, ${args.adsReceipt ?? null}, ${args.withdrawalHash ?? null})`
        }
      } catch {
        await client.sql`ROLLBACK TO SAVEPOINT analytics`
        console.warn('Purchase queue unavailable, using browser tracking')
      }
    }
    await client.sql`COMMIT`
    if (vita || needed.has(VITA_ID)) refreshVitaHome()
    return { ok: true, orderId, createdAt: now, vitaGift: !!vita }
  } catch (error) {
    // Якщо впав будь-який крок — склад лишається таким, яким був до спроби.
    try {
      await client.sql`ROLLBACK`
    } catch {
      /* транзакцію вже закрито або зʼєднання втрачено */
    }
    throw error
  } finally {
    client.release()
  }
}
