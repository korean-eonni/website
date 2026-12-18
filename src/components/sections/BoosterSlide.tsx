import Link from 'next/link'
import type { Booster } from '@/lib/boosterPoster'
import styles from './BoosterSlide.module.css'

function amount(price: number) {
  return String(price).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
}

export default function BoosterSlide({ items, active }: { items: Booster[]; active: boolean }) {
  const max = Math.max(...items.filter(item => item.available).map(item => item.discount))
  return (
    <div className={styles.slide}>
      <div className={styles.poster}>
        <div className={styles.heading}>
          Medicube AGE-R
          <h2 className="font-bebas">Знижки <span>до {max}%</span></h2>
        </div>
        <div className={styles.devices}>
          {items.map(({ id, model, variant, price, original, discount, available }) => (
            <Link key={id} href={`/product/${id}`} prefetch={false}
              tabIndex={active ? 0 : -1} draggable={false} className={styles.device}
              aria-label={`Medicube ${model} ${variant}, ${amount(price)} грн${available ? '' : ', скоро в наявності'}`}>
              <div className={styles.label}>
                <strong>{model}</strong>
                <span>{variant}</span>
                <b>{amount(price)} грн</b>
                <div className={styles.offer}>
                  {!available ? 'Скоро в наявності' : discount > 0 && (
                    <><s>{amount(original)}</s><em>−{discount}%</em></>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
        <p className={styles.note}><strong>У наборі ZO&amp;FRIENDS — </strong>захисний ковпачок, підставка, брендований гумовий мішечок і заколки для волосся.</p>
        <Link className={styles.catalog} tabIndex={active ? 0 : -1} href="/catalog?category=devices">
          Переглянути пристрої
        </Link>
      </div>
    </div>
  )
}
