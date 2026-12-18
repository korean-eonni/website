'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import { useCart } from '@/contexts/CartContext'
import { GLOBE_ENABLED } from '@/lib/globeGift'
import { OPEN_GLOBE_EVENT } from '@/components/cart/PromoGift'
import styles from './GlobeInvitation.module.css'

const DISMISSED = 'eonni:globe-invitation-dismissed'

export default function GlobeInvitation({ giftPoster, compact }: { giftPoster: boolean; compact: boolean }) {
  const { globeGift } = useCart()
  const [visible, setVisible] = useState(false)
  const [docked, setDocked] = useState(false)

  useEffect(() => {
    try { setVisible(!sessionStorage.getItem(DISMISSED)) }
    catch { setVisible(true) }
    const onDock = (e: Event) => setDocked(!!(e as CustomEvent).detail?.atBottom)
    document.addEventListener('capsule-dock', onDock)
    return () => document.removeEventListener('capsule-dock', onDock)
  }, [])

  if (!GLOBE_ENABLED || !visible || docked || globeGift) return null

  function dismiss() {
    setVisible(false)
    try { sessionStorage.setItem(DISMISSED, '1') } catch { /* Memory only */ }
  }

  return (
    <aside className={styles.invite} data-gifts={giftPoster} data-compact={compact} aria-label="Подарунок до замовлення">
      <button className={styles.play} type="button" aria-haspopup="dialog" aria-label="Обрати маску в подарунок"
        onClick={() => window.dispatchEvent(new Event(OPEN_GLOBE_EVENT))}>
        <Image className={styles.orb} src="/snow-globe/eonni-gift.png"
          alt="" width={200} height={200} sizes={compact ? '80px' : '(min-width:1024px) 200px, 96px'} />
        <span className={styles.card}>
          <strong>Обери маску<br />в подарунок <span aria-hidden="true">🎁</span></strong>
          <span>Натисни на кулю</span>
        </span>
        <span className={styles.ribbon}>
          <span className="font-bebas">Маска в подарунок</span>
          <span className={styles.action}>
            Обрати
            <svg aria-hidden="true" width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M0 6h15m-6-5 6 5-6 5" />
            </svg>
          </span>
        </span>
      </button>
      <button className={styles.close} type="button" onClick={dismiss} aria-label="Сховати запрошення до гри">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M3 3l14 14M3 17 17 3" />
        </svg>
      </button>
    </aside>
  )
}
