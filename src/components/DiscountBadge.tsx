import { promoLabel } from '@/lib/promo'
import { WINTER_DECOR } from '@/lib/winterDecor'

/** Новорічна прикраса позначки: сніг зверху і три бурульки знизу. */
function WinterFrost() {
  if (!WINTER_DECOR) return null
  return (
    <>
      <svg className="wd-cap" viewBox="0 0 60 9" preserveAspectRatio="none" aria-hidden="true">
        <path fill="#fff" d="M0 9C1 5 4 3 8 4c2-3 7-4 10-1 3-2 8-2 10 1 3-3 9-3 12 0 2-2 6-2 8 1 3-2 8-1 10 3 1 1 2 1 2 1z" />
      </svg>
      <i className="wd-drip" style={{ left: '30%' }} />
      <i className="wd-drip" style={{ left: '62%', height: 8 }} />
      <i className="wd-drip" style={{ left: '80%', height: 4 }} />
    </>
  )
}

/** Біла сніжинка перед відсотком (лише в новорічному оформленні). */
function Flake() {
  if (!WINTER_DECOR) return null
  return (
    <svg className="w-[11px] h-[11px] sm:w-[13px] sm:h-[13px] mr-1 sm:mr-1.5 flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M12 2l-2.5 2.5M12 2l2.5 2.5M12 22l-2.5-2.5M12 22l2.5-2.5" />
    </svg>
  )
}

/**
 * Плашка знижки на фото товару в картці.
 * Узимку — ніжна блакитна «крижана» зі сніжинкою, снігом і бурульками
 * (WINTER_DECOR), в інший час — рожева.
 *
 * Для акції («Чорна п'ятниця») напис довгий: у вузькій картці на телефоні він
 * не вміщався й ховався під сердечком. Тому на телефоні — два рядки
 * («−15%» великим, назва акції дрібно під ним), з sm і ширше — один рядок.
 */
export default function DiscountBadge({ id, discount }: { id: string; discount: number }) {
  const label = promoLabel(id, discount)
  const bg = WINTER_DECOR ? 'bg-[#6F9BF2] wd-badge' : 'bg-[#E84A8A]'
  const shadow = WINTER_DECOR
    ? 'shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.6),0_4px_12px_-4px_rgba(67,110,200,0.55)]'
    : 'shadow-[0_3px_10px_rgba(232,74,138,0.45)]'
  if (!label) {
    return (
      <span className={`h-[24px] sm:h-[32px] px-2.5 sm:px-3 rounded-[6px] sm:rounded-[8px] ${bg} text-white text-[13px] sm:text-[15px] font-bold flex items-center ${shadow}`}>
        <Flake />−{discount}%
        <WinterFrost />
      </span>
    )
  }
  return (
    <>
      {/* Телефон: «−15%» окремою плашкою, назва акції — маленькою плашкою під нею,
          щоб не залазила під сердечко. */}
      <span className="sm:hidden flex flex-col items-start gap-1">
        <span className={`h-[24px] px-2.5 rounded-[6px] ${bg} text-white text-[13px] font-bold flex items-center ${shadow}`}><Flake />−{discount}%<WinterFrost /></span>
        <span className={`px-1.5 py-[3px] rounded-[5px] ${WINTER_DECOR ? 'bg-[#6F9BF2]' : 'bg-[#E84A8A]'} text-white text-[9.5px] leading-none font-semibold whitespace-nowrap`}>{label}</span>
      </span>
      <span className={`hidden sm:flex h-[32px] px-3 rounded-[8px] ${bg} text-white text-[15px] font-bold items-center ${shadow}`}>
        <Flake />−{discount}%<span className="ml-1.5 whitespace-nowrap">{label}</span>
        <WinterFrost />
      </span>
    </>
  )
}
