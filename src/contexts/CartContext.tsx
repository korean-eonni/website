'use client'

import { currentVisit } from '@/lib/visitMetrics'
import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react'
import { giftCountForSubtotal, giftMasksForSubtotal, GiftLine } from '@/lib/giftMasks'
import { funnel } from '@/components/analytics/PurchaseTracker'
import { metaTrack } from '@/lib/metaPixel'
import { loadSession } from '@/lib/sessionBootstrap'
import { PROMO_MIN_SUBTOTAL } from '@/lib/promoCodes'
import { GLOBE_GIFT_KEY, globeGiftById, GlobeGift } from '@/lib/globeGift'
import { CART_ADDED_EVENT } from '@/lib/winterDecor'
import { maxOrderable } from '@/lib/stock'
import { usePathname } from 'next/navigation'
import { vitaSubtotal } from '@/lib/giftSets'
import { VITA_ID, VITA_THRESHOLD, qualifiesForVita } from '@/lib/vitaGift'

const PROMO_KEY = 'eonni_gift_promo'

type CartProduct = {
  id: string
  name: string
  sale_price: number | null
  original_price: number | null
  discount_eligible: boolean
  image_url: string | null
  // Усе, що читає правило наявності (src/lib/stock.ts): товар міг закінчитися
  // або отримати позначку «Скоро в наявності» вже після того, як його поклали.
  stock_quantity: number | null
  coming_soon: number | null
  is_active: number | null
}

export type CartItem = {
  mask_choices?: string[] | null
  id: string
  product_id: string
  quantity: number
  product: CartProduct | null
}

// Set whenever an add-to-cart crosses one or more 1000₴ gift thresholds. The
// header cart flyer watches `id` (a fresh timestamp each time) and animates the
// newly-earned `masks` into the cart icon, one after another.
type GiftFly = { id: number; masks: GiftLine[] }

type CartContextType = {
  items: CartItem[]
  itemCount: number
  subtotal: number
  vitaStock: number | null
  hasVitaGift: (total: number) => boolean
  refreshVita: () => void
  loading: boolean
  /** Free "подарунок" masks earned by the current subtotal (derived, read-only). */
  giftMasks: GiftLine[]
  /** Latest batch of newly-earned masks to fly into the cart icon (or null). */
  giftFly: GiftFly | null
  /** Застосований одноразовий промокод (або null). */
  promoCode: string | null
  /** Назва подарунка за промокодом — лише коли товарів від 3000 ₴. */
  promoGift: string | null
  /** Товар-подарунок у каталозі (для фото й посилання). */
  promoGiftProductId: string | null
  promoGiftImage: string | null
  /** Перевіряє код; повертає текст помилки або null, якщо застосовано. */
  applyPromo: (code: string) => Promise<string | null>
  removePromo: () => void
  /** Маска, обрана в новорічній сніжній кулі (одна на замовлення), або null. */
  globeGift: GlobeGift | null
  chooseGlobeGift: (productId: string) => void
  /** Після оформлення замовлення — щоб наступного разу кулю можна було трусити знову. */
  clearGlobeGift: () => void
  /** Повертає true лише тоді, коли сервер підтвердив додавання. */
  addToCart: (productId: string, quantity?: number, fromSuggestion?: boolean) => Promise<boolean>
  updateQuantity: (itemId: string, quantity: number) => Promise<void>
  removeItem: (itemId: string) => Promise<void>
  clearCart: () => Promise<void>
  refreshCart: () => Promise<void>
  saveMasks: (item: CartItem, choices: string[]) => Promise<void>
  /** Кошик сам зменшив кількість до доступної — показати покупцю пояснення. */
  stockReduced: boolean
  dismissStockReduced: () => void
}

const CartContext = createContext<CartContextType | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [itemCount, setItemCount] = useState(0)
  const [subtotal, setSubtotal] = useState(0)
  const pathname = usePathname()
  const [vitaStock, setVitaStock] = useState<number | null>(null)
  const [revision, setRevision] = useState(0)
  const refreshVita = useCallback(() => {
    setVitaStock(0)
    setRevision(n => n + 1)
  }, [])
  const buyingVita = items.reduce((n, item) => n + (item.product_id === VITA_ID ? item.quantity : 0), 0)
  const vitaLines = items.map(item => ({
    productId: item.product_id, price: item.product?.sale_price ?? null, quantity: item.quantity,
  }))
  const hasVitaGift = (total: number) => qualifiesForVita(vitaSubtotal(total, vitaLines), vitaStock ?? 0, buyingVita)
  const checkVita = pathname === '/' || vitaSubtotal(subtotal, vitaLines) >= VITA_THRESHOLD

  // Один запит для всієї сторінки. Оновлюємо і вже відкриті кошики та банери.
  useEffect(() => {
    if (!checkVita) {
      setVitaStock(null)
      return
    }
    const controller = new AbortController()
    let busy = false
    async function update() {
      if (busy || document.hidden) return
      busy = true
      try {
        const res = await fetch('/api/vita-gift', { cache: 'no-store', signal: controller.signal })
        const data = res.ok ? await res.json() : null
        if (!controller.signal.aborted) setVitaStock(Number(data?.stock) || 0)
      } catch {
        if (!controller.signal.aborted) setVitaStock(0)
      } finally {
        busy = false
      }
    }
    update()
    const timer = window.setInterval(update, 15000)
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
    }
  }, [checkVita, pathname, revision])
  const [loading, setLoading] = useState(true)
  const [giftFly, setGiftFly] = useState<GiftFly | null>(null)
  // Why the server last refused an add. Shown to the customer, then cleared.
  const [cartError, setCartError] = useState<string | null>(null)

  // Mirror of `subtotal` readable inside async callbacks without stale closures,
  // so addToCart can tell how many gift masks existed before the server response.
  const subtotalRef = useRef(0)
  useEffect(() => { subtotalRef.current = subtotal }, [subtotal])

  const giftMasks = useMemo(() => giftMasksForSubtotal(subtotal), [subtotal])

  const [promo, setPromo] = useState<{ code: string; gift: string; productId?: string | null; image?: string | null } | null>(null)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PROMO_KEY)
      if (raw) {
        const saved = JSON.parse(raw)
        setPromo(saved)
        // Збережені до появи фото — оновлюємо, щоб підтягнути товар.
        if (saved?.code) {
          fetch('/api/promo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: saved.code }) })
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (!d?.ok) return
              const next = { code: String(d.code), gift: String(d.gift), productId: d.productId ?? null, image: d.image ?? null }
              setPromo(next)
              try { localStorage.setItem(PROMO_KEY, JSON.stringify(next)) } catch { /* ignore */ }
            })
            .catch(() => {})
        }
      }
    } catch { /* ignore */ }
  }, [])
  const applyPromo = useCallback(async (code: string): Promise<string | null> => {
    try {
      const res = await fetch('/api/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok || !d?.ok) return typeof d?.error === 'string' ? d.error : 'Не вдалося перевірити промокод'
      const next = {
        code: String(d.code),
        gift: String(d.gift),
        productId: typeof d.productId === 'string' ? d.productId : null,
        image: typeof d.image === 'string' ? d.image : null,
      }
      setPromo(next)
      try { localStorage.setItem(PROMO_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      return null
    } catch {
      return 'Немає звʼязку з сервером. Спробуйте ще раз.'
    }
  }, [])
  const removePromo = useCallback(() => {
    setPromo(null)
    try { localStorage.removeItem(PROMO_KEY) } catch { /* ignore */ }
  }, [])
  const promoOn = !!promo && subtotal >= PROMO_MIN_SUBTOTAL

  const [globeGiftId, setGlobeGiftId] = useState<string | null>(null)
  useEffect(() => {
    try {
      const id = localStorage.getItem(GLOBE_GIFT_KEY)
      if (id && globeGiftById(id)) setGlobeGiftId(id)
    } catch { /* ignore */ }
  }, [])
  const chooseGlobeGift = useCallback((productId: string) => {
    if (!globeGiftById(productId)) return
    setGlobeGiftId(productId)
    try { localStorage.setItem(GLOBE_GIFT_KEY, productId) } catch { /* ignore */ }
  }, [])
  const clearGlobeGift = useCallback(() => {
    setGlobeGiftId(null)
    try { localStorage.removeItem(GLOBE_GIFT_KEY) } catch { /* ignore */ }
  }, [])
  const globeGift = useMemo(() => globeGiftById(globeGiftId), [globeGiftId])

  // Informational only — clear it on its own so messages can't pile up.
  useEffect(() => {
    if (!cartError) return
    const t = setTimeout(() => setCartError(null), 5000)
    return () => clearTimeout(t)
  }, [cartError])

  const applyCartData = useCallback((data: { items?: CartItem[]; itemCount?: number; subtotal?: number }) => {
    if (data.items) setItems(data.items)
    if (typeof data.itemCount === 'number') setItemCount(data.itemCount)
    if (typeof data.subtotal === 'number') setSubtotal(data.subtotal)
  }, [])

  const saveMasks = useCallback(async (item: CartItem, choices:string[]) => {
    const res = await fetch('/api/cart', {method:'PUT',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({itemId:item.id,quantity:item.quantity,choices})})
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Спробуйте ще раз.')
    applyCartData(data)
  },[applyCartData])

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch('/api/cart')
      if (res.ok) {
        const data = await res.json()
        applyCartData(data)
      }
    } catch {
      // Silent fail on refresh
    } finally {
      setLoading(false)
    }
  }, [applyCartData])

  // Перше читання ділиться одним запитом зі станом входу — раніше кожне
  // відкриття сторінки коштувало двох окремих звернень до бази. Далі, після
  // будь-якої зміни кошика, працює звичайний refreshCart.
  useEffect(() => {
    let cancelled = false
    loadSession()
      .then((data) => {
        if (cancelled) return
        applyCartData(data)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [applyCartData])

  // Чекаємо на відповідь і віддаємо її виклику: кнопка має право показати
  // «Додано» тільки після 200, а «Купити в один клік» — перейти на checkout
  // лише тоді, коли товар справді в кошику. Лічильник теж більше не
  // збільшуємо наперед, інакше на повільному звʼязку він показував товар,
  // якого сервер не прийняв.
  const addToCart = useCallback(async (productId: string, quantity: number = 1, fromSuggestion = false): Promise<boolean> => {
    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, quantity, fromSuggestion, metricVisit: currentVisit() }),
      })

      if (!res.ok) {
        // Причину показуємо покупцеві: раніше кнопка просто мовчала, і
        // виглядало так, ніби вона не спрацювала.
        const reason = await res
          .json()
          .then((d) => (typeof d?.error === 'string' ? d.error : null))
          .catch(() => null)
        setCartError(reason || 'Не вдалося додати товар у кошик. Спробуйте ще раз.')
        await refreshCart()
        return false
      }

      const data = await res.json()
      // How many free masks existed before vs. after this add — if the subtotal
      // crossed one or more 1000₴ thresholds, fly the newly-earned masks in.
      const prevN = giftCountForSubtotal(subtotalRef.current)
      const nextSubtotal = typeof data.subtotal === 'number' ? data.subtotal : subtotalRef.current
      const nextN = giftCountForSubtotal(nextSubtotal)
      applyCartData(data)
      {
        const added = (data.items as CartItem[] | undefined)?.find((it) => it.product_id === productId)
        const price = Number(added?.product?.sale_price) || 0
        funnel('add_to_cart', { value:price * quantity, items:[{item_id:productId, price, quantity}] })
        metaTrack('AddToCart', {
          content_ids: [productId],
          content_type: 'product',
          value: price * quantity,
          currency: 'UAH',
        })
      }
      if (nextN > prevN) {
        const newly = giftMasksForSubtotal(nextSubtotal).slice(prevN, nextN)
        setGiftFly({ id: Date.now(), masks: newly })
      }
      // Новорічні сніжинки (WinterCartBurst слухає цю подію), без звуку
      window.dispatchEvent(new CustomEvent(CART_ADDED_EVENT))
      return true
    } catch {
      setCartError('Немає зв’язку з сервером. Перевірте інтернет і спробуйте ще раз.')
      return false
    }
  }, [applyCartData, refreshCart])

  // 10.12.2026: якщо в кошику більше, ніж лишилось на складі, — сайт сам зменшує
  // кількість до доступної (без показу числа залишку) і пише пояснення.
  const [stockReduced, setStockReduced] = useState(false)
  const dismissStockReduced = useCallback(() => setStockReduced(false), [])
  useEffect(() => {
    if (!stockReduced) return
    const t = setTimeout(() => setStockReduced(false), 7000)
    return () => clearTimeout(t)
  }, [stockReduced])
  const reducingRef = useRef(new Set<string>())
  useEffect(() => {
    for (const i of items) {
      const max = maxOrderable(i.product ?? {})
      if (max > 0 && i.quantity > max && !reducingRef.current.has(i.id)) {
        reducingRef.current.add(i.id)
        setStockReduced(true)
        setItems((prev) => prev.map((x) => (x.id === i.id ? { ...x, quantity: max } : x)))
        setItemCount((prev) => prev - (i.quantity - max))
        setSubtotal((prev) => prev - (i.product?.sale_price || 0) * (i.quantity - max))
        fetch('/api/cart', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId: i.id, quantity: max }),
        })
          .catch(() => {})
          .finally(() => reducingRef.current.delete(i.id))
      }
    }
  }, [items])

  const updateQuantity = useCallback(async (itemId: string, quantity: number) => {
    if (quantity < 1) {
      const item = items.find(i => i.id === itemId)
      if (item) {
        setItems(prev => prev.filter(i => i.id !== itemId))
        setItemCount(prev => prev - item.quantity)
        if (item.product) {
          setSubtotal(prev => prev - (item.product!.sale_price || 0) * item.quantity)
        }
      }
      fetch('/api/cart', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId }),
      }).catch(() => refreshCart())
      return
    }

    const item = items.find(i => i.id === itemId)
    if (item) {
      const diff = quantity - item.quantity
      setItemCount(prev => prev + diff)
      setItems(prev => prev.map(i =>
        i.id === itemId ? { ...i, quantity } : i
      ))
      if (item.product) {
        setSubtotal(prev => prev + (item.product!.sale_price || 0) * diff)
      }
    }

    try {
      const res = await fetch('/api/cart', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, quantity }),
      })
      if (!res.ok) {
        // Найчастіше залишок змінився вже після того, як сторінку відкрили.
        // Показуємо причину й повертаємо кошик до того, що дозволяє склад,
        // щоб покупець не бачив суму за кількість, яку не зможе замовити.
        const reason = await res
          .json()
          .then((d) => (typeof d?.error === 'string' ? d.error : null))
          .catch(() => null)
        setCartError(reason || 'Не вдалося змінити кількість. Змініть її, будь ласка.')
        refreshCart()
      }
    } catch {
      refreshCart()
    }
  }, [items, refreshCart])

  const removeItem = useCallback(async (itemId: string) => {
    const item = items.find(i => i.id === itemId)
    if (item) {
      setItems(prev => prev.filter(i => i.id !== itemId))
      setItemCount(prev => prev - item.quantity)
      if (item.product) {
        setSubtotal(prev => prev - (item.product!.sale_price || 0) * item.quantity)
      }
    }

    try {
      await fetch('/api/cart', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId }),
      })
    } catch {
      refreshCart()
    }
  }, [items, refreshCart])

  const clearCartFn = useCallback(async () => {
    setItems([])
    setItemCount(0)
    setSubtotal(0)

    try {
      await fetch('/api/cart', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clearAll: true }),
      })
    } catch {
      refreshCart()
    }
  }, [refreshCart])

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        vitaStock,
        hasVitaGift,
        refreshVita,
        loading,
        giftMasks,
        giftFly,
        promoCode: promoOn && promo ? promo.code : null,
        promoGift: promoOn && promo ? promo.gift : null,
        promoGiftProductId: promoOn && promo ? promo.productId ?? null : null,
        promoGiftImage: promoOn && promo ? promo.image ?? null : null,
        applyPromo,
        removePromo,
        globeGift,
        chooseGlobeGift,
        clearGlobeGift,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart: clearCartFn,
        refreshCart,
        saveMasks,
        stockReduced,
        dismissStockReduced,
      }}
    >
      {children}
      {stockReduced && (
        <div role="status" className="fixed inset-x-0 bottom-24 z-[80] flex justify-center px-4">
          <div className="flex items-start gap-3 rounded-[14px] bg-[#4348AE] text-white px-5 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.2)] max-w-[420px] font-gilroy text-[14px] leading-[20px]">
            <span>Ми зменшили кількість у кошику — більше цього товару зараз немає.</span>
            <button type="button" onClick={dismissStockReduced} aria-label="Закрити" className="ml-1 text-white/80 hover:text-white text-[18px] leading-none">×</button>
          </div>
        </div>
      )}
      {cartError && (
        <div role="status" className="fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4 pointer-events-none">
          <div className="flex items-start gap-3 rounded-[14px] bg-[#9B2C2C] text-white px-5 py-3 shadow-[0_10px_30px_rgba(0,0,0,0.2)] max-w-[420px]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="mt-0.5 flex-shrink-0">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v5M12 16h.01" />
            </svg>
            <span className="font-gilroy text-[14px] leading-[20px]">{cartError}</span>
          </div>
        </div>
      )}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)
  if (!context) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}
