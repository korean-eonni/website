'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { giftMoney } from '@/lib/giftSets'
import DiscountBadge from '@/components/DiscountBadge'
import styles from './GiftBanner.module.css'

type Gift = {
  id: string
  title: string
  image: string
  price: number
  comparison: number | null
  savings: number
  discount: number
  detail?: string
  portion: boolean
}

function Arrow() {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
    <path d="M2 10H17M10 3L17 10L10 17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
}

export default function GiftSelection({ picks, minimum }: { picks: Gift[][]; minimum: number }) {
  const [page, setPage] = useState(0)
  const start = useRef<{x:number;y:number}|null>(null)
  const active = page < picks.length ? page : 0
  const cards = picks[active]
  const move = (by: number) => setPage((active + by + picks.length) % picks.length)
  return (
    <section className={styles.section} aria-labelledby="gift-banner-title">
      <div className={styles.header}>
        <h2 id="gift-banner-title" className={styles.heading}>
          Подарунки <span>{picks.length > 1 || cards.length > 1 ? 'від ' : ''}{giftMoney(minimum)}</span>
        </h2>
        <Link className={styles.all} prefetch={false} href="/catalog?sets=1">Усі бокси <Arrow /></Link>
      </div>
      <div className={styles.gallery} aria-live="polite" aria-atomic="true"
        onTouchStart={e => {
          const t = e.touches[0]
          start.current = e.touches.length === 1 ? { x:t.clientX, y:t.clientY } : null
        }}
        onTouchCancel={() => { start.current = null }}
        onTouchEnd={e => {
          const first = start.current
          start.current = null
          if (!first) return
          const t = e.changedTouches[0]
          const dx = t.clientX - first.x
          if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(t.clientY - first.y)) move(dx < 0 ? 1 : -1)
        }}>
        {cards.map(item => (
          <Link key={item.id} href={'/product/' + item.id} prefetch={false} className={styles.card}>
            <div className={styles.photo} data-portrait={item.id === 'f23f0ef0-d677-462c-b87e-ccc504c7dfdb'}>
              {item.id === 'f23f0ef0-d677-462c-b87e-ccc504c7dfdb' &&
                <Image src={item.image} alt="" fill sizes="(max-width: 699px) 46vw, (max-width: 1400px) 23vw, 318px" />}
              <Image src={item.image} alt="" fill sizes="(max-width: 699px) 46vw, (max-width: 1400px) 23vw, 318px" />
              {item.discount > 0 && (
                <div className="absolute left-2 top-2">
                  <DiscountBadge id={item.id} discount={item.discount} />
                </div>
              )}
            </div>
            <h3>{item.title}</h3>
            <p>{item.detail}</p>
            <div className={styles.price}>
              <div className={styles.amounts}>
                <strong>{giftMoney(item.price)}</strong>
                {item.comparison != null && (
                  <small>{item.portion ? 'Складники*' : 'Окремо'} <s>{giftMoney(item.comparison)}</s></small>
                )}
              </div>
              {item.savings > 0 && <span>Економія {giftMoney(item.savings)}{item.portion && '*'}</span>}
            </div>
          </Link>
        ))}
      </div>
      <div className={styles.footer}>
        {picks.length > 1 && <div className={styles.nav}>
          <button type="button" onClick={() => move(-1)} aria-label="Попередня добірка боксів"><Arrow /></button>
          <span>{active+1} / {picks.length}</span>
          <button type="button" onClick={() => move(1)} aria-label="Наступна добірка боксів"><Arrow /></button>
        </div>}
        {cards.some(item => item.savings > 0 && item.portion) &&
          <p className={styles.note}>* Вартість мармеладок і стіків розраховано пропорційно до ціни повної пачки.</p>}
      </div>
    </section>
  )
}
