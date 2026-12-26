import { validVisit, requestChoices } from '@/lib/visitMetrics'
import { isReviewedAddOn, shortTitle } from '@/lib/cartSuggestions'
import { qualifiesForDiscount } from '@/lib/memberDiscount'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { addToCart, updateCartItemQuantity, removeFromCart, clearCart, getSessionByToken, getCartItems } from '@/lib/userStore'
import { randomUUID } from 'crypto'
import { sql } from '@vercel/postgres'
import { isPurchasable } from '@/lib/stock'
import { ensureUserSchema } from '@/lib/userStore'
import { maskPlan } from '@/lib/setMasks'
import { enoughMasks, maskOptions } from '@/lib/setMasksStore'
import { cartShortage } from '@/lib/sharedStock'

export const dynamic = 'force-dynamic'

/**
 * A basket holds whole items. Anything else — a fraction, a negative, a string,
 * a wild number — is a bad request rather than something to coerce, so the API
 * can't be talked into a negative line or a 500 from a fractional quantity.
 */
function parseQuantity(value: unknown, { min = 1 }: { min?: number } = {}): number | null {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isInteger(n) || n < min || n > 99) return null
  return n
}

/**
 * What the customer is told when they ask for more than the shelf holds.
 * Deliberately never states the exact stock left — customers should not see
 * how many units remain.
 */
function tooManyMessage(stock: number, alreadyInCart: number): string {
  const canAdd = Math.max(0, stock - alreadyInCart)
  if (alreadyInCart > 0 && canAdd === 0) {
    return 'Усе доступне вже у вашому кошику.'
  }
  return 'Більше цього товару замовити не можна.'
}

async function getSessionId(): Promise<{ sessionId: string; userId?: string }> {
  const cookieStore = await cookies()
  
  const authToken = cookieStore.get('session_token')?.value
  if (authToken) {
    const session = await getSessionByToken(authToken)
    if (session) {
      return { sessionId: session.id, userId: session.user_id }
    }
  }
  
  let sessionId = cookieStore.get('cart_session')?.value
  if (!sessionId) {
    sessionId = randomUUID()
    cookieStore.set('cart_session', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
    })
  }
  
  return { sessionId }
}

async function getFullCart(sessionId: string, userId?: string) {
  const result = userId
    ? await sql`
        SELECT ci.id, ci.product_id, ci.quantity, to_jsonb(ci)->'mask_choices' AS mask_choices,
               p.name as product_name, p.sale_price as product_sale_price,
               p.original_price as product_original_price,
               p.cost_price as product_cost, p.discount_amount as product_discount,
               p.image_url as product_image_url,
               p.stock_quantity as product_stock_quantity,
               p.coming_soon as product_coming_soon,
               p.is_active as product_is_active
        FROM cart_items ci
        LEFT JOIN products p ON ci.product_id = p.id
        WHERE ci.user_id = ${userId}
        ORDER BY ci.created_at DESC
      `
    : await sql`
        SELECT ci.id, ci.product_id, ci.quantity, to_jsonb(ci)->'mask_choices' AS mask_choices,
               p.name as product_name, p.sale_price as product_sale_price,
               p.original_price as product_original_price,
               p.cost_price as product_cost, p.discount_amount as product_discount,
               p.image_url as product_image_url,
               p.stock_quantity as product_stock_quantity,
               p.coming_soon as product_coming_soon,
               p.is_active as product_is_active
        FROM cart_items ci
        LEFT JOIN products p ON ci.product_id = p.id
        WHERE ci.session_id = ${sessionId} AND ci.user_id IS NULL
        ORDER BY ci.created_at DESC
      `

  const items = result.rows
    .filter(row => row.product_name)
    .map(row => ({
      id: row.id,
      product_id: row.product_id,
      quantity: row.quantity,
      mask_choices: row.mask_choices,
      product: {
        id: row.product_id,
        name: row.product_name,
        sale_price: row.product_sale_price,
        original_price: row.product_original_price,
        discount_eligible: qualifiesForDiscount({
          id: row.product_id, sale_price: row.product_sale_price, original_price: row.product_original_price,
          cost_price: row.product_cost, discount_amount: row.product_discount,
        }),
        image_url: row.product_image_url,
        stock_quantity: row.product_stock_quantity,
        coming_soon: row.product_coming_soon,
        is_active: row.product_is_active,
      },
    }))

  const subtotal = items.reduce((sum, item) => {
    return sum + (item.product.sale_price || 0) * item.quantity
  }, 0)

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)

  return { items, subtotal, itemCount }
}

export async function GET() {
  try {
    const { sessionId, userId } = await getSessionId()
    const cart = await getFullCart(sessionId, userId)
    return NextResponse.json(cart)
  } catch (error: unknown) {
    const message = 'Сталася помилка. Спробуйте ще раз.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  const fail = (error:string, status=400) => NextResponse.json({error},{status})
  const body = await request.json().catch(() => null)
  if (typeof body?.itemId !== 'string') return fail('Перевірте позицію кошика.')
  const {sessionId,userId} = await getSessionId()
  await ensureUserSchema()
  const {items} = await getFullCart(sessionId,userId)
  const item = items.find(i=>i.id===body.itemId)
  if (!item || item.quantity!==body.quantity) return fail('Кошик змінився. Оновіть сторінку.',409)
  const plan = maskPlan(item.product_id,body.choices)
  if (!plan) return fail('Перевірте вибрані маски.')
  if (plan.reserve.length && !enoughMasks(await maskOptions(),items.filter(i=>i!==item),plan.reserve,item.quantity)) {
    return fail('Цієї маски вже не вистачає. Виберіть іншу.',409)
  }
  const conflict = await cartShortage(items.map(i=>i===item ? {...i,mask_choices:body.choices}:i))
  if(conflict) return fail(conflict,409)
  const chosen = plan.changes.length ? JSON.stringify(body.choices) : null
  const result = await sql`UPDATE cart_items SET mask_choices=${chosen}::jsonb, updated_at=${new Date().toISOString()}
    WHERE id=${item.id} AND quantity=${item.quantity} AND product_id=${item.product_id}
    AND (user_id=${userId || null} OR (user_id IS NULL AND session_id=${sessionId} AND ${!userId}))`
  if (!result.rowCount) return fail('Кошик змінився. Оновіть сторінку.',409)
  return NextResponse.json(await getFullCart(sessionId,userId))
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const productId = body?.productId

    if (!productId) {
      return NextResponse.json({ error: 'Product ID required' }, { status: 400 })
    }

    const quantity = parseQuantity(body?.quantity ?? 1)
    if (quantity === null) {
      return NextResponse.json(
        { error: 'Кількість має бути цілим числом від 1 до 99' },
        { status: 400 },
      )
    }

    // Джерело правди — база. Навіть якщо сторінку відкрито давно або запит
    // надіслано напряму, товар без залишку в кошик не потрапить.
    const { rows } = await sql`
      SELECT name, stock_quantity, coming_soon, is_active FROM products WHERE id = ${productId}
    `
    const p = rows[0]
    if (!p || !p.is_active) {
      return NextResponse.json({ error: 'Товар недоступний' }, { status: 409 })
    }
    if (!isPurchasable(p)) {
      return NextResponse.json(
        { error: 'Товару немає в наявності — його не можна додати в кошик' },
        { status: 409 },
      )
    }

    const { sessionId, userId } = await getSessionId()

    // addToCart ADDS to what's already there, so the limit has to count both.
    const stock = Number(p.stock_quantity)
    const current = await getCartItems(sessionId,userId)
    const existing = current.find(i=>i.product_id===productId)?.quantity ?? 0
    if (existing + quantity > stock) {
      return NextResponse.json({ error: tooManyMessage(stock, existing) }, { status: 409 })
    }

    const conflict = await cartShortage(existing ? current.map(i=>i.product_id===productId ? {...i,quantity:i.quantity+quantity}:i) :
      [...current,{product_id:productId,quantity}])
    if(conflict) return NextResponse.json({error:conflict},{status:409})
    const visit = requestChoices(request.headers).analytics ? validVisit(body.metricVisit) : null
    const suggestion = visit && body.fromSuggestion === true && quantity === 1 && !existing &&
      isReviewedAddOn(shortTitle(p.name)) ? visit : null
    await addToCart(sessionId, productId, quantity, userId, suggestion)
    if (visit) {
      // Only successful additions. Metrics errors must never trigger a retry of the cart mutation.
      try {
        await sql`INSERT INTO store_events (visit, kind, product_id)
          SELECT ${visit}::uuid, 'add_to_cart', ${productId}::text
          UNION ALL SELECT ${visit}::uuid, 'suggest_add', ${productId}::text WHERE ${!!suggestion}
          ON CONFLICT DO NOTHING`
      } catch { console.warn('Cart metrics unavailable') }
    }

    const cart = await getFullCart(sessionId, userId)
    return NextResponse.json({ success: true, ...cart })
  } catch (error: unknown) {
    const message = 'Сталася помилка. Спробуйте ще раз.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json()
    const itemId = body?.itemId

    if (!itemId) {
      return NextResponse.json({ error: 'Item ID required' }, { status: 400 })
    }

    // 0 is allowed here and means "take it out" — that's what the minus button
    // sends when the line is down to one.
    const quantity = parseQuantity(body?.quantity, { min: 0 })
    if (quantity === null) {
      return NextResponse.json(
        { error: 'Кількість має бути цілим числом від 0 до 99' },
        { status: 400 },
      )
    }

    const {sessionId,userId}=await getSessionId()
    const current=await getCartItems(sessionId,userId)
    const line=current.find(i=>i.id===itemId)
    if(!line) return NextResponse.json({error:'Оновіть кошик.'},{status:409})
    if (quantity>line.quantity) {
      const conflict=await cartShortage(current.map(i=>i.id===itemId?{...i,quantity}:i))
      if(conflict) return NextResponse.json({error:conflict},{status:409})
    }
    if (quantity > 0) {
      const { rows } = await sql`
        SELECT p.stock_quantity, p.is_active, p.coming_soon, ci.quantity AS current_qty
        FROM cart_items ci JOIN products p ON p.id = ci.product_id
        WHERE ci.id = ${itemId}
      `
      const p = rows[0]
      if (!p || !isPurchasable(p)) {
        return NextResponse.json(
          { error: 'Товару немає в наявності — приберіть його з кошика' },
          { status: 409 },
        )
      }
      const stock = Number(p.stock_quantity)
      // Зменшувати кількість можна завжди — навіть якщо на складі вже менше, ніж у кошику.
      if (quantity > stock && quantity >= Number(p.current_qty)) {
        return NextResponse.json({ error: tooManyMessage(stock, 0) }, { status: 409 })
      }
    }

    await updateCartItemQuantity(itemId, quantity)

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const message = 'Сталася помилка. Спробуйте ще раз.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { itemId, clearAll } = await request.json()

    if (clearAll) {
      const { sessionId, userId } = await getSessionId()
      await clearCart(sessionId, userId)
    } else if (itemId) {
      await removeFromCart(itemId)
    } else {
      return NextResponse.json({ error: 'Item ID required' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const message = 'Сталася помилка. Спробуйте ще раз.'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
