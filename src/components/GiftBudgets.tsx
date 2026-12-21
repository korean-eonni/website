import Link from 'next/link'

export default function GiftBudgets({ limit = 0, boxes = false }) {
  return <nav aria-label="Подарунки за бюджетом" className={boxes ? "relative mt-3 max-w-2xl w-full text-center sm:mt-5" : "relative mx-auto my-5 max-w-2xl px-2 text-center"}>
    <h2 className={boxes ? "sr-only" : "mb-3 text-lg font-semibold"}>Подарунки за бюджетом</h2>
    <div className={boxes ? "grid grid-cols-4 gap-1 sm:gap-2" : "grid grid-cols-2 gap-2 sm:grid-cols-4"}>
      {[500,1000,1500,0].map(price => {
        const active = price ? limit === price : boxes
        return <Link key={price} prefetch={false} aria-current={active ? 'page' : undefined}
          href={active ? '/catalog' : price ? '/catalog?gift=' + price : '/catalog?sets=1'}
          className={`rounded-full border border-[#BCC2F4] ${boxes ? 'py-2.5 text-[11px] min-[365px]:text-xs sm:text-sm' : 'py-3 text-sm'} font-semibold hover:border-[#4348AE] ${active ? 'bg-[#4348AE] text-white' : 'bg-white text-[#333879]'}`}>
          {price ? 'До ' + price + ' ₴' : 'Бокси'}{active && ' ×'}
        </Link>
      })}
    </div>
  </nav>
}
