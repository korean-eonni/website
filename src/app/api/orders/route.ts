import { validVisit, requestChoices } from '@/lib/visitMetrics'
import { skinDiscount } from '@/lib/skinTestPricing'
import { validBasicProof } from '@/lib/skinTestProof'
import { guestProof } from '@/lib/storefrontOrder'
import { sanitizeAdAttribution } from '@/lib/adAttribution'
import { sanitizeVisitSource } from '@/lib/visitSource'
import { createHash } from 'node:crypto'
import { receipt } from '@/lib/visitMetrics'
import { feedDestination, purchaseRoutes } from '@/lib/paidConversions'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getSessionByToken, clearCart, userHasOrders, ensureUserSchema } from '@/lib/userStore'
import { getProduct, ensureProductSchema } from '@/lib/productStore'
import { createOrderWithStock } from '@/lib/orderTransaction'
import { expireStaleReservations, releaseOwnPendingReservations } from '@/lib/reservation'
import { allocateLineDiscounts, discountableSubtotal, orderDiscounts, qualifiesForDiscount } from '@/lib/memberDiscount'
import { giftMasksForSubtotal } from '@/lib/giftMasks'
import { maskPlan } from '@/lib/setMasks'
import { boxParts, type Parts } from '@/lib/sharedStock'
import { globeGiftById } from '@/lib/globeGift'
import { giftProductIdFor, normalizePromoCode, promoGiftFor, PROMO_MIN_SUBTOTAL } from '@/lib/promoCodes'
import { ensurePromoSchema } from '@/lib/promoStore'
import { isOutOfStock } from '@/lib/stock'
import { phoneError, normalizePhone } from '@/lib/phone'

export const dynamic = 'force-dynamic'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type CartLine = { productId?: string; quantity?: number; masks?: unknown }

export async function POST(request: Request) {
  try {
    const data = await request.json()
    const {
      firstName,
      lastName,
      email,
      phone,
      shippingMethod,
      shippingCity,
      shippingWarehouse,
      shippingAddress,
      paymentMethod,
      notes,
      items,
    } = data

    if (!['platon','cash_on_delivery','bank_transfer'].includes(paymentMethod)) {
      return NextResponse.json({ error: 'Оберіть спосіб оплати' }, { status: 400 })
    }
    if (!firstName || !lastName || !phone) {
      return NextResponse.json({ error: 'Заповніть всі обов\'язкові поля' }, { status: 400 })
    }
    // Email is optional (the checkout form marks it «необов'язково»). Validate the
    // shape only when the customer actually provided one.
    const emailNorm = typeof email === 'string' ? email.trim() : ''
    if (emailNorm && !EMAIL_RE.test(emailNorm)) {
      return NextResponse.json({ error: 'Некоректний email' }, { status: 400 })
    }
    const phoneProblem = phoneError(String(phone))
    if (phoneProblem) {
      return NextResponse.json({ error: phoneProblem, field: 'phone' }, { status: 400 })
    }
    // Доставка лише Новою Поштою (Укрпошту прибрано 05.12).
    if (shippingMethod !== 'nova_poshta') {
      return NextResponse.json({ error: 'Доставка доступна лише Новою Поштою' }, { status: 400 })
    }
    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'Кошик порожній' }, { status: 400 })
    }

    // Хто цей покупець (гість за cart_session чи зареєстрований за токеном) —
    // потрібно вже тут, щоб звільнити саме ЙОГО кинуті резерви до перевірки
    // наявності.
    const cookieStore = await cookies()
    const cartSession = cookieStore.get('cart_session')?.value ?? null
    const token = cookieStore.get('session_token')?.value
    let userId: string | null = null
    if (token) {
      const session = await getSessionByToken(token)
      if (session) userId = session.user_id
    }

    // Спершу знімаємо прострочені резерви: покинута кимось оплата не повинна
    // тримати товар і блокувати цього покупця. Робиться до перевірки наявності
    // й не має права завалити замовлення, тому — best-effort.
    try {
      await expireStaleReservations()
    } catch (sweepError) {
      console.error('Failed to expire stale reservations:', sweepError)
    }

    // І окремо — ВЛАСНІ кинуті резерви цього ж покупця (ще не прострочені): його
    // попередня незавершена спроба не повинна блокувати товар для його ж
    // повторного замовлення (типова причина «не можу оплатити» на товарах із
    // залишком 1). Теж best-effort.
    try {
      await releaseOwnPendingReservations(cartSession, userId)
    } catch (ownSweepError) {
      console.error('Failed to release own reservations:', ownSweepError)
    }

    // Resolve products from DB and compute total server-side. NEVER trust
    // client-submitted prices — that's how the old version let attackers pay
    // 1 UAH for 10000 UAH carts.
    type ServerLine = {
      productId: string
      quantity: number
      eligible: boolean
      productName: string
      maskReservations?: string[]
      kitUnits?:Parts|null
      productImage: string | null
      price: number
    }
    const lines: ServerLine[] = []
    let totalAmount = 0

    for (const raw of items as CartLine[]) {
      const productId = String(raw.productId || '').trim()
      const quantity = Number(raw.quantity || 0)
      if (!productId || !Number.isInteger(quantity) || quantity <= 0 || quantity > 99) {
        return NextResponse.json({ error: 'Некоректна позиція кошика' }, { status: 400 })
      }
      const product = await getProduct(productId)
      if (!product || product.is_active !== 1) {
        return NextResponse.json(
          { error: "Один із товарів у кошику більше недоступний — оновіть кошик" },
          { status: 400 }
        )
      }
      // Кошик міг пролежати довго — звіряємося з базою ще раз, перед
      // створенням замовлення, а не лише при додаванні в кошик.
      if (isOutOfStock(product.stock_quantity) || (product.coming_soon ?? 0) > 0) {
        return NextResponse.json(
          { error: `Товару немає в наявності: ${product.name}` },
          { status: 409 }
        )
      }
      const price = Number(product.sale_price ?? 0)
      if (!(price > 0)) {
        return NextResponse.json(
          { error: `Невірна ціна товару: ${product.name}` },
          { status: 400 }
        )
      }
      const plan = raw.masks == null ? null : maskPlan(productId,raw.masks)
      if (raw.masks != null && !plan) {
        return NextResponse.json({error:'Перевірте заміни масок у кошику.'},{status:400})
      }
      lines.push({
        productId,
        quantity,
        eligible: qualifiesForDiscount(product),
        productName: plan?.changes.length
          ? product.name + ' • Заміна масок у кожному наборі: ' + plan.changes.join('; ')
          : product.name,
        maskReservations: plan?.reserve,
        kitUnits: product.kit_recipe ? boxParts(productId,raw.masks) : null,
        productImage: product.image_url ?? product.image_path ?? null,
        price,
      })
      totalAmount += price * quantity
    }

    // Free "подарунок" masks: one per full 1000₴ of the (pre-discount) items
    // subtotal, cycling through a fixed set, capped at 25. They cost nothing, so
    // they do NOT change totalAmount; they're recorded as 0₴ order lines so the
    // shop knows which masks to include. Gift stock is managed manually — we do
    // not reserve it here (a mask being low on stock must never block an order).
    const giftLines = giftMasksForSubtotal(totalAmount)

    // Одноразовий промокод із подарунком — лише від PROMO_MIN_SUBTOTAL ₴ товарів.
    // Чи він ще вільний, остаточно вирішує транзакція (унікальний ключ).
    const giftCode = normalizePromoCode(data.giftPromoCode)
    const giftCodeName = giftCode ? promoGiftFor(giftCode) : null
    if (giftCode && !giftCodeName) {
      return NextResponse.json({ error: 'Такого промокоду не існує' }, { status: 400 })
    }
    if (giftCode && totalAmount < PROMO_MIN_SUBTOTAL) {
      return NextResponse.json(
        { error: `Промокод діє на замовлення від ₴${PROMO_MIN_SUBTOTAL}` },
        { status: 400 }
      )
    }
    const giftProductId = giftCodeName ? giftProductIdFor(giftCodeName) : null
    const giftProduct = giftProductId ? await getProduct(giftProductId).catch(() => null) : null
    const promoGifts = giftCodeName
      ? [{
          productId: giftProduct && giftProductId ? giftProductId : `promo:${giftCode}`,
          name: `${giftCodeName} (промокод ${giftCode})`,
          image: (giftProduct?.image_url ?? giftProduct?.image_path ?? null) || '/icons/gift.svg',
        }]
      : []

    // Маска, обрана в новорічній сніжній кулі: лише одна і лише з фіксованого
    // переліку (globeGift.ts). Як і інші подарунки — 0 ₴, без резерву залишку.
    const globeGift = globeGiftById(data.globeGiftId)
    const globeProduct = globeGift ? await getProduct(globeGift.productId).catch(() => null) : null
    const globeGifts = globeGift
      ? [{
          productId: globeGift.productId,
          name: `${globeProduct?.name ?? globeGift.name} (подарунок зі сніжної кулі)`,
          image: (globeProduct?.image_url ?? globeProduct?.image_path ?? null) || globeGift.image,
        }]
      : []

    // Discounts are decided here, from the session and a fixed rule set — never
    // from anything the client sends, so a tampered request can't invent its own.
    // One skin-test offer can stack with the first-order member discount.
    const promoCode = typeof data.promoCode === 'string' ? data.promoCode.trim() : ''
    // Знижка зареєстрованим діє ЛИШЕ на перше замовлення — якщо в клієнта вже
    // є хоч одне, вона не застосовується.
    const firstOrder = userId ? !(await userHasOrders(userId)) : false
    const promoItemIds: string[] = Array.isArray(data.promoItems)
      ? data.promoItems.filter((id: unknown) => typeof id === 'string' && id.length > 0)
      : []
    const skinSavings = skinDiscount(promoCode, promoItemIds,
      lines.map(l => ({ id: l.productId, price: l.price, eligible: l.eligible })), discountableSubtotal(lines))
    if (promoCode === 'SKINTEST5' && (!validBasicProof(promoItemIds, data.promoProof) || !skinSavings)) {
      return NextResponse.json({ error: 'Не вдалося підтвердити знижку 5%. Відкрийте результат Skin Test і повторно додайте основний набір.' }, { status: 409 })
    }
    let promoNote = ''
    const resultPricing = orderDiscounts(lines, firstOrder, skinSavings)
    const { discount, memberDiscount, memberLabel, promoDiscount } = resultPricing
    const allocations = allocateLineDiscounts(lines, resultPricing, promoCode, promoItemIds)
    if (discount > 0) {
      totalAmount = totalAmount - discount
      if (memberDiscount > 0) promoNote += ` | ${memberLabel} (−₴${memberDiscount})`
      if (promoDiscount > 0) promoNote += ` | Промокод ${promoCode}: −${promoCode === 'SKINTEST5' ? 5 : 10}% (−₴${promoDiscount})`
    }

    if (data.expectedTotal != null && Math.round(totalAmount * 100) !== Math.round(data.expectedTotal * 100)) {
      return NextResponse.json({ error: 'Сума замовлення змінилася. Перевірте оновлену суму й підтвердьте замовлення ще раз.' }, { status: 409 })
    }

    // Резерв залишків, саме замовлення та його позиції — однією транзакцією.
    // Якщо другого товару вже не вистачає, залишок першого НЕ зменшується:
    // раніше він «згорав» на кожній невдалій спробі, бо повернення через
    // tryDecrementStock(id, -qty) не працювало (вона відхиляє qty <= 0).
    // Лімітований подарунок резервується за остаточною сумою товарів.
    await ensureProductSchema()
    await ensureUserSchema()
    await ensurePromoSchema()

    const consent = requestChoices(request.headers)
    const source = {
      ad_attribution: consent.ads ? sanitizeAdAttribution(data.adAttribution) : null,
      visit_source: consent.ads ? sanitizeVisitSource(data.visitSource) : null,
    }
    const adsProof = consent.ads && receipt(request.headers.get('cookie') || '')
    const withdrawal = typeof data.adsWithdrawal === 'string' && /^[a-f0-9-]{36}$/.test(data.adsWithdrawal)
      ? createHash('sha256').update(data.adsWithdrawal).digest('hex') : null
    const created = await createOrderWithStock({
      adsReceipt: adsProof ? 'v1.' + Number(adsProof.analytics) + '1.' + adsProof.time : null,
      withdrawalHash: adsProof ? withdrawal : null,
      purchaseRoutes: adsProof ? purchaseRoutes(source, request.headers)
        .filter(r => r.destination !== feedDestination || !!withdrawal) : [],
      draft: {
        user_id: userId,
        guest_email: userId ? null : (emailNorm || null),
        guest_phone: userId ? null : normalizePhone(String(phone)),
        status: 'pending',
        total_amount: totalAmount,
        shipping_method: shippingMethod,
        shipping_city: shippingCity,
        shipping_warehouse: shippingWarehouse,
        shipping_address: shippingAddress,
        payment_method: paymentMethod,
        payment_status: 'pending',
        first_name: firstName,
        last_name: lastName,
        phone: normalizePhone(String(phone)),
        email: emailNorm,
        notes: `${notes ?? ''}${promoNote}`,
        tracking_number: null,
        np_destination: JSON.stringify({
          city: String(data.npCity || '').slice(0,36),
          point: String(data.npPoint || '').slice(0,36),
        }),
        // Щоб callback Platon міг очистити саме цей кошик після оплати.
        cart_session: cartSession,
        ...source,
      },
      metricVisit: consent.analytics ? validVisit(data.metricVisit) : null,
      lines: lines.map((line, i) => ({ ...line, discountTotal: allocations[i] })),
      gifts: [
        ...giftLines.map((g) => ({ productId: g.productId, name: g.name, image: g.image })),
        ...promoGifts,
        ...globeGifts,
      ],
      promoCode: giftCodeName ? giftCode : null,
      expectVita: data.expectVita === true,
    })

    if (!created.ok) {
      return NextResponse.json({ error: created.error, vitaUnavailable: created.vitaUnavailable }, { status: created.status })
    }

    // Кошик очищаємо лише тоді, коли замовлення вже остаточне. Для онлайн-
    // оплати воно таким ще не є: покупець може закрити сторінку Platon або
    // отримати відмову банку — і залишитися з порожнім кошиком і без
    // замовлення. Тому для 'platon' кошик чистить callback після
    // підтвердженої оплати.
    if (paymentMethod !== 'platon' && cartSession) {
      await clearCart(cartSession, userId || undefined)
    }

    // Stock lives only in the database (the DB decrement above is authoritative).
    // No Google Sheet write-back — the sheet pipeline is retired and no sync runs.

    // Notification hook for later: this is the single place every order passes
    // through, so wire Telegram / Viber / WhatsApp / Gmail bots here when ready
    // (send `order` + `lines` to the bot endpoint). Keep it best-effort so a
    // notification failure never breaks a successfully placed order.

    const response = NextResponse.json({
      success: true,
      orderId: created.orderId,
      vitaGift: created.vitaGift,
      totalAmount,
      message: 'Замовлення успішно створено',
    })
    const proof = !userId && guestProof(created.orderId)
    if (proof) response.cookies.set('eonni_order', proof, {
      path: '/api/orders/' + created.orderId, httpOnly: true, sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production', maxAge: 90 * 86400,
    })
    return response
  } catch (error) {
    console.error('Failed to create order:', error)
    return NextResponse.json({ error: 'Помилка створення замовлення' }, { status: 500 })
  }
}
