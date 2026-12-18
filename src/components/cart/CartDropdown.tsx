'use client'

import { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import { MEMBER_DISCOUNT_LABEL, memberDiscountForLines, memberPrice } from '@/lib/memberDiscount'
import Image from 'next/image'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { WINTER_DECOR } from '@/lib/winterDecor'
import '@/components/winter/winter.css'
import Magnetic from '@/components/ui/Magnetic'
import type { GiftLine } from '@/lib/giftMasks'
import { PromoGiftRow, GlobeGiftRow, GlobeGiftWaiting, GlobeGiftInvite } from '@/components/cart/PromoGift'
import { maxOrderable } from '@/lib/stock'

export default function CartDropdown() {
  const { items, itemCount, subtotal, loading, updateQuantity, removeItem, giftMasks, giftFly } = useCart()
  const [isOpen, setIsOpen] = useState(false)
  // Шапку на телефоні можна перетягнути вниз екрана — тоді кошик відкриваємо вгору.
  const [docked, setDocked] = useState(false)
  useEffect(() => {
    const onDock = (e: Event) => setDocked(!!(e as CustomEvent<{ atBottom: boolean }>).detail?.atBottom)
    document.addEventListener('capsule-dock', onDock)
    return () => document.removeEventListener('capsule-dock', onDock)
  }, [])
  const { discountEligible } = useAuth()
  const [promo, setPromo] = useState<string | null>(null)
  const [promoItems, setPromoItems] = useState<string[]>([])
  const dropdownRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const panel = useRef<HTMLDivElement>(null)
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const update = () => setMobile(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    if (!isOpen) return
    const close = () => setIsOpen(false)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        close()
        dropdownRef.current?.querySelector('button')?.focus()
      }
    }
    window.addEventListener('keydown', escape)
    window.addEventListener('eonni:open-globe', close)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('eonni:open-globe', close)
    }
  }, [isOpen])
  const renderPanel = (child: React.ReactElement) => mobile ? createPortal(child, document.body) : child

  // Only PAID items are counted in the icon badge. The free masks are still
  // listed inside the cart, but counting them here made the badge read "3" for
  // one purchase + two gifts, which customers read as items added by mistake.
  const badgeCount = itemCount

  // --- Fly-to-cart gift animation -------------------------------------------
  // When an add crosses a 1000₴ threshold, the context hands us the newly-earned
  // masks. We queue them and animate ONE at a time (по черзі), each pop-out +
  // suck-in taking exactly 1 second, so several masks fly in sequence.
  const [flyQueue, setFlyQueue] = useState<GiftLine[]>([])
  const [flying, setFlying] = useState<{ mask: GiftLine; uid: number } | null>(null)
  const lastFlyId = useRef(0)
  const flyUid = useRef(0)

  useEffect(() => {
    if (giftFly && giftFly.id !== lastFlyId.current) {
      lastFlyId.current = giftFly.id
      setFlyQueue((q) => [...q, ...giftFly.masks])
    }
  }, [giftFly])

  useEffect(() => {
    if (!flying && flyQueue.length > 0) {
      const [next, ...rest] = flyQueue
      setFlyQueue(rest)
      flyUid.current += 1
      setFlying({ mask: next, uid: flyUid.current })
    }
  }, [flying, flyQueue])

  // Skin-test bundle promo (10% off) — re-read when the dropdown opens.
  useEffect(() => {
    try {
      const p = localStorage.getItem('eonni_promo')
      const pi = localStorage.getItem('eonni_promo_items')
      if (p) setPromo(p)
      if (pi) setPromoItems(JSON.parse(pi))
    } catch {
      /* localStorage unavailable */
    }
  }, [isOpen])

  // Promo holds only while EVERY item from the test bundle is still in the cart.
  const cartIds = new Set(items.map((i) => i.product_id))
  const bundlePresent = promoItems.length > 0 && promoItems.every((id) => cartIds.has(id))
  const promoEligible = promo === 'SKINTEST10' && bundlePresent && subtotal > 0
  const promoDiscount = promoEligible ? Math.round(subtotal * 0.1) : 0
  // Registered-customer discount — same rule as the cart and the order API,
  // including that the two never stack.
  const memberDiscount = discountEligible
    ? memberDiscountForLines(items.map(i => ({ price: i.product?.sale_price, quantity: i.quantity })))
    : 0
  const memberApplied = memberDiscount > 0
  const promoActive = promoEligible && promoDiscount > 0
  const total = subtotal - memberDiscount - promoDiscount

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node) && !panel.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // First click reveals the items; a second click on the icon opens the cart page.
  function handleIconClick() {
    if (isOpen) {
      setIsOpen(false)
      router.push('/cart')
    } else {
      setIsOpen(true)
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <Magnetic strength={10}>
        <button
          onClick={handleIconClick}
          className="relative w-10 h-10 rounded-full bg-[#1B1340] text-white flex items-center justify-center hover:bg-[#4348AE] transition-colors duration-300"
          aria-label="Кошик"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
          {WINTER_DECOR && (
            // Новорічна в'язана шапочка з помпоном
            <svg className="wd-hat" viewBox="0 0 44 34" aria-hidden="true">
              <path fill="#B9A6EC" d="M5 27C5 15 12 8 21 8s16 7 16 19z" />
              <path d="M11 13v14M16 10v17M21 8.5V27M26 10v17M31 13v14" stroke="#A08AE0" strokeWidth="2" strokeDasharray="2.2 1.6" />
              <rect x="3" y="24" width="36" height="8.5" rx="4.25" fill="#F7C6DA" />
              <path d="M7 26.5v4M11 26.5v4M15 26.5v4M19 26.5v4M23 26.5v4M27 26.5v4M31 26.5v4M35 26.5v4" stroke="#EAA9C4" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="21" cy="6.5" r="5.5" fill="#fff" />
              <circle cx="19.5" cy="5" r="2" fill="#EEF0FF" />
            </svg>
          )}

          <AnimatePresence mode="wait">
            {badgeCount > 0 && (
              <motion.span
                key={badgeCount}
                initial={{ scale: 0, y: -6 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0 }}
                transition={{ type: 'spring', stiffness: 600, damping: 22 }}
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#4348AE] text-white text-[10px] leading-none font-semibold rounded-full flex items-center justify-center ring-2 ring-[#FFFCF5]"
              >
                {badgeCount > 99 ? '99+' : badgeCount}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </Magnetic>

      {/* Gift-mask fly-to-cart animation: pops out below the icon showing
          "Подарунок", then is sucked back into the cart icon — 1s per mask. */}
      <AnimatePresence>
        {flying && (
          <motion.div
            key={flying.uid}
            initial={{ scale: 0.3, opacity: 0, y: 0 }}
            animate={{ scale: [0.3, 1, 1, 0.2], opacity: [0, 1, 1, 0], y: [0, 66, 66, 0] }}
            transition={{ duration: 1, times: [0, 0.35, 0.7, 1], ease: 'easeInOut' }}
            onAnimationComplete={() => setFlying(null)}
            className="pointer-events-none absolute left-1/2 top-1/2 z-[60] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          >
            <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-white shadow-[0_8px_24px_rgba(0,0,0,0.22)] ring-2 ring-[#4348AE]">
              <Image src={flying.mask.image} alt="" fill className="object-cover" sizes="56px" />
            </div>
            <span className="mt-1 whitespace-nowrap rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#4348AE] shadow">
              Подарунок
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dropdown */}
      {isOpen && renderPanel(
        <div data-no-drag data-lenis-prevent ref={panel} data-cart-panel
          className="flex flex-col overflow-y-auto overscroll-contain bg-[#E2F9FF] rounded-[16px] shadow-xl border border-[#E5E5E5]"
          style={mobile ? {position:'fixed', left:16, right:16, zIndex:180,
            maxHeight:'calc(100dvh - 140px - env(safe-area-inset-bottom))',
            ...(docked ? {bottom:'calc(110px + env(safe-area-inset-bottom))'} : {top:102})}
            : {position:'absolute',right:-16,width:380,zIndex:50,...(docked ? {bottom:'calc(100% + 8px)'} : {top:'calc(100% + 8px)'})}}
        >
          <div className="px-4 py-2 flex items-center justify-between border-b border-[#E5E5E5]">
            <button type="button" aria-label="Закрити кошик" className="order-last h-11 w-11 text-2xl" onClick={() => setIsOpen(false)}>×</button>
            <h3 className="font-bebas text-[24px] text-black">Кошик</h3>
          </div>

          {loading && items.length === 0 ? (
            <div className="p-8 text-center">
              <div className="animate-spin w-6 h-6 border-2 border-[#4348AE] border-t-transparent rounded-full mx-auto" />
            </div>
          ) : items.length === 0 && itemCount === 0 ? (
            <div className="p-8 text-center">
              <svg className="w-12 h-12 mx-auto text-[#BBBBBB] mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              <p className="text-[#666] text-[14px]">Кошик порожній</p>
              <GlobeGiftWaiting compact />
              <GlobeGiftInvite compact emptyCart />
              <Link
                href="/catalog"
                onClick={() => setIsOpen(false)}
                className="inline-block mt-4 px-6 py-2 bg-[#4348AE] text-white text-[14px] rounded-lg hover:bg-[#373B8A] transition-colors"
              >
                До каталогу
              </Link>
            </div>
          ) : (
            <>
              {/* Cart Items */}
              <div className="max-h-[320px] min-h-[90px] overflow-y-auto overscroll-contain">
                {items.map((item) => (
                  <div key={item.id} className="flex gap-3 p-4 border-b border-[#F0F0F0] last:border-0">
                    {/* Product Image */}
                    <Link 
                      href={`/product/${item.product_id}`}
                      onClick={() => setIsOpen(false)}
                      className="relative w-[70px] h-[70px] bg-[#F8F7FB] rounded-lg overflow-hidden flex-shrink-0"
                    >
                      {item.product?.image_url && (
                        <Image
                          src={item.product.image_url}
                          alt={item.product.name}
                          fill
                          className="object-cover"
                        />
                      )}
                    </Link>

                    {/* Product Info */}
                    <div className="flex-grow min-w-0">
                      <Link 
                        href={`/product/${item.product_id}`}
                        onClick={() => setIsOpen(false)}
                        className="block font-gilroy text-[14px] text-black hover:text-[#4348AE] line-clamp-2 transition-colors"
                      >
                        {item.product?.name}
                      </Link>
                      
                      <div className="flex items-center justify-between mt-2">
                        {/* Quantity Controls */}
                        <div className="flex items-center gap-2 border border-[#E5E5E5] rounded-lg">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="w-7 h-7 flex items-center justify-center text-[#666] hover:text-black transition-colors"
                          >
                            −
                          </button>
                          <span className="w-6 text-center text-[14px]">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            disabled={item.quantity >= maxOrderable(item.product ?? {})}
                            className="w-7 h-7 flex items-center justify-center text-[#666] hover:text-black transition-colors disabled:text-[#CCC] disabled:cursor-not-allowed disabled:hover:text-[#CCC]"
                          >
                            +
                          </button>
                        </div>

                        {/* Price */}
                        <span className="font-semibold text-[14px]">
                          {memberApplied ? (
                            <>
                              <span className="text-[#E84A8A]">
                                ₴{(memberPrice(item.product?.sale_price) * item.quantity).toFixed(0)}
                              </span>
                              <span className="ml-1.5 text-[12px] font-normal text-[#999] line-through">
                                ₴{((item.product?.sale_price || 0) * item.quantity).toFixed(0)}
                              </span>
                            </>
                          ) : (
                            <>₴{((item.product?.sale_price || 0) * item.quantity).toFixed(0)}</>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Remove Button */}
                    <button
                      onClick={() => removeItem(item.id)}
                      aria-label="Видалити з кошика"
                      className="p-1 text-[#999] hover:text-[#DC2626] transition-colors self-start"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}

                <div className="px-4"><PromoGiftRow compact /><GlobeGiftRow compact /><GlobeGiftInvite compact /></div>

                {/* Gift masks — read-only, one free mask per 1000₴ */}
                {giftMasks.map((g) => (
                  <div key={`gift-${g.seq}`} className="flex gap-3 p-4 border-b border-[#F0F0F0] last:border-0 bg-[#FFF0F6]">
                    <div className="relative w-[70px] h-[70px] bg-white rounded-lg overflow-hidden flex-shrink-0">
                      <Image src={g.image} alt={g.name} fill className="object-cover" sizes="70px" />
                    </div>
                    <div className="flex-grow min-w-0">
                      <p className="font-gilroy text-[14px] text-black line-clamp-2">{g.name}</p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="inline-flex items-center rounded-full bg-[#FFE8F0] px-2 py-0.5 text-[11px] font-semibold text-[#E84A8A]">
                          Подарунок
                        </span>
                        <span className="font-semibold text-[14px] text-[#E84A8A]">₴0</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Footer */}
              <div className="shrink-0 p-3 sm:p-4 bg-[#F8F7FB]">
                {memberApplied && (
                  <div className="flex items-center justify-between mb-2 text-[13px] font-semibold text-[#E84A8A]">
                    <span>{MEMBER_DISCOUNT_LABEL}</span>
                    <span>−₴{memberDiscount.toFixed(0)}</span>
                  </div>
                )}
                {promoActive && (
                  <div className="flex items-center justify-between mb-2 text-[13px] font-semibold text-[#E84A8A]">
                    <span>Знижка за тест шкіри −10%</span>
                    <span>−₴{promoDiscount.toFixed(0)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[14px] text-[#666]">Разом:</span>
                  <span className="font-bebas text-[24px] text-black">₴{total.toFixed(0)}</span>
                </div>
                
                <div className="flex gap-2 max-[380px]:flex-col">
                  <Link
                    href="/cart"
                    onClick={() => setIsOpen(false)}
                    className="flex-1 py-3 border border-[#4348AE] text-[#4348AE] text-center text-[14px] font-medium rounded-lg hover:bg-[#F5F3FF] transition-colors"
                  >
                    Переглянути кошик
                  </Link>
                  <Link
                    href="/checkout"
                    onClick={() => setIsOpen(false)}
                    className="flex-1 py-3 bg-[#4348AE] text-white text-center text-[14px] font-medium rounded-lg hover:bg-[#373B8A] transition-colors"
                  >
                    Оформити
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
