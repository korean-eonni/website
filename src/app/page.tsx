import GiftBudgets from '@/components/GiftBudgets'
import Link from 'next/link'
import GiftBanner from '@/components/sections/GiftBanner'
import { canRecommend } from '@/lib/miniatures'
import Hero from '@/components/sections/Hero'
import { vitaStock } from '@/lib/vitaGiftStore'
import { boosterPoster } from '@/lib/boosterPoster'
import HomeIntro from '@/components/sections/HomeIntro'
import FeaturedIn from '@/components/sections/FeaturedIn'
import NewProducts from '@/components/sections/NewProducts'
import BlackFridayProducts from '@/components/sections/BlackFridayProducts'
import Categories from '@/components/sections/Categories'
import ExclusiveProducts from '@/components/sections/ExclusiveProducts'
import ReviewsSection from '@/components/sections/ReviewsSection'
import SubscribeSection from '@/components/sections/SubscribeSection'
import DeliverySection from '@/components/sections/DeliverySection'
import Footer from '@/components/layout/Footer'
import SnowDrift from '@/components/winter/SnowDrift'
import { SkinTestStub } from '@/components/SkinTestTab'
import { listProducts, CARD_COLUMNS } from '@/lib/productStore'
import { NOT_GIFT_SET_SQL } from '@/lib/giftSets'
import { isUnavailable } from '@/lib/stock'
import { blackFridayPhase, BLACK_FRIDAY_IDS, mixBlackFriday } from '@/lib/promo'

/**
 * Публічна сторінка — її вміст однаковий для всіх, тож він кешується й
 * перебудовується не частіше ніж раз на 5 хвилин. Правка товару в адмінці
 * скидає кеш одразу (revalidatePath), тож чекати на ці 5 хвилин не доводиться.
 *
 * Кошик, оформлення, оплата та профіль лишаються динамічними — вони окремі
 * сторінки й цього кешу не бачать.
 */
export const revalidate = 300

export const metadata = {
  other: {
    'business-profile-verification': 'YY4GMNfGRZVuvIaqGO9oDrsbu2J2dUHCSUQy4pe9SCM',
  },
}

type ProductCard = {
  id: string
  name: string
  price: number
  originalPrice?: number
  discount?: number
  image: string
  images: string[]
  isNew: boolean
  comingSoon: boolean
  slug: string
}

export default async function Home() {
  const month = Number(new Intl.DateTimeFormat('en', { month:'numeric', timeZone:'Europe/Kyiv' }).format(new Date()))
  type RawRow = {
    id: string
    name: string
    sale_price: number | null
    original_price: number | null
    discount_amount: number | null
    image_path: string | null
    image_url: string | null
    is_new: number
    stock_quantity: number | null
    coming_soon: number | null
    is_active: number | null
    category?: string | null
    subcategory?: string | null
  }

  const mapRow = (row: RawRow): ProductCard => {
    const mainImage = row.image_path || row.image_url || '/products/product-1.png'
    // Каруселі на головній показують лише головне фото — решту галереї
    // (фото 2-12) читає тільки сторінка товару.
    const allImages = [mainImage]
    return {
      id: row.id,
      name: row.name,
      price: row.sale_price ?? 0,
      originalPrice: row.original_price ?? undefined,
      discount: row.discount_amount ?? undefined,
      image: mainImage,
      images: allImages,
      isNew: row.is_new === 1,
      comingSoon: isUnavailable(row),
      slug: row.id,
    }
  }

  // LIMIT робить база: раніше сюди приїжджав увесь список, щоб потім
  // відрізати slice(0, 12). Обидва запити паралельні — вони незалежні.
  //
  // Сторінка тепер збирається наперед (ISR), тож недоступна база не має
  // валити збірку: показуємо головну без каруселей, а наступна перебудова
  // (не пізніше ніж за revalidate) поверне товари на місце.
  let newRows: RawRow[] = []
  let exclusiveRows: RawRow[] = []
  let bfRows: RawRow[] = []
  const bfOn = blackFridayPhase() !== 'after'
  const giftStock = vitaStock()
  const boosters = boosterPoster()
  // Ids are our own constants (promo.ts); quotes are escaped anyway.
  const bfIn = Array.from(BLACK_FRIDAY_IDS).map((id) => `'${id.replace(/'/g, "''")}'`).join(',')
  try {
    const [fresh, exclusive, bf] = await Promise.all([
      listProducts(`is_active = 1 AND is_new = 1 AND ${NOT_GIFT_SET_SQL}`, CARD_COLUMNS, { limit: 12, cacheable: true }),
      listProducts(`is_active = 1 AND is_exclusive = 1 AND ${NOT_GIFT_SET_SQL}`, CARD_COLUMNS, { limit: 12, cacheable: true }),
      bfOn ? listProducts(`is_active = 1 AND id IN (${bfIn}) AND ${NOT_GIFT_SET_SQL}`, CARD_COLUMNS, { limit: 100, cacheable: true }) : Promise.resolve([]),
    ])
    newRows = fresh.filter(canRecommend) as unknown as RawRow[]
    exclusiveRows = exclusive.filter(canRecommend) as unknown as RawRow[]
    bfRows = bf.filter(canRecommend) as unknown as RawRow[]
  } catch (error) {
    console.error('[home] product query failed:', error)
  }

  const newProducts = newRows.map(mapRow)
  const exclusiveProducts = exclusiveRows.map(mapRow)
  // In stock first; within that, big discounts first but mixed by type
  // (otherwise the −30% masks fill the whole top of the carousel).
  const bfTypeOf = (r: RawRow) => r.subcategory || r.category || ''
  const bfDisc = (r: RawRow) => Number(r.discount_amount) || 0
  const bfName = (r: RawRow) => r.name
  const bfAvail = bfRows.filter((r) => !mapRow(r).comingSoon)
  const bfSoon = bfRows.filter((r) => mapRow(r).comingSoon)
  const bfProducts = [...mixBlackFriday(bfAvail, bfTypeOf, bfDisc, bfName, (r) => r.id), ...mixBlackFriday(bfSoon, bfTypeOf, bfDisc, bfName)].map(mapRow)

  return (
    <main className="min-h-screen -mt-[86px]">
      {/* Hero spans the full viewport from top:0 — so the floating header capsule
          appears DIRECTLY over the Hero face image, with no gap or backdrop strip. */}
      <div className="fixed top-0 left-0 right-0 h-[100svh] z-0 bg-[#F5F4F8]">
        <Hero bf={bfOn} initialVitaStock={await giftStock} boosters={await boosters} />
      </div>

      {/* Spacer: header height + hero visible area */}
      <div className="h-[100svh]" />

      {/* Корінець Skin Test — стоїть на верхньому краї блакитного блоку і їде разом з ним */}
      <div className="relative z-[11] flex justify-center -mb-px">
        <SkinTestStub />
      </div>

      {/* Content sections that scroll over the hero.
          translate3d promotes this to its own GPU layer so the fixed hero behind it doesn't
          repaint on every scroll frame; `contain: paint` further isolates section paints. */}
      <div
        className="relative z-10 bg-[#E2F9FF] rounded-t-[30px] sm:rounded-t-[40px] shadow-[0_-8px_30px_rgba(0,0,0,0.08)] overflow-hidden"
        style={{ transform: 'translate3d(0,0,0)', contain: 'paint' }}
      >
        <SnowDrift />
        <GiftBanner />
        <div className="relative px-4 pt-6"><GiftBudgets /></div>
        {[12,1,2].includes(month) && (
          <div className="relative mx-auto max-w-2xl px-6 pb-3">
            <Link href="/winter-care" prefetch={false} className="group flex items-center justify-between gap-4 rounded-[22px] border border-white bg-gradient-to-r from-white to-[#F3EFFF] px-5 py-4 text-[#242449]">
              <span><strong className="block text-lg">Зимовий догляд</strong>
                <span className="text-sm">Зволоження, маски та догляд за волоссям</span>
              </span>
              <span aria-hidden="true" className="text-2xl text-[#4348AE] transition-transform group-hover:translate-x-1">→</span>
            </Link>
          </div>
        )}
        <HomeIntro />
        <FeaturedIn />
        {bfOn && <BlackFridayProducts products={bfProducts} />}
        <NewProducts products={newProducts} />
        <Categories />
        <ExclusiveProducts products={exclusiveProducts} />
        <SubscribeSection />
        <DeliverySection />
        <ReviewsSection />
        <Footer />
      </div>
    </main>
  )
}
