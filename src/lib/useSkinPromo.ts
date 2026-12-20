'use client'

import { useEffect, useState } from 'react'
import { useCart } from '@/contexts/CartContext'
import { cartDiscountLines, discountableSubtotal, orderDiscounts } from './memberDiscount'
import { skinDiscount, type SkinPromo } from './skinTestPricing'

const changed = 'eonni:skin-promo'
const key = 'eonni_promo'
const basicKey = 'eonni_basic_skin_bundle'

function readPromo(): SkinPromo | null {
  try {
    const code = localStorage.getItem(key)
    if (code !== 'SKINTEST5' && code !== 'SKINTEST10') return null
    const basic = code === 'SKINTEST5' ? JSON.parse(localStorage.getItem(basicKey) || 'null') : null
    const ids = code === 'SKINTEST5' ? basic?.ids : JSON.parse(localStorage.getItem('eonni_promo_items') || '[]')
    if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string')) return null
    if (code === 'SKINTEST5' && !basic?.proof) return null
    return { code, ids, proof: basic?.proof }
  } catch { return null }
}

export function saveSkinPromo(promo: SkinPromo) {
  if (promo.code === 'SKINTEST5') {
    if (!promo.proof) throw new Error('Missing bundle confirmation')
    localStorage.setItem(basicKey, JSON.stringify(promo))
  } else {
    localStorage.setItem('eonni_promo_items', JSON.stringify(promo.ids))
  }
  localStorage.setItem(key, promo.code)
  window.dispatchEvent(new Event(changed))
}

export function clearSkinPromo() {
  try {
    localStorage.removeItem(key)
    localStorage.removeItem('eonni_promo_items')
    localStorage.removeItem(basicKey)
    window.dispatchEvent(new Event(changed))
  } catch { /* storage unavailable */ }
}

export function skinSavingsFor(promo: SkinPromo | null, lines: ReturnType<typeof cartDiscountLines>) {
  return promo ? skinDiscount(promo.code, promo.ids, lines.map(l => ({
    id: l.productId, price: l.price ?? null, eligible: l.eligible,
  })), discountableSubtotal(lines)) : 0
}

export function useSkinPromo() {
  const { items } = useCart()
  const [promo, setPromo] = useState<SkinPromo | null>(null)
  useEffect(() => {
    const refresh = () => setPromo(readPromo())
    refresh()
    window.addEventListener(changed, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(changed, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])
  const promoDiscount = skinSavingsFor(promo, cartDiscountLines(items))
  return {
    promo, promoDiscount, promoActive: promoDiscount > 0,
    promoLabel: promo?.code === 'SKINTEST5' ? 'Основний набір −5%' : 'Знижка за тест шкіри −10%',
  }
}

export function useCartPricing(discountEligible: boolean) {
  const { items } = useCart()
  const skin = useSkinPromo()
  return {
    ...skin, hasSkinOffer: skin.promoActive,
    ...orderDiscounts(cartDiscountLines(items), discountEligible, skin.promoDiscount),
  }
}
