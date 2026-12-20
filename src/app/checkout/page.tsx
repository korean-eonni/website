'use client'

import { withdrawalKey } from '@/lib/privacyClient'
import { browserChoices, currentVisit } from '@/lib/visitMetrics'

import { useCartPricing, clearSkinPromo } from '@/lib/useSkinPromo'
import { PromoGiftRow, VitaGiftRow, GlobeGiftRow } from '@/components/cart/PromoGift'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import RegisterOffer from '@/components/checkout/RegisterOffer'
import PriceException from '@/components/cart/PriceException'
import { hasFreeShipping } from '@/lib/shipping'
import { maxOrderable } from '@/lib/stock'
import { RESERVATION_MINUTES, RESERVATION_TIMER_ENABLED } from '@/lib/reservationWindow'
import { funnel, rememberOrder } from '@/components/analytics/PurchaseTracker'
import { metaTrack } from '@/lib/metaPixel'
import Footer from '@/components/layout/Footer'
import Image from 'next/image'
import Link from 'next/link'
import OrderTerms from '@/components/OrderTerms'
import PhoneInput from '@/components/ui/PhoneInput'
import { phoneError } from '@/lib/phone'
import { readAdAttribution } from '@/lib/adAttribution'
import { readVisitSource } from '@/lib/visitSource'
import { rememberPendingPayment, forgetPendingPayment } from '@/components/PendingPaymentWatcher'

type ShippingMethod = 'nova_poshta' | 'ukrposhta'
type PaymentMethod = 'platon' | 'card' | 'cash_on_delivery' | 'bank_transfer'

type City = {
  Ref: string
  SettlementRef?: string
  Description: string
  AreaDescription: string
}

type Street = { Ref: string; Description: string }

type Warehouse = {
  Ref: string
  Description: string
  Number: string
  TypeOfWarehouse: string
  CategoryOfWarehouse?: string // "Branch" | "Postomat"
}

// Nova Poshta delivery sub-type
type NpDeliveryType = 'branch' | 'postomat' | 'courier'

// Step indicator component
function StepIndicator({ currentStep }: { currentStep: number }) {
  const steps = [
    { num: 1, label: 'Контакти' },
    { num: 2, label: 'Доставка' },
    { num: 3, label: 'Оплата' },
  ]

  return (
    <div className="flex items-center justify-center gap-2 sm:gap-4 mb-5 sm:mb-10">
      {steps.map((step, index) => (
        <div key={step.num} className="flex items-center">
          <div className={`flex items-center gap-2 ${currentStep >= step.num ? 'text-[#4348AE]' : 'text-[#999]'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[14px] font-semibold ${
              currentStep > step.num 
                ? 'bg-[#4348AE] text-white' 
                : currentStep === step.num 
                  ? 'bg-[#BCC2F4] text-[#4348AE]' 
                  : 'bg-[#E5E5E5] text-[#999]'
            }`}>
              {currentStep > step.num ? '✓' : step.num}
            </div>
            <span className="hidden sm:inline text-[14px] font-medium">{step.label}</span>
          </div>
          {index < steps.length - 1 && (
            <div className={`w-8 sm:w-16 h-[2px] mx-2 ${currentStep > step.num ? 'bg-[#4348AE]' : 'bg-[#E5E5E5]'}`} />
          )}
        </div>
      ))}
    </div>
  )
}

/** Скільки точок Нової Пошти малюємо в списку одразу (решта — через пошук). */
const WAREHOUSE_SHOW_LIMIT = 300

export default function CheckoutPage() {
  const router = useRouter()
  const { items, subtotal, clearCart, giftMasks, loading: cartLoading, refreshCart, promoCode: giftPromoCode, removePromo, globeGift, clearGlobeGift, hasVitaGift, refreshVita } = useCart()
  // Піксель Meta: «Почав оформлення» — один раз, коли кошик уже завантажився.
  const [checkoutTracked, setCheckoutTracked] = useState(false)
  useEffect(() => {
    if (checkoutTracked || cartLoading || items.length === 0) return
    funnel('begin_checkout', { value:subtotal, items:items.map(i => ({item_id:i.product_id, quantity:i.quantity})) })
    metaTrack('InitiateCheckout', {
      content_ids: items.map((i) => i.product_id),
      num_items: items.reduce((n, i) => n + i.quantity, 0),
      value: subtotal,
      currency: 'UAH',
    })
    setCheckoutTracked(true)
  }, [checkoutTracked, cartLoading, items, subtotal])
  const { user: customer, discountEligible, refresh: refreshAuth } = useAuth()
  const [redirecting, setRedirecting] = useState(false)

  // Повернення кнопкою «Назад» зі сторінки оплати: браузер може показати цю сторінку
  // з кешу з вічним «Перенаправляємо на оплату…» — знімаємо його.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setRedirecting(false) }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])
  // Кошик перечитано з сервера вже на цій сторінці (а не колись раніше).
  const [cartChecked, setCartChecked] = useState(false)
  // Замовлення, з оплатою якого щось не склалося: Platon повертає покупця на
  // /checkout?order=…&payment=failed. Кошик при цьому цілий — його чистить
  // лише підтверджена оплата.
  const [failedOrderId, setFailedOrderId] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [step, setStep] = useState(1)
  // Новий крок оформлення — показуємо його з початку (на телефоні після «Продовжити»
  // сторінка лишалась унизу, біля футера).
  const prevStepRef = useRef(step)
  const errorRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (prevStepRef.current === step) return
    prevStepRef.current = step
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // На телефоні помилка вгорі сторінки не видна — прокручуємо до неї (10.12.2026).
  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [error])

  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search)
      const id = q.get('order')
      if (id && q.get('payment') === 'failed') {
        setFailedOrderId(id)
        forgetPendingPayment()
      }
    } catch {
      /* window недоступне */
    }
  }, [])

  // Наявність могла змінитися, поки покупець ходив сайтом або тримав
  // вкладку відкритою, тож перед формою перечитуємо кошик із сервера.
  useEffect(() => {
    let alive = true
    refreshCart().finally(() => {
      if (alive) setCartChecked(true)
    })
    return () => {
      alive = false
    }
  }, [refreshCart])

  // maxOrderable = 0 для неактивного товару, «Скоро в наявності» та нульового
  // залишку, тож одна умова покриває всі чотири перевірки: активність,
  // coming_soon, фактичний залишок і кількість, що його перевищує.
  // Зайву кількість кошик зменшує сам (CartContext), тож тут — лише недоступні товари.
  const cartHasProblems = items.some((i) => maxOrderable(i.product ?? {}) === 0)

  // Заповнювати форму немає сенсу — повертаємо до кошика, де видно, який саме
  // товар заважає, і показуємо причину.
  useEffect(() => {
    if (!cartLoading && cartChecked && cartHasProblems) {
      router.replace('/cart?unavailable=1')
    }
  }, [cartLoading, cartChecked, cartHasProblems, router])

  // Contact info
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')

  // Shipping
  const [shippingMethod, setShippingMethod] = useState<ShippingMethod>('nova_poshta')
  // Nova Poshta sub-type: branch (відділення) / postomat / courier (адресна доставка)
  const [npDeliveryType, setNpDeliveryType] = useState<NpDeliveryType>('branch')
  const [citySearch, setCitySearch] = useState('')
  const [cities, setCities] = useState<City[]>([])
  const [cityStatus, setCityStatus] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const [cityRetry, setCityRetry] = useState(0)
  const [selectedCity, setSelectedCity] = useState<City | null>(null)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [selectedWarehouse, setSelectedWarehouse] = useState<Warehouse | null>(null)
  const [warehouseSearch, setWarehouseSearch] = useState('')
  const [warehousesLoaded, setWarehousesLoaded] = useState(false)
  const [warehousesFailed, setWarehousesFailed] = useState(false)
  const [warehousesRetry, setWarehousesRetry] = useState(0)
  // Запасний шлях, якщо список Нової Пошти так і не завантажився: покупець
  // пише номер відділення / поштомату сам, менеджер перевірить його.
  const [manualWarehouse, setManualWarehouse] = useState('')
  const [manualWarehouseMode, setManualWarehouseMode] = useState(false)
  const [address, setAddress] = useState('')
  const [showCityDropdown, setShowCityDropdown] = useState(false)
  const [showWarehouseDropdown, setShowWarehouseDropdown] = useState(false)
  // Nova Poshta courier address (street autocomplete + house number)
  const [streetSearch, setStreetSearch] = useState('')
  const [streets, setStreets] = useState<Street[]>([])
  const [selectedStreet, setSelectedStreet] = useState('')
  const [houseNumber, setHouseNumber] = useState('')
  const [apartment, setApartment] = useState('')
  const [showStreetDropdown, setShowStreetDropdown] = useState(false)

  // Payment
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery')
  const [notes, setNotes] = useState('')
  // Рахунок ФОП: клієнт лишає номер, менеджер передзвонює й надсилає реквізити.
  // Замовлення створюється одразу — саме з цим номером.
  const [bankPhone, setBankPhone] = useState('')
  const [managerOrder, setManagerOrder] = useState('')
  const [showManagerModal, setShowManagerModal] = useState(false)
  // Wrong phone → the message sits right under the field, the cursor goes there,
  // and everything else the customer filled in stays exactly as it was.
  const phoneRef = useRef<HTMLInputElement>(null)
  const bankPhoneRef = useRef<HTMLInputElement>(null)
  const [phoneChecked, setPhoneChecked] = useState(false)
  const [bankPhoneChecked, setBankPhoneChecked] = useState(false)
  const focusField = (el: HTMLInputElement | null) => {
    if (!el) return
    el.focus({ preventScroll: true })
    // Put the field (and its message) in the upper third — clear of the sticky header.
    const top = el.getBoundingClientRect().top + window.scrollY - window.innerHeight / 3
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }

  // Prefill contact fields from the logged-in user's profile (if any), so their
  // orders carry correct name/phone/email. Only fills empty fields — never
  // overwrites what the user is currently typing.
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch('/api/auth/me')
        if (!res.ok) return
        const { user } = await res.json()
        if (!user || cancelled) return
        if (user.first_name) setFirstName((v) => v || user.first_name)
        if (user.last_name) setLastName((v) => v || user.last_name)
        if (user.email) setEmail((v) => v || user.email)
        if (user.phone) setPhone((v) => v || user.phone)
      } catch {
        /* not logged in — leave fields empty */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // Shipping cost
  // Free for carts over 2500 UAH; otherwise paid by the carrier's
  // tariff on receipt, so we don't add a fixed fee to the order total.
  const freeShipping = hasFreeShipping(subtotal)
  const {
    rate, memberApplied, memberDiscount, memberLabel, promoActive, promoLabel, promoDiscount, discount,
    comparedOffers, firstOrderSavings, promo, hasSkinOffer,
  } = useCartPricing(discountEligible)
  const total = subtotal - discount

  // Never retain a pickup number, street or suggestions for a different destination.
  function resetDestination() {
    setSelectedWarehouse(null)
    setWarehouses([])
    setWarehousesLoaded(false)
    setWarehousesFailed(false)
    setWarehouseSearch('')
    setShowWarehouseDropdown(false)
    setManualWarehouseMode(false)
    setManualWarehouse('')
    setSelectedStreet('')
    setStreetSearch('')
    setStreets([])
    setShowStreetDropdown(false)
    setHouseNumber('')
    setApartment('')
    setAddress('')
    setError(null)
  }

  useEffect(() => {
    const search = citySearch.trim()
    setCities([])
    if (search.length < 2 || selectedCity) {
      setCityStatus('idle')
      return
    }
    setCityStatus('loading')
    let alive = true
    let controller: AbortController | undefined
    const timer = setTimeout(async () => {
      for (let attempt = 0; attempt < 2 && alive; attempt++) {
        controller = new AbortController()
        const timeout = setTimeout(() => controller?.abort(), 5500)
        try {
          const res = await fetch('/api/nova-poshta/cities', {
            method: 'POST', signal: controller.signal,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ search }),
          })
          if (!res.ok) continue
          const data = await res.json()
          if (!alive) return
          if (!Array.isArray(data.cities)) continue
          setCities(data.cities)
          setCityStatus('ready')
          return
        } catch {
          if (!alive) return
        } finally {
          clearTimeout(timeout)
        }
      }
      if (alive) setCityStatus('failed')
    }, 280)
    return () => {
      alive = false
      clearTimeout(timer)
      controller?.abort()
    }
  }, [citySearch, selectedCity, cityRetry])

  // Load warehouses for the selected city — server-side search via Nova Poshta's
  // FindByString, debounced, so typing the first letters/number surfaces matches
  // across the WHOLE city (not a capped client-side list).
  useEffect(() => {
    if (!selectedCity || shippingMethod !== 'nova_poshta' || npDeliveryType === 'courier' || manualWarehouseMode || selectedWarehouse) {
      setWarehouses([])
      setWarehousesLoaded(false)
      return
    }

    setWarehouses([])
    setWarehousesLoaded(false)
    setWarehousesFailed(false)
    let alive = true
    const timer = setTimeout(async () => {
      // Збій Нової Пошти зазвичай миттєвий — тихо пробуємо ще двічі, і лише
      // тоді показуємо покупцю повідомлення (13.12.2026).
      for (let attempt = 0; attempt < 3 && alive; attempt++) {
        if (attempt > 0) await new Promise((r) => setTimeout(r, 1500 * attempt))
        if (!alive) return
        try {
          const res = await fetch('/api/nova-poshta/warehouses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cityRef: selectedCity.Ref, search: warehouseSearch, kind: npDeliveryType }),
          })
          if (res.ok) {
            const data = await res.json()
            if (!alive) return
            setWarehouses(data.warehouses || [])
            setWarehousesLoaded(true)
            return
          }
        } catch (err) {
          console.error('Failed to load warehouses:', err)
        }
      }
      if (!alive) return
      setWarehouses([])
      setWarehousesFailed(true)
    }, 300)

    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [selectedCity, shippingMethod, npDeliveryType, warehouseSearch, warehousesRetry, selectedWarehouse, manualWarehouseMode])

  // Nova Poshta courier: street autocomplete for the selected settlement (debounced).
  useEffect(() => {
    if (
      !selectedCity?.SettlementRef ||
      shippingMethod !== 'nova_poshta' ||
      npDeliveryType !== 'courier' ||
      streetSearch.trim().length < 1
    ) {
      setStreets([])
      return
    }

    setStreets([])
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/nova-poshta/streets', {
          signal: controller.signal,
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ settlementRef: selectedCity.SettlementRef, search: streetSearch }),
        })
        if (res.ok) {
          const data = await res.json()
          if (!controller.signal.aborted) setStreets(data.streets || [])
        }
      } catch (err) {
        if (!controller.signal.aborted) console.error('Failed to search streets:', err)
      }
    }, 300)

    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [selectedCity, shippingMethod, npDeliveryType, streetSearch])

  // Only split by type here — the text search is already done server-side.
  const filteredWarehouses = warehouses.filter(w =>
    npDeliveryType === 'postomat'
      ? w.CategoryOfWarehouse === 'Postomat'
      : w.CategoryOfWarehouse !== 'Postomat'
  )

  // Що саме покупець обрав для доставки — для замовлення і для зведення на кроці оплати.
  const warehouseLabel =
    shippingMethod === 'nova_poshta' && npDeliveryType !== 'courier'
      ? manualWarehouseMode && !selectedWarehouse
        ? manualWarehouse.trim()
          ? `${npDeliveryType === 'postomat' ? 'Поштомат' : 'Відділення'} №${manualWarehouse.trim().replace(/^№\s*/, '')} (вказано вручну)`
          : ''
        : selectedWarehouse?.Description || ''
      : ''
  const courierAddress = `${(selectedStreet || streetSearch).trim()}, буд. ${houseNumber}${apartment.trim() ? `, кв. ${apartment.trim()}` : ''}`

  const validateStep1 = () => {
    if (!firstName.trim()) return 'Введіть ім\'я'
    if (!lastName.trim()) return 'Введіть прізвище'
    // Email is OPTIONAL — only validate the shape if the user typed something.
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Введіть коректний email'
    }
    return null
  }

  const validateStep2 = () => {
    if (shippingMethod === 'nova_poshta') {
      if (!selectedCity) return 'Оберіть населений пункт'
      if (npDeliveryType === 'courier') {
        if (!(selectedStreet || streetSearch).trim()) return 'Вкажіть вулицю'
        if (!houseNumber.trim()) return 'Введіть номер будинку'
      } else if (manualWarehouseMode) {
        if (!/^№?\s*[1-9]\d{0,7}$/.test(manualWarehouse.trim())) return npDeliveryType === 'postomat' ? 'Вкажіть номер поштомату' : 'Вкажіть номер відділення'
      } else if (!selectedWarehouse) {
        return npDeliveryType === 'postomat' ? 'Оберіть поштомат' : 'Оберіть відділення'
      }
    }
    if (shippingMethod === 'ukrposhta') {
      if (!address.trim() || address.split(',').length < 2) return 'Введіть місто та адресу'
    }
    return null
  }

  const handleNextStep = () => {
    setError(null)
    
    if (step === 1) {
      const err = validateStep1()
      if (err) {
        setError(err)
        return
      }
      if (phoneError(phone)) {
        setPhoneChecked(true)
        focusField(phoneRef.current)
        return
      }
    } else if (step === 2) {
      const err = validateStep2()
      if (err) {
        setError(err)
        return
      }
    }
    
    if (step === 2) funnel('add_shipping_info', { shipping_tier:shippingMethod, value:total })
    setStep(step + 1)
  }

  /**
   * Веде покупця на форму Platon. Повертає текст помилки, якщо навіть
   * відкрити форму не вдалося — тоді кошик і замовлення лишаються на місці,
   * і покупець може спробувати ще раз або вибрати інший спосіб оплати.
   */
  const payWithPlaton = async (orderId: string): Promise<string | null> => {
    let payRes: Response
    try {
      payRes = await fetch('/api/platon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      })
    } catch {
      return 'Немає звʼязку з платіжним сервісом. Спробуйте ще раз або виберіть інший спосіб оплати.'
    }

    if (!payRes.ok) {
      const data = await payRes.json().catch(() => null)
      return (
        (typeof data?.message === 'string' && data.message) ||
        'Не вдалося відкрити сторінку оплати. Спробуйте ще раз або виберіть інший спосіб оплати.'
      )
    }

    const { endpoint, fields } = await payRes.json()
    const form = document.createElement('form')
    form.method = 'POST'
    form.action = endpoint
    Object.entries(fields as Record<string, string>).forEach(([name, value]) => {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = name
      input.value = String(value)
      form.appendChild(input)
    })
    document.body.appendChild(form)
    // Кошик НЕ чистимо: поки оплата не підтверджена, покупець не має нічого
    // втратити. Його очистить callback Platon після успішної оплати.
    // Якщо повернення з банку/Platon зламається, сайт однаково знайде це
    // замовлення, коли покупець відкриє його знову (PendingPaymentWatcher).
    rememberPendingPayment(orderId)
    form.submit()
    return null
  }

  /** Знімає резерв складу під замовленням, яке так і не оплатили. */
  const abandonOrder = async (orderId: string) => {
    try {
      await fetch('/api/platon/abandon', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      })
    } catch {
      /* не критично: прострочений резерв однаково знімається автоматично */
    }
  }

  const handleSubmitOrder = async () => {
    setError(null)
    if (paymentMethod === 'bank_transfer' && phoneError(bankPhone)) {
      setBankPhoneChecked(true)
      focusField(bankPhoneRef.current)
      return
    }
    // Phone saved in a profile before the check existed could still be wrong:
    // send the customer back to step 1 with only that field to fix.
    if (phoneError(phone) && !(paymentMethod === 'bank_transfer' && bankPhone.trim())) {
      setStep(1)
      setPhoneChecked(true)
      setTimeout(() => focusField(phoneRef.current), 50)
      return
    }
    setLoading(true)

    try {
      const adsAtCheckout = !!browserChoices()?.ads
      const orderData = {
        firstName,
        lastName,
        email,
        phone: paymentMethod === 'bank_transfer' && bankPhone.trim() ? bankPhone.trim() : phone,
        shippingMethod,
        npCity: selectedCity?.Ref,
        npPoint: npDeliveryType === 'courier' ? null : selectedWarehouse?.Ref,
        shippingCity: selectedCity?.Description || null,
        shippingWarehouse: warehouseLabel || null,
        shippingAddress:
          shippingMethod === 'nova_poshta' && npDeliveryType === 'courier'
            ? courierAddress
            : address || null,
        paymentMethod,
        metricVisit: currentVisit(),
        expectedTotal: total,
        promoCode: hasSkinOffer ? promo?.code : null,
        promoProof: hasSkinOffer ? promo?.proof : undefined,
        // Набір із тесту шкіри — сервер перевіряє, що він справді весь у кошику.
        promoItems: hasSkinOffer ? promo?.ids : [],
        giftPromoCode,
        // Маска зі сніжної кулі — сервер приймає лише id з переліку globeGift.ts.
        globeGiftId: globeGift?.productId ?? null,
        expectVita: hasVitaGift(total),
        notes,
        adsWithdrawal: adsAtCheckout ? withdrawalKey() : null,
        adAttribution: adsAtCheckout ? readAdAttribution() : null,
        // Звідки людина прийшла на сайт (Instagram, Google, прямий захід…) — для адмінки.
        visitSource: adsAtCheckout ? readVisitSource() : null,
        // Send ONLY product id + quantity. Server re-fetches prices and
        // computes the total — never trust client-supplied amounts.
        items: items.map(item => ({
          productId: item.product_id,
          quantity: item.quantity,
        })),
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData),
      })

      if (!res.ok) {
        // Сервер міг відповісти не JSON (наприклад, таймаут) — тоді показуємо свій текст.
        const data = await res.json().catch(() => ({ error: 'Не вдалося оформити замовлення. Спробуйте ще раз.' }))
        // Товару стало менше — підтягуємо кошик, щоб він сам зменшив кількість.
        if (data.vitaUnavailable) refreshVita()
        if (res.status === 409) {
          refreshCart().catch(() => {})
          void refreshAuth()
        }
        if (data.field === 'phone') {
          // Only the number is wrong — point at it, keep the rest of the form.
          if (paymentMethod === 'bank_transfer' && bankPhone.trim()) {
            setBankPhoneChecked(true)
            focusField(bankPhoneRef.current)
          } else {
            setStep(1)
            setPhoneChecked(true)
            setTimeout(() => focusField(phoneRef.current), 50)
          }
          setLoading(false)
          return
        }
        throw new Error(data.error || 'Помилка оформлення замовлення')
      }

      const { orderId, vitaGift } = await res.json()
      if (vitaGift) refreshVita()
      funnel('add_payment_info', { payment_type:paymentMethod, value:total })
      rememberOrder(orderId, paymentMethod, total, adsAtCheckout)

      // Промокод-подарунок, подарунок з кулі й знижка Skin Test «витрачаються» замовленням.
      // Для оплати карткою — лише після успішної оплати (на сторінці «Дякуємо»), щоб
      // покупець, який закрив сторінку оплати, не втратив їх (10.12.2026).
      const spendPerks = () => {
        if (giftPromoCode) removePromo()
        // Одна гра = одне замовлення: наступного разу кулю можна трусити знову.
        if (globeGift) clearGlobeGift()
        if (hasSkinOffer) clearSkinPromo()
      }
      if (paymentMethod !== 'platon') {
        spendPerks()
        void refreshAuth()
      }

      // Онлайн-оплата → передаємо покупця на форму Platon. Кошик лишається
      // недоторканим, поки оплата не підтверджена.
      if (paymentMethod === 'platon') {
        setRedirecting(true)
        const failure = await payWithPlaton(orderId)
        if (failure) {
          // Замовлення навіть не дійшло до оплати — не тримаємо під нього товар.
          await abandonOrder(orderId)
          setRedirecting(false)
          throw new Error(failure)
        }
        return
      }

      // Рахунок ФОП: замовлення вже в адмінці, далі з клієнтом працює менеджер.
      if (paymentMethod === 'bank_transfer') {
        await clearCart()
        setManagerOrder(orderId)
        setShowManagerModal(true)
        return
      }

      // Накладений платіж: чистимо кошик і показуємо сторінку підтвердження.
      await clearCart()
      router.push(`/orders/${orderId}/success`)
    } catch (err: any) {
      setError(
        err instanceof TypeError
          ? 'Немає зв’язку з сайтом. Перевірте інтернет і спробуйте ще раз.'
          : err?.message || 'Не вдалося оформити замовлення. Спробуйте ще раз.',
      )
    } finally {
      setLoading(false)
    }
  }

  if (showManagerModal) {
    return (
      <main className="min-h-screen bg-[#E2F9FF]">
        <section className="py-20">
          <div className="max-w-[560px] mx-auto px-6">
            <div className="bg-white rounded-[24px] p-8 sm:p-10 text-center shadow-[0_8px_28px_rgba(96,70,163,0.12)]">
              <div className="text-[56px] leading-none mb-4">🎉</div>
              <h1 className="font-bebas uppercase text-[34px] leading-[38px] sm:text-[40px] sm:leading-[44px] text-black">
                Дякуємо за замовлення!
              </h1>
              <Link href={'/orders/' + managerOrder} className="mt-4 block text-[#4348AE] underline">
                Переглянути замовлення № {managerOrder}
              </Link>
              <p className="mt-4 font-gilroy text-[16px] leading-[24px] text-[#444]">
                Найближчим часом з вами звʼяжеться наш менеджер для уточнення інформації.
              </p>
              <OrderTerms />
              <Link
                href="/catalog"
                className="mt-8 inline-flex h-[50px] px-8 items-center justify-center bg-[#4348AE] text-white font-semibold rounded-lg hover:bg-[#373B8A] transition-colors"
              >
                Повернутися до каталогу
              </Link>
            </div>
          </div>
        </section>
      </main>
    )
  }

  if (redirecting) {
    return (
      <main className="min-h-screen bg-[#E2F9FF]">
        <section className="py-20">
          <div className="max-w-[600px] mx-auto px-6 text-center">
            <div className="w-12 h-12 mx-auto mb-6 border-4 border-[#4348AE] border-t-transparent rounded-full animate-spin" />
            <h1 className="font-bebas text-[40px] text-black mb-3">Перенаправляємо на оплату…</h1>
            <p className="text-[#666]">Не закривайте сторінку — за мить відкриється захищена форма оплати Platon.</p>
          </div>
        </section>
      </main>
    )
  }

  if (failedOrderId) {
    return (
      <main className="min-h-screen bg-[#E2F9FF]">
        <section className="py-16 sm:py-20">
          <div className="max-w-[600px] mx-auto px-6 text-center">
            <svg className="w-16 h-16 mx-auto text-[#9B2C2C] mb-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <circle cx="12" cy="12" r="9" />
              <path strokeLinecap="round" d="M12 8v5M12 16h.01" />
            </svg>
            <h1 className="font-bebas text-[36px] sm:text-[44px] text-black mb-3">Оплата не пройшла</h1>
            <p className="text-[#666] font-gilroy mb-2">
              Замовлення <span className="font-semibold text-black">{failedOrderId}</span> створено,
              але оплату не завершено. Кошик збережено — нічого не втрачено.
            </p>
            <p className="text-[#666] font-gilroy text-[14px] mb-8">
              {RESERVATION_TIMER_ENABLED
                ? `Товар зарезервовано за вами ще ${RESERVATION_MINUTES} хв від моменту оформлення. Далі він повертається в продаж.`
                : 'Товар залишається зарезервованим за вами — завершити оплату можна будь-коли.'}
            </p>

            {retryError && (
              <div className="mb-6 rounded-[16px] border border-[#F5C2C2] bg-[#FDECEC] px-5 py-4 text-[14px] font-gilroy text-[#9B2C2C]">
                {retryError}
              </div>
            )}

            <div className="flex flex-col gap-3">
              <button
                type="button"
                disabled={retrying || cancelling}
                onClick={async () => {
                  setRetryError(null)
                  setRetrying(true)
                  const failure = await payWithPlaton(failedOrderId)
                  if (failure) {
                    setRetrying(false)
                    setRetryError(failure)
                  }
                }}
                className="h-[52px] bg-[#4348AE] text-white font-semibold rounded-lg hover:bg-[#373B8A] transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {retrying ? 'Відкриваємо оплату…' : 'Спробувати оплатити ще раз'}
              </button>
              <button
                type="button"
                disabled={retrying || cancelling}
                onClick={async () => {
                  setCancelling(true)
                  // Знімаємо резерв одразу, щоб товар не чекав кінця строку.
                  await abandonOrder(failedOrderId)
                  await refreshCart()
                  router.replace('/cart')
                }}
                className="h-[52px] bg-white border border-black text-black font-semibold rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {cancelling ? 'Скасовуємо…' : 'Скасувати замовлення і повернутися до кошика'}
              </button>
            </div>
          </div>
        </section>
        <Footer />
      </main>
    )
  }

  if (cartLoading || !cartChecked) {
    return (
      <main className="min-h-screen bg-[#E2F9FF]">
        <section className="py-20">
          <div className="max-w-[600px] mx-auto px-6 text-center">
            <div className="w-12 h-12 mx-auto mb-6 border-4 border-[#4348AE] border-t-transparent rounded-full animate-spin" />
            <h1 className="font-bebas text-[40px] text-black mb-3">Завантаження…</h1>
            <p className="text-[#666]">Перевіряємо наявність товарів у вашому кошику.</p>
          </div>
        </section>
      </main>
    )
  }

  if (cartHasProblems) {
    return (
      <main className="min-h-screen bg-[#E2F9FF]">
        <section className="py-20">
          <div className="max-w-[600px] mx-auto px-6 text-center">
            <div className="w-12 h-12 mx-auto mb-6 border-4 border-[#4348AE] border-t-transparent rounded-full animate-spin" />
            <h1 className="font-bebas text-[40px] text-black mb-3">Повертаємо до кошика…</h1>
            <p className="text-[#666]">
              Деякі товари у вашому кошику вже недоступні або їх залишилося менше.
            </p>
          </div>
        </section>
      </main>
    )
  }

  if (items.length === 0) {
    return (
      <main className="min-h-screen bg-[#E2F9FF]">
        <section className="py-20">
          <div className="max-w-[600px] mx-auto px-6 text-center">
            <svg className="w-20 h-20 mx-auto text-[#BBBBBB] mb-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <h1 className="font-bebas text-[40px] text-black mb-4">Кошик порожній</h1>
            <p className="text-[#666] mb-8">Додайте товари до кошика, щоб оформити замовлення</p>
            <Link
              href="/catalog"
              className="inline-block px-10 py-4 bg-[#4348AE] text-white font-semibold rounded-lg hover:bg-[#373B8A] transition-colors"
            >
              Перейти до каталогу
            </Link>
          </div>
        </section>
        <Footer />
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#E2F9FF]">
      <section className="pt-4 pb-8 sm:py-12">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          {/* Breadcrumbs */}
          <nav className="hidden sm:flex items-center gap-1.5 text-[14px] text-[#666666] mb-6">
            <Link href="/" className="hover:text-[#4348AE] transition-colors">Головна</Link>
            <svg className="w-3.5 h-3.5 text-[#BBBBBB]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 18l6-6-6-6"/></svg>
            <Link href="/cart" className="hover:text-[#4348AE] transition-colors">Кошик</Link>
            <svg className="w-3.5 h-3.5 text-[#BBBBBB]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 18l6-6-6-6"/></svg>
            <span className="text-black font-medium">Оформлення замовлення</span>
          </nav>

          <div className="mb-3 flex items-center justify-between text-sm sm:hidden">
            <Link href="/cart" className="py-1 text-[#4348AE]">← Кошик</Link>
            <a href="#checkout-summary" className="font-semibold text-[#4348AE] underline underline-offset-4">Товари на {total.toLocaleString('uk-UA')} ₴</a>
          </div>
          <h1 className="font-bebas uppercase text-black text-[30px] sm:text-[56px] leading-tight mb-4 sm:mb-8">
            Оформлення замовлення
          </h1>

          <StepIndicator currentStep={step} />

          {error && (
            <div ref={errorRef} role="alert" className="mb-6 scroll-mt-28 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600 text-[14px]">
              {error}
            </div>
          )}

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Form */}
            <div data-clarity-mask="true" className="min-w-0 flex-grow">
              <div className="bg-[#E2F9FF] rounded-[24px] p-3 sm:p-8 shadow-sm">
                {/* Step 1: Contact Info */}
                {step === 1 && (
                  <div>
                    <h2 className="font-bebas text-[28px] text-black mb-2">Контактна інформація</h2>
                    {!customer && <p className="text-sm text-[#454565] mb-4">Замовити можна без реєстрації.</p>}
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[14px] text-[#666] mb-2" htmlFor="contact-firstName">Ім'я *</label>
                        <input
                          id="contact-firstName" name="firstName" autoComplete="given-name" type="text"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                          placeholder="Ваше ім'я"
                        />
                      </div>
                      <div>
                        <label className="block text-[14px] text-[#666] mb-2" htmlFor="contact-lastName">Прізвище *</label>
                        <input
                          id="contact-lastName" name="lastName" autoComplete="family-name" type="text"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                          placeholder="Ваше прізвище"
                        />
                      </div>
                    </div>

                    <div className="mt-4">
                      <label className="block text-[14px] text-[#666] mb-2" htmlFor="contact-email">Email <span className="text-[#999]">(необов'язково)</span></label>
                      <input
                        id="contact-email" name="email" autoComplete="email" type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                        placeholder="your@email.com"
                      />
                      <p className="text-sm text-[#666] mt-1">Після оформлення фіскального чека надішлемо його на цю адресу.</p>
                    </div>

                    <div className="mt-4">
                      <label className="block text-[14px] text-[#666] mb-2" htmlFor="contact-phone">Телефон *</label>
                      <PhoneInput ref={phoneRef} id="contact-phone" name="phone" value={phone} onChange={setPhone} required showError={phoneChecked} />
                    </div>

                    {firstOrderSavings > 0 && (
                      <RegisterOffer rate={rate} email={email} savings={firstOrderSavings} />
                    )}

                    <button
                      onClick={handleNextStep}
                      className="mt-5 w-full sm:w-auto px-5 sm:px-12 py-4 bg-[#4348AE] text-white font-semibold rounded-lg hover:bg-[#373B8A] transition-colors"
                    >
                      Продовжити
                    </button>
                  </div>
                )}

                {/* Step 2: Shipping */}
                {step === 2 && (
                  <div>
                    <h2 className="font-bebas text-[28px] text-black mb-6">Спосіб доставки</h2>

                    {/* Shipping Method Selection */}
                    <div className="space-y-3 mb-8">
                      {/* Nova Poshta */}
                      <label className={`flex items-center gap-2 p-3 sm:gap-4 sm:p-4 border rounded-lg cursor-pointer transition-colors ${
                        shippingMethod === 'nova_poshta' ? 'border-[#4348AE] bg-[#F5F3FF]' : 'border-[#E5E5E5] hover:border-[#BBBBBB]'
                      }`}>
                        <input
                          type="radio"
                          name="shipping"
                          checked={shippingMethod === 'nova_poshta'}
                          onChange={() => {
                            setShippingMethod('nova_poshta')
                            setSelectedWarehouse(null)
                          }}
                          className="w-5 h-5 shrink-0 accent-[#4348AE]"
                        />
                        <Image src="/icons/nova-poshta.png" alt="Нова Пошта" width={500} height={179} className="shrink-0 h-7 sm:h-9 w-auto" />
                        <span className="ml-auto text-right text-sm text-[#454565]">
                          {freeShipping ? 'Безкоштовно' : 'За тарифами перевізника'}
                        </span>
                      </label>

                    </div>

                    {/* City & Warehouse/Address Selection */}
                    <div className="space-y-4">
                        {/* Nova Poshta: delivery type → settlement → warehouse / postomat / address */}
                        {shippingMethod === 'nova_poshta' && (
                          <>
                            {/* Delivery type */}
                            <div>
                              <label className="block text-[14px] text-[#666] mb-2">Тип доставки *</label>
                              <div className="grid grid-cols-3 gap-2">
                                {([
                                  { v: 'branch', label: 'Відділення' },
                                  { v: 'postomat', label: 'Поштомат' },
                                  { v: 'courier', label: "Кур'єр" },
                                ] as const).map((opt) => (
                                  <button
                                    key={opt.v}
                                    type="button"
                                    onClick={() => {
                                      if (opt.v === npDeliveryType) return
                                      resetDestination()
                                      setNpDeliveryType(opt.v)
                                    }}
                                    className={`min-h-[44px] px-0 sm:px-2 rounded-lg border text-[13px] sm:text-[14px] font-gilroy transition-colors ${
                                      npDeliveryType === opt.v
                                        ? 'border-[#4348AE] bg-[#F5F3FF] text-[#4348AE] font-semibold'
                                        : 'border-[#BBBBBB] text-black hover:border-[#999]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Settlement */}
                            <div className="relative">
                              <label className="block text-[14px] text-[#666] mb-2" htmlFor="delivery-city">Населений пункт *</label>
                              <input
                                type="text"
                                value={selectedCity ? selectedCity.Description : citySearch}
                                onChange={(e) => {
                                  resetDestination()
                                  setCities([])
                                  setCitySearch(e.target.value)
                                  setSelectedCity(null)
                                  setShowCityDropdown(true)
                                }}
                                onFocus={(e) => { e.target.select(); setShowCityDropdown(true) }}
                                className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                                id="delivery-city" autoComplete="off" placeholder="Введіть місто або село"
                              />
                              {showCityDropdown && !selectedCity && citySearch.trim().length >= 2 && (
                                <div role="status" className="mt-1 text-sm text-[#454565]">
                                  {cityStatus === 'loading' && 'Шукаємо населений пункт…'}
                                  {cityStatus === 'ready' && !cities.length && 'Не знайдено. Перевірте назву або введіть перші кілька літер українською.'}
                                  {cityStatus === 'failed' && (
                                    <div className="rounded-lg bg-white p-3">
                                      <p>Нова пошта не відповідає. Введені дані залишилися у формі.</p>
                                      <button type="button" onClick={() => setCityRetry(v => v + 1)} className="py-2 font-semibold text-[#4348AE] underline">Повторити пошук</button>
                                      <a href="https://t.me/Eonni_KC" target="_blank" rel="noreferrer" className="block text-[#4348AE] underline">Допомога в Telegram ↗</a>
                                    </div>
                                  )}
                                </div>
                              )}
                              {showCityDropdown && cities.length > 0 && (
                                <div className="absolute z-10 w-full mt-1 bg-[#E2F9FF] border border-[#E5E5E5] rounded-lg shadow-lg max-h-[200px] overflow-y-auto">
                                  {cities.map((city) => (
                                    <button
                                      key={city.SettlementRef || city.Ref}
                                      type="button"
                                      onClick={() => {
                                        resetDestination()
                                        setSelectedCity(city)
                                        setCitySearch('')
                                        setShowCityDropdown(false)
                                      }}
                                      className="w-full px-4 py-3 text-left hover:bg-[#F8F7FB] transition-colors"
                                    >
                                      <span className="font-medium">{city.Description}</span>
                                      {city.AreaDescription && !city.Description?.includes(city.AreaDescription) && (
                                        <span className="text-[13px] text-[#666] ml-2">{city.AreaDescription} обл.</span>
                                      )}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Branch / Postomat selection */}
                            {selectedCity && npDeliveryType !== 'courier' && (
                              <div className="relative">
                                <label className="block text-[14px] text-[#666] mb-2">
                                  {npDeliveryType === 'postomat' ? 'Поштомат *' : 'Відділення *'}
                                </label>
                                <input
                                  type="text"
                                  hidden={manualWarehouseMode}
                                  value={selectedWarehouse ? selectedWarehouse.Description : warehouseSearch}
                                  onChange={(e) => {
                                    setWarehouses([])
                                    setWarehousesLoaded(false)
                                    setWarehouseSearch(e.target.value)
                                    setSelectedWarehouse(null)
                                    setShowWarehouseDropdown(true)
                                  }}
                                  onFocus={(e) => { e.target.select(); setShowWarehouseDropdown(true) }}
                                  className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                                  placeholder={npDeliveryType === 'postomat' ? 'Оберіть поштомат або введіть номер' : 'Оберіть відділення або введіть номер'}
                                />
                                {showWarehouseDropdown && warehousesLoaded && filteredWarehouses.length > 0 && (
                                  <div className="mt-1 w-full rounded-lg border border-[#DCD4F5] bg-white max-h-[220px] overflow-y-auto">
                                    {filteredWarehouses.length > WAREHOUSE_SHOW_LIMIT && (
                                      <p className="px-4 py-2 text-[13px] text-[#666] border-b border-[#F0F0F0]">
                                        Усього {filteredWarehouses.length} {npDeliveryType === 'postomat' ? 'поштоматів' : 'відділень'} — введіть номер або вулицю, щоб швидко знайти свій.
                                      </p>
                                    )}
                                    {filteredWarehouses.slice(0, WAREHOUSE_SHOW_LIMIT).map((warehouse) => (
                                      <button
                                        key={warehouse.Ref}
                                        type="button"
                                        onClick={() => {
                                          setSelectedWarehouse(warehouse)
                                          setWarehouseSearch('')
                                          setShowWarehouseDropdown(false)
                                        }}
                                        className="w-full px-4 py-3 text-left hover:bg-[#F8F7FB] transition-colors border-b border-[#F0F0F0] last:border-0"
                                      >
                                        <span className="text-[14px]">{warehouse.Description}</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                                {selectedCity && !warehousesLoaded && !warehousesFailed && !selectedWarehouse && !manualWarehouseMode && (
                                  <p className="mt-2 text-[13px] text-[#999]">Завантажуємо {npDeliveryType === 'postomat' ? 'поштомати' : 'відділення'}…</p>
                                )}
                                {warehousesFailed && !selectedWarehouse && !manualWarehouseMode && (
                                  <div className="mt-2 rounded-lg border border-[#F5D0A9] bg-[#FFF7ED] px-4 py-3 text-[13px] text-[#9A3412]">
                                    Нова Пошта зараз відповідає повільно.{' '}
                                    <button type="button" className="underline font-medium" onClick={() => setWarehousesRetry((n) => n + 1)}>
                                      Спробувати ще раз
                                    </button>{' '}
                                    або{' '}
                                    <button type="button" className="underline font-medium" onClick={() => { setManualWarehouseMode(true); setShowWarehouseDropdown(false) }}>
                                      вказати номер {npDeliveryType === 'postomat' ? 'поштомату' : 'відділення'} вручну
                                    </button>
                                  </div>
                                )}
                                {!selectedWarehouse && !manualWarehouseMode && !warehousesFailed && (
                                  <button
                                    type="button"
                                    className="mt-2 text-[13px] text-[#4348AE] underline"
                                    onClick={() => { setManualWarehouseMode(true); setShowWarehouseDropdown(false) }}
                                  >
                                    Не знаходите своє? Вкажіть номер вручну
                                  </button>
                                )}
                                {manualWarehouseMode && !selectedWarehouse && (
                                  <div className="mt-3 rounded-lg border border-[#DCD4F5] bg-[#F5F3FF] p-4">
                                    <label className="block text-[14px] text-[#666] mb-2">
                                      Номер {npDeliveryType === 'postomat' ? 'поштомату' : 'відділення'} *
                                    </label>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      value={manualWarehouse}
                                      onChange={(e) => setManualWarehouse(e.target.value)}
                                      className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors bg-white"
                                      placeholder="Наприклад, 25"
                                    />
                                    <p className="mt-2 text-[13px] text-[#666]">Ми перевіримо адресу і за потреби уточнимо її телефоном.</p>
                                    <button
                                      type="button"
                                      className="mt-2 text-[13px] text-[#4348AE] underline"
                                      onClick={() => { setManualWarehouseMode(false); setManualWarehouse(''); setWarehousesRetry((n) => n + 1) }}
                                    >
                                      Обрати зі списку
                                    </button>
                                  </div>
                                )}
                                {showWarehouseDropdown && warehousesLoaded && filteredWarehouses.length === 0 && (
                                  <p className="mt-2 text-[13px] text-[#999]">{warehouseSearch ? 'Нічого не знайдено за цим запитом.' : (npDeliveryType === 'postomat' ? 'У цьому населеному пункті поштоматів не знайдено — оберіть відділення.' : 'У цьому населеному пункті відділень не знайдено.')}</p>
                                )}
                              </div>
                            )}

                            {/* Courier: street autocomplete + house number */}
                            {selectedCity && npDeliveryType === 'courier' && (
                              <>
                                <div className="relative">
                                  <label className="block text-[14px] text-[#666] mb-2">Вулиця *</label>
                                  <input
                                    type="text"
                                    value={selectedStreet || streetSearch}
                                    onChange={(e) => {
                                      setStreetSearch(e.target.value)
                                      setSelectedStreet('')
                                      setShowStreetDropdown(true)
                                    }}
                                    onFocus={(e) => { e.target.select(); setShowStreetDropdown(true) }}
                                    className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                                    placeholder="Почніть вводити назву вулиці"
                                  />
                                  {showStreetDropdown && streets.length > 0 && (
                                    <div className="absolute z-10 w-full mt-1 bg-[#E2F9FF] border border-[#E5E5E5] rounded-lg shadow-lg max-h-[250px] overflow-y-auto">
                                      {streets.map((street) => (
                                        <button
                                          key={street.Ref}
                                          type="button"
                                          onClick={() => {
                                            setSelectedStreet(street.Description)
                                            setStreetSearch('')
                                            setShowStreetDropdown(false)
                                          }}
                                          className="w-full px-4 py-3 text-left hover:bg-[#F8F7FB] transition-colors border-b border-[#F0F0F0] last:border-0"
                                        >
                                          <span className="text-[14px]">{street.Description}</span>
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <label className="block text-[14px] text-[#666] mb-2">Будинок *</label>
                                    <input
                                      type="text"
                                      value={houseNumber}
                                      onChange={(e) => setHouseNumber(e.target.value)}
                                      className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                                      placeholder="12А"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[14px] text-[#666] mb-2">Кв. <span className="text-[#999]">(необов'язково)</span></label>
                                    <input
                                      type="text"
                                      value={apartment}
                                      onChange={(e) => setApartment(e.target.value)}
                                      className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                                      placeholder="5"
                                    />
                                  </div>
                                </div>
                                <p className="mt-2 text-[13px] text-[#999]">Кур&apos;єр Нової Пошти привезе замовлення за вказаною адресою.</p>
                              </>
                            )}
                          </>
                        )}

                        {/* Address for Ukrposhta */}
                        {shippingMethod === 'ukrposhta' && (
                          <>
                            <div>
                              <label className="block text-[14px] text-[#666] mb-2">Місто *</label>
                              <input
                                type="text"
                                value={address.split(',')[0] || ''}
                                onChange={(e) => {
                                  const parts = address.split(',')
                                  parts[0] = e.target.value
                                  setAddress(parts.join(','))
                                }}
                                className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                                placeholder="Введіть назву міста"
                              />
                            </div>
                            <div>
                              <label className="block text-[14px] text-[#666] mb-2">Адреса відділення або індекс *</label>
                              <input
                                type="text"
                                value={address.split(',').slice(1).join(',').trim() || ''}
                                onChange={(e) => {
                                  const city = address.split(',')[0] || ''
                                  setAddress(city ? `${city}, ${e.target.value}` : e.target.value)
                                }}
                                className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors"
                                placeholder="Вул. Хрещатик, 1 або індекс 01001"
                              />
                            </div>
                            <p className="text-[13px] text-[#999]">
                              Вкажіть адресу найближчого відділення Укрпошти або поштовий індекс для доставки
                            </p>
                          </>
                        )}
                    </div>

                    <div className="mt-6 flex items-stretch gap-2 sm:mt-8 sm:gap-4">
                      <button
                        onClick={() => setStep(1)}
                        className="px-3 sm:px-8 py-3 sm:py-4 border border-[#BBBBBB] text-black rounded-lg hover:bg-[#F8F7FB] transition-colors"
                      >
                        Назад
                      </button>
                      <button
                        onClick={handleNextStep}
                        className="min-w-0 flex-grow sm:flex-grow-0 px-2 sm:px-12 py-3 sm:py-4 bg-[#4348AE] text-white font-semibold rounded-lg hover:bg-[#373B8A] transition-colors"
                      >
                        Продовжити
                      </button>
                    </div>
                  </div>
                )}

                {/* Step 3: Payment */}
                {step === 3 && (
                  <div>
                    <div className="mb-4 rounded-2xl border border-[#DCD4F5] bg-white/70 p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-bebas text-[22px] leading-none text-black">Перевірте товари</h3>
                        <Link href="/cart" className="text-sm text-[#4348AE] underline">Змінити кошик</Link>
                      </div>
                      <p className="mt-2 text-sm text-[#454565]">
                        {items.some(i => /booster pro/i.test(i.product?.name ?? ''))
                          ? 'Звірте модель Booster Pro, колір, комплектацію й кількість.'
                          : 'Звірте назву, об’єм і кількість. Зверніть увагу, чи обрали ви одну штуку, чи набір.'}
                      </p>
                      <ul className="mt-2 divide-y divide-[#DCD4F5] text-sm lg:hidden">
                        {items.map(i => (
                          <li key={i.id} className="flex gap-3 py-2">
                            <span className="shrink-0 font-semibold">{i.quantity} ×</span>
                            <span className="min-w-0 break-words">{i.product?.name}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {/* 13.12.2026: коротке зведення даних перед підтвердженням — з можливістю змінити. */}
                    <div className="mb-8 rounded-[16px] border border-[#DCD4F5] bg-white/70 p-4 sm:p-5">
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <h3 className="font-bebas text-[22px] leading-none text-black">Перевірте дані</h3>
                      </div>
                      <dl className="space-y-2.5 text-[14px] leading-[20px]">
                        <div className="flex gap-3 max-[480px]:flex-wrap max-[480px]:gap-1">
                          <dt className="w-[96px] flex-shrink-0 text-[#666]">Одержувач</dt>
                          <dd className="flex-1 min-w-0 text-black break-words max-[480px]:order-last max-[480px]:basis-full [overflow-wrap:anywhere]">{`${firstName} ${lastName}`.trim()}</dd>
                          <button type="button" onClick={() => setStep(1)} className="ml-auto flex-shrink-0 text-[13px] text-[#4348AE] underline">Змінити</button>
                        </div>
                        <div className="flex gap-3 max-[480px]:flex-wrap max-[480px]:gap-1">
                          <dt className="w-[96px] flex-shrink-0 text-[#666]">Телефон</dt>
                          <dd className="flex-1 min-w-0 text-black break-words max-[480px]:order-last max-[480px]:basis-full [overflow-wrap:anywhere]">{phone}{email.trim() ? <span className="text-[#666]"> · {email.trim()}</span> : null}</dd>
                        </div>
                        <div className="flex gap-3 max-[480px]:flex-wrap max-[480px]:gap-1">
                          <dt className="w-[96px] flex-shrink-0 text-[#666]">Місто</dt>
                          <dd className="flex-1 min-w-0 text-black break-words max-[480px]:order-last max-[480px]:basis-full [overflow-wrap:anywhere]">
                            {shippingMethod === 'nova_poshta'
                              ? selectedCity
                                ? `${selectedCity.Description}${selectedCity.AreaDescription && !selectedCity.Description?.includes(selectedCity.AreaDescription) ? `, ${selectedCity.AreaDescription} обл.` : ''}`
                                : '—'
                              : address.split(',')[0]?.trim() || '—'}
                          </dd>
                          <button type="button" onClick={() => setStep(2)} className="ml-auto flex-shrink-0 text-[13px] text-[#4348AE] underline">Змінити</button>
                        </div>
                        <div className="flex gap-3 max-[480px]:flex-wrap max-[480px]:gap-1">
                          <dt className="w-[96px] flex-shrink-0 text-[#666]">
                            {shippingMethod === 'nova_poshta'
                              ? npDeliveryType === 'courier' ? 'Адреса' : npDeliveryType === 'postomat' ? 'Поштомат' : 'Відділення'
                              : 'Адреса'}
                          </dt>
                          <dd className="flex-1 min-w-0 text-black break-words max-[480px]:order-last max-[480px]:basis-full [overflow-wrap:anywhere]">
                            {shippingMethod === 'nova_poshta'
                              ? npDeliveryType === 'courier' ? `Кур'єр: ${courierAddress}` : warehouseLabel || '—'
                              : address.split(',').slice(1).join(',').trim() || '—'}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <h2 className="font-bebas text-[28px] text-black mb-6">Спосіб оплати</h2>

                    <div className="space-y-3 mb-8">
                      {/* Cash on Delivery */}
                      <label className={`flex items-center gap-2 p-3 sm:gap-4 sm:p-4 border rounded-lg cursor-pointer transition-colors ${
                        paymentMethod === 'cash_on_delivery' ? 'border-[#4348AE] bg-[#F5F3FF]' : 'border-[#E5E5E5] hover:border-[#BBBBBB]'
                      }`}>
                        <input
                          type="radio"
                          name="payment"
                          checked={paymentMethod === 'cash_on_delivery'}
                          onChange={() => setPaymentMethod('cash_on_delivery')}
                          className="w-5 h-5 shrink-0 accent-[#4348AE]"
                        />
                        <div className="w-10 h-10 bg-[#FEF3C7] rounded-lg flex items-center justify-center flex-shrink-0">
                          <svg className="w-5 h-5 text-[#B45309]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                          </svg>
                        </div>
                        <div className="flex-grow">
                          <p className="font-medium">Накладений платіж</p>
                          <p className="text-[13px] text-[#666]">Оплата при отриманні, без передоплати</p>
                        </div>
                      </label>

                      {paymentMethod === 'cash_on_delivery' && (
                        <div className="p-4 border border-[#F5E1B0] bg-[#FFFBEB] rounded-lg text-[13px] leading-[20px] text-[#6B4E16]">
                          <p>• Сума за товари при отриманні становить <span className="font-semibold">₴{total.toFixed(0)}</span>.</p>
                          <p>• Передоплата не потрібна.</p>
                          <p>
                            • Нова Пошта додатково бере свою комісію за грошовий переказ: ~20 ₴ + 2% від суми
                            {total > 0 && <> (для цього замовлення ≈ {Math.round(20 + total * 0.02)} ₴)</>}.
                          </p>
                          <p>• {freeShipping ? 'Доставка для вас безкоштовна.' : 'Вартість доставки — за тарифами Нової Пошти, сплачується при отриманні.'}</p>
                        </div>
                      )}

                      {/* Platon — hosted form: card / Apple Pay / Google Pay / Privat24 / installments */}
                      <label className={`flex items-center gap-2 p-3 sm:gap-4 sm:p-4 border rounded-lg cursor-pointer transition-colors ${
                        paymentMethod === 'platon' ? 'border-[#4348AE] bg-[#F5F3FF]' : 'border-[#E5E5E5] hover:border-[#BBBBBB]'
                      }`}>
                        <input
                          type="radio"
                          name="payment"
                          checked={paymentMethod === 'platon'}
                          onChange={() => setPaymentMethod('platon')}
                          className="w-5 h-5 shrink-0 accent-[#4348AE]"
                        />
                        <span className="text-[28px] flex-shrink-0 leading-none">💳</span>
                        <div className="flex-grow">
                          <p className="font-medium">Оплата карткою онлайн</p>
                          <p className="text-[13px] text-[#666]">Visa, Mastercard, Apple Pay, Google Pay, Privat24, оплата частинами</p>
                        </div>
                      </label>

                      {/* Рахунок ФОП — менеджер передзвонює й надсилає реквізити */}
                      <label className={`flex items-center gap-2 p-3 sm:gap-4 sm:p-4 border rounded-lg cursor-pointer transition-colors ${
                        paymentMethod === 'bank_transfer' ? 'border-[#4348AE] bg-[#F5F3FF]' : 'border-[#E5E5E5] hover:border-[#BBBBBB]'
                      }`}>
                        <input
                          type="radio"
                          name="payment"
                          checked={paymentMethod === 'bank_transfer'}
                          onChange={() => { setPaymentMethod('bank_transfer'); setBankPhone((v) => v || phone) }}
                          className="w-5 h-5 shrink-0 accent-[#4348AE]"
                        />
                        <span className="text-[28px] flex-shrink-0 leading-none">🏦</span>
                        <div className="flex-grow">
                          <p className="font-medium">Оплата на розрахунковий рахунок ФОП</p>
                          <p className="text-[13px] text-[#666]">Менеджер звʼяжеться з вами та надішле реквізити</p>
                        </div>
                      </label>

                      {paymentMethod === 'bank_transfer' && (
                        <div className="p-4 border border-[#DCD4F5] bg-[#F5F3FF] rounded-lg">
                          <label className="block text-[14px] text-[#666] mb-2">Номер телефону для звʼязку</label>
                          <PhoneInput ref={bankPhoneRef} value={bankPhone} onChange={setBankPhone} required showError={bankPhoneChecked} />
                          <p className="mt-2 text-[13px] text-[#666]">
                            Ми зателефонуємо, уточнимо деталі замовлення та надішлемо реквізити для оплати.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Notes */}
                    <div className="mb-8">
                      <label className="block text-[14px] text-[#666] mb-2">Коментар до замовлення</label>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={3}
                        className="w-full px-4 py-3 border border-[#BBBBBB] rounded-lg font-gilroy text-[16px] outline-none focus:border-[#4348AE] transition-colors resize-none"
                        placeholder="Додаткова інформація..."
                      />
                    </div>

                    <div className="mt-6 border-t border-[#C4DCE5] pt-4 lg:hidden">
                      <p className="flex justify-between gap-2 font-semibold"><span>За товари</span><span>{total.toLocaleString('uk-UA')} ₴</span></p>
                      <p className="mt-1 text-sm text-[#454565]">{freeShipping ? 'Безкоштовна доставка' : 'Доставка за тарифами Нової пошти'}</p>
                      {paymentMethod === 'cash_on_delivery' && <p className="text-sm text-[#454565]">Окремо за післяплату ≈ {(20 + total * 0.02).toFixed(2)} ₴</p>}
                    </div>
                    <OrderTerms summary={{
                      lines: items.map(i => i.quantity + ' × ' + (i.product?.name ?? 'Товар') + ' — ' + ((i.product?.sale_price ?? 0) * i.quantity).toFixed(2) + ' грн до знижок на замовлення'),
                      total,
                      payment: paymentMethod === 'cash_on_delivery'
                        ? 'Післяплата. Додаткова комісія орієнтовно ' + (20 + total * 0.02).toFixed(2) + ' грн'
                        : paymentMethod === 'platon' ? 'Оплата карткою онлайн' : 'Оплата за реквізитами за погодженням із менеджером',
                      delivery: freeShipping ? 'Безкоштовна доставка' : 'Доставка за тарифами Нової пошти залежно від напрямку, способу й параметрів посилки',
                    }} />
                    <div className="mt-4 flex items-stretch gap-2 sm:mt-8 sm:gap-4">
                      <button
                        disabled={loading}
                        onClick={() => setStep(2)}
                        className="px-3 sm:px-8 py-3 sm:py-4 border border-[#BBBBBB] text-black rounded-lg hover:bg-[#F8F7FB] transition-colors"
                      >
                        Назад
                      </button>
                      <button
                        onClick={handleSubmitOrder}
                        disabled={loading}
                        className="min-w-0 flex-grow sm:flex-grow-0 px-2 sm:px-12 py-3 sm:py-4 bg-[#4348AE] text-white font-semibold rounded-lg hover:bg-[#373B8A] transition-colors disabled:opacity-50"
                      >
                        {loading
                          ? 'Оформлення...'
                          : paymentMethod === 'bank_transfer'
                            ? 'Звʼязатися зі мною'
                            : 'Підтвердити замовлення'}
                      </button>
                </div>
                </div>
                )}
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:w-[380px] flex-shrink-0">
              <div className="bg-[#E2F9FF] rounded-[24px] p-6 shadow-sm sticky top-28">
                <h3 id="checkout-summary" className="scroll-mt-28 font-bebas text-[24px] text-black mb-4">Ваше замовлення</h3>

                {/* Items */}
                <div className="max-h-[250px] overflow-y-auto mb-4">
                  {items.map((item) => (
                    <div key={item.id} className="flex gap-3 py-3 border-b border-[#F0F0F0] last:border-0">
                      <div className="relative w-[50px] h-[50px] bg-[#F8F7FB] rounded-lg overflow-hidden flex-shrink-0">
                        {item.product?.image_url && (
                          <Image
                            src={item.product.image_url}
                            alt={item.product.name}
                            fill
                            className="object-cover"
                          />
                        )}
                        <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#4348AE] text-white text-[11px] rounded-full flex items-center justify-center">
                          {item.quantity}
                        </span>
                      </div>
                      <div className="flex-grow min-w-0">
                        <p className="text-[13px] text-black break-words">{item.product?.name}</p>
                        <p className="text-[13px] text-[#454565]">Кількість — {item.quantity}</p>
                        <PriceException product={item.product} />
                        <p className="text-[13px] font-medium mt-1">₴{((item.product?.sale_price || 0) * item.quantity).toFixed(0)}</p>
                      </div>
                    </div>
                  ))}

                  {/* Gift masks (free) */}
                  {giftMasks.map((g) => (
                    <div key={`gift-${g.seq}`} className="flex gap-3 py-3 border-b border-[#F0F0F0] last:border-0">
                      <div className="relative w-[50px] h-[50px] bg-white rounded-lg overflow-hidden flex-shrink-0 ring-1 ring-[#FFD6E6]">
                        <Image src={g.image} alt={g.name} fill className="object-cover" sizes="50px" />
                      </div>
                      <div className="flex-grow min-w-0">
                        <p className="text-[13px] text-black line-clamp-2">{g.name}</p>
                        <p className="text-[12px] font-semibold text-[#E84A8A] mt-1">Подарунок · ₴0</p>
                      </div>
                    </div>
                  ))}

                  <VitaGiftRow total={total} />
                  <PromoGiftRow compact />
                  <GlobeGiftRow compact />
                </div>

                {/* Totals */}
                <div className="space-y-2 py-4 border-t border-[#E5E5E5]">
                  <div className="flex justify-between text-[14px]">
                    <span className="text-[#666]">Товари</span>
                    <span>₴{subtotal.toFixed(0)}</span>
                  </div>
                  {comparedOffers && <p className="text-sm text-[#454565]">Застосовано вигіднішу зі знижок за перше замовлення та Skin Test.</p>}
                  {memberApplied && (
                    <div className="flex justify-between text-[14px] font-semibold text-[#E84A8A]">
                      <span>{memberLabel}</span>
                      <span>−₴{memberDiscount.toFixed(0)}</span>
                    </div>
                  )}
                  {promoActive && (
                    <div className="flex justify-between text-[14px] font-semibold text-[#E84A8A]">
                      <span>{promoLabel}</span>
                      <span>−₴{promoDiscount.toFixed(0)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[14px]">
                    <span className="text-[#666]">Доставка</span>
                    <span>{freeShipping ? <span className="text-[#059669]">Безкоштовно</span> : <span className="text-[#666]">За тарифами перевізника</span>}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-[#E5E5E5]">
                  <span className="font-medium">Разом:</span>
                  <span className="font-bebas text-[28px]">₴{total.toFixed(0)}</span>
                </div>
                {step === 3 && paymentMethod === 'cash_on_delivery' && shippingMethod === 'nova_poshta' &&
                  <p className="mt-3 text-sm text-[#555]">Окремо перевізнику за післяплату ≈ {(20 + total * 0.02).toFixed(2)} ₴</p>}
                <a className="mt-4 block text-center text-sm underline text-[#4348AE]" target="_blank" rel="noreferrer" href="https://t.me/Eonni_KC">Потрібна допомога? Напишіть нам у Telegram ↗</a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  )
}
