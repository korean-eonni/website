'use client'

import { useEffect, useRef } from 'react'
import { privacyChange } from '@/lib/privacyClient'
import { browserChoices, trackStep } from '@/lib/visitMetrics'
import { metaTrack } from '@/lib/metaPixel'
import { funnel } from './PurchaseTracker'

type Line = { item_id: string; quantity?: number; price?: number }
type Step = {
  kind: 'view_item' | 'begin_checkout'
  items: Line[]
  value: number
  name?: string
}

// Only measure the current visible screen. Consent may arrive after hydration.
// Each destination can become ready independently, including the Meta script.
export function useStoreStep(step: Step | null) {
  const sent = useRef({ key: '', shop: false, google: false, meta: false })
  useEffect(() => {
    if (!step || !step.items.length) return
    const { kind, items, value, name } = step
    const product = kind === 'view_item' ? items[0].item_id : undefined
    const key = product || kind
    if (sent.current.key !== key) sent.current = { key, shop: false, google: false, meta: false }
    const flags = sent.current
    function measure() {
      if (document.hidden) return
      const choice = browserChoices()
      if (choice?.analytics && !flags.shop) {
        trackStep(kind, product)
        flags.shop = true
      }
      if (!choice?.ads) return
      if (!flags.google) {
        funnel(kind, { value, items })
        flags.google = true
      }
      if (!flags.meta) {
        flags.meta = !!metaTrack(product ? 'ViewContent' : 'InitiateCheckout', {
          content_ids: items.map(item => item.item_id), value, currency: 'UAH',
          ...(product ? { content_name: name, content_type: 'product' }
            : { num_items: items.reduce((sum, item) => sum + (item.quantity ?? 1), 0) }),
        })
      }
    }
    function sync(e: StorageEvent) { if (e.key === privacyChange) measure() }
    measure()
    window.addEventListener(privacyChange, measure)
    window.addEventListener('eonni:pixel-ready', measure)
    window.addEventListener('storage', sync)
    document.addEventListener('visibilitychange', measure)
    return () => {
      window.removeEventListener(privacyChange, measure)
      window.removeEventListener('eonni:pixel-ready', measure)
      window.removeEventListener('storage', sync)
      document.removeEventListener('visibilitychange', measure)
    }
  }, [step])
}
