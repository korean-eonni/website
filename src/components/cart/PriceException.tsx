import { priceLabel } from '@/lib/memberDiscount'

type Price = { discount_eligible: boolean; original_price: number | null; sale_price: number | null }

export default function PriceException({ product }: { product?: Price | null }) {
  if (!product || product.discount_eligible) return null
  return (
    <div className="mt-1.5 text-xs leading-[17px] text-[#454565]">
      <span className="inline-block rounded-md bg-[#EFECFF] px-2 py-0.5 font-semibold text-[#4348AE]">
        {priceLabel(product)}
      </span>
      <p className="mt-1">Без додаткових знижок. Суму врахуємо для знижки на інші товари в першому замовленні.</p>
    </div>
  )
}
