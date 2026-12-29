'use client'

import { useInitialProduct } from './InitialProduct'
import EasyReviewForm from '@/components/reviews/EasyReviewForm'
import PriceException from '@/components/cart/PriceException'
import { GIFT_SET_IDS, boxDescription, giftSetSavings, giftMoney, portionSets, fixedGiftIds, medicubeTrios } from '@/lib/giftSets'
import { canRecommend } from '@/lib/miniatures'
import { GlobeLink } from '@/components/cart/PromoGift'
import StickyPurchase from '@/components/StickyPurchase'
import { MessageDialog } from '@/components/SiteMessageForm'
import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { lineHref, productLine } from '@/data/brandLines'
import { brandHref, brands, medicubeLogo } from '@/data/brands'
import SubscribeSection from '@/components/sections/SubscribeSection'
import DeliverySection from '@/components/sections/DeliverySection'
import Footer from '@/components/layout/Footer'
import { useCart } from '@/contexts/CartContext'
import WishlistButton from '@/components/WishlistButton'
import { decodeRouteId } from '@/lib/routeParams'
import { isPurchasable, isUnavailable, maxOrderable } from '@/lib/stock'
import { promoLabel } from '@/lib/promo'
import { useStoreStep } from '@/components/analytics/useStoreStep'

type Product = {
  separate_total?: number
  id: string
  name: string
  short_description: string | null
  long_description: string | null
  sale_price: number | null
  original_price: number | null
  discount_eligible: boolean
  discount_amount: number | null
  category: string | null
  subcategory: string | null
  brand: string | null
  image_url: string | null
  image_path: string | null
  image_url_2?: string | null
  image_url_3?: string | null
  image_url_4?: string | null
  image_url_5?: string | null
  image_url_6?: string | null
  image_url_7?: string | null
  image_url_8?: string | null
  image_url_9?: string | null
  image_url_10?: string | null
  image_url_11?: string | null
  image_url_12?: string | null
  volume_options?: string | null
  rating?: number | null
  review_count?: number | null
  stock_quantity: number | null
  coming_soon?: number | null
  tags?: string | null
  ingredients: string | null
  weight_grams?: number | null
  skin_type?: string | null
  // Rich sections — one per product-page tab (synced from the sheet)
  usage_instructions?: string | null
  clinical_proof?: string | null
  solves_problems?: string | null
  key_ingredients?: string | null
  fit_skin?: string | null
  compatibility?: string | null
}

type SimilarProduct = {
  id: string
  name: string
  sale_price: number | null
  original_price: number | null
  discount_amount: number | null
  image_url: string | null
  image_path: string | null
  is_new: number
  stock_quantity?: number | null
  coming_soon?: number | boolean | null
}

// ============ STAR RATING ============
// Stars are always shown fully filled (5/5) per design — the underlying review
// data still drives the count link below.
/** 1 відгук, 2 відгуки, 5 відгуків. */
function reviewsWord(n: number): string {
  const m10 = n % 10, m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'відгук'
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'відгуки'
  return 'відгуків'
}

function StarRating({ rating, reviewCount }: { rating: number; reviewCount: number }) {
  return <a className="text-sm underline underline-offset-4" href="#reviews">
    {'★ ' + rating.toFixed(1) + ' · Відгуки (' + reviewCount + ')'}
  </a>
}

// ============ QUANTITY SELECTOR ============
function QuantitySelector({
  quantity,
  onQuantityChange,
  max,
}: {
  quantity: number
  onQuantityChange: (qty: number) => void
  /** Фактичний залишок на складі — вище нього «+» не піднімається. */
  max: number
}) {
  const atMax = quantity >= max
  return (
    <div className="flex items-center border border-[#BBBBBB] w-[120px] h-[40px] justify-between px-[10px]">
      <button
        onClick={() => onQuantityChange(Math.max(1, quantity - 1))}
        className="text-[20px] text-black hover:text-[#7C83C9] transition-colors"
        aria-label="Decrease quantity"
      >
        −
      </button>
      <span className="text-[16px] font-normal text-black">{quantity}</span>
      <button
        onClick={() => onQuantityChange(Math.min(max, quantity + 1))}
        disabled={atMax}
        className="text-[20px] text-black hover:text-[#7C83C9] transition-colors disabled:text-[#CCCCCC] disabled:cursor-not-allowed disabled:hover:text-[#CCCCCC]"
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  )
}

// ============ VOLUME SELECTOR ============
function VolumeSelector({ 
  options, 
  selected, 
  onSelect 
}: { 
  options: string[]
  selected: string
  onSelect: (option: string) => void 
}) {
  if (!options.length) return null
  
  return (
    <div className="flex gap-3">
      {options.map((option) => (
        <button
          key={option}
          onClick={() => onSelect(option)}
          className={`h-[40px] px-[25px] py-[11px] border text-[16px] font-normal transition-colors ${
            selected === option 
              ? 'border-black bg-black text-white' 
              : 'border-[#BBBBBB] bg-[#E2F9FF] text-black hover:border-black'
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  )
}

// ============ IMAGE GALLERY ============
function ImageGallery({ images, productName }: { images: string[]; productName: string }) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const validImages = images.filter(Boolean)
  
  if (!validImages.length) {
    return (
      <div className="w-full aspect-square bg-[#F8F7FB] rounded-[20px] flex items-center justify-center">
        <span className="text-gray-400">No image</span>
      </div>
    )
  }

  const goToPrev = () => {
    setSelectedIndex((prev) => (prev === 0 ? validImages.length - 1 : prev - 1))
  }

  const goToNext = () => {
    setSelectedIndex((prev) => (prev === validImages.length - 1 ? 0 : prev + 1))
  }

  return (
    <div className="flex flex-col gap-2 sm:gap-4">
      <div className="relative w-full aspect-square bg-white rounded-[20px] overflow-hidden border border-[#E5E5E5]">
        <Image
          src={validImages[selectedIndex]}
          alt={productName}
          fill
          className="object-contain p-4"
          sizes="(min-width: 1024px) 50vw, 100vw"
          priority
        />
        
        {validImages.length > 1 && (
          <>
            <button
              onClick={goToPrev}
              className="absolute left-4 top-1/2 -translate-y-1/2 w-[48px] h-[48px] bg-[#E2F9FF] rounded-none flex items-center justify-center shadow-md hover:bg-gray-50 transition-colors"
              aria-label="Previous image"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button
              onClick={goToNext}
              className="absolute right-4 top-1/2 -translate-y-1/2 w-[48px] h-[48px] bg-[#E2F9FF] rounded-none flex items-center justify-center shadow-md hover:bg-gray-50 transition-colors"
              aria-label="Next image"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </>
        )}
      </div>

      {validImages.length > 1 && (
        <div className="flex justify-center gap-1.5 sm:gap-3">
          {validImages.slice(0, 6).map((img, index) => (
            <button
              key={index}
              onClick={() => setSelectedIndex(index)}
              aria-pressed={selectedIndex === index}
              className={`relative flex-1 min-w-0 max-w-[58px] sm:max-w-none aspect-square rounded-[8px] overflow-hidden border-2 transition-colors ${
                selectedIndex === index ? 'border-[#7C83C9]' : 'border-transparent'
              }`}
            >
              <Image
                src={img}
                alt={`${productName} - зображення ${index + 1}`}
                fill
                className="object-cover"
                // Мініатюри мають ~110 px на десктопі й ~90 px на телефоні —
                // 25vw/45vw змушували браузер тягнути вчетверо більший файл.
                sizes="(min-width: 1024px) 110px, 90px"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ============ BREADCRUMBS ============
function Breadcrumbs({ 
  category, 
  subcategory 
}: { 
  category: string | null
  subcategory: string | null 
}) {
  return (
    <nav className="flex items-center gap-2 text-[15px] sm:text-[21px] leading-[22px] sm:leading-[27px] mb-4 sm:mb-8 flex-wrap">
      <Link 
        href="/" 
        className="font-semibold text-black hover:text-[#7C83C9] transition-colors"
      >
        Головна
      </Link>
      {(category || subcategory) && <span className="text-[#999999]">&gt;</span>}
      {category && (
        <>
          <Link 
            prefetch={false}
            href={`/catalog?category=${encodeURIComponent(category)}`}
            className="font-semibold text-black hover:text-[#7C83C9] transition-colors"
          >
            {category}
          </Link>
          {subcategory && <span className="text-[#999999]">&gt;</span>}
        </>
      )}
      {subcategory && (
        <Link
          prefetch={false}
          href={`/catalog?subcategory=${encodeURIComponent(subcategory)}`}
          className="font-normal text-black hover:text-[#7C83C9] transition-colors"
        >
          {subcategory}
        </Link>
      )}
    </nav>
  )
}

// ============ PRODUCT TABS ============
// Single bordered box with horizontal tab strip on top and content below.
// Visual style mirrors the original Характеристики/Опис/Склад tabs — same
// border, same Bebas typography, same active-color (#4348AE) — just six tabs
// instead of three. Default: ОПИС selected.
type TabId =
  | 'description'
  | 'ingredients'
  | 'skin'
  | 'needs'
  | 'clinical'
  | 'usage'
  | 'compatibility'

function ProductTabs({ product }: { product: Product }) {
  // Each tab maps to its own field synced from the Google Sheet. Only tabs that
  // actually have content are shown, so products with partial data never render
  // empty or placeholder tabs. ОПИС always falls back to a short notice.
  const allSections: Array<{ id: TabId; label: string; content: string }> = [
    { id: 'description',   label: 'ОПИС',                  content: boxDescription(product.id, product.long_description?.trim() || product.short_description?.trim()) || 'Опис товару буде доданий найближчим часом.' },
    { id: 'usage',         label: 'СПОСІБ ЗАСТОСУВАННЯ',   content: product.usage_instructions?.trim() || '' },
    { id: 'skin',          label: 'ДЛЯ ЯКОЇ ШКІРИ',        content: product.fit_skin?.trim() || product.skin_type?.trim() || '' },
    { id: 'needs',         label: 'ЯКІ ПОТРЕБИ ВИРІШУЄ',   content: product.solves_problems?.trim() || '' },
    { id: 'clinical',      label: 'КЛІНІЧНО ПІДТВЕРДЖЕНО', content: product.clinical_proof?.trim() || '' },
    { id: 'compatibility', label: 'СУМІСНІСТЬ/ЗАСТЕРЕЖЕННЯ', content: product.compatibility?.trim() || '' },
    { id: 'ingredients',   label: 'СКЛАД',                 content: product.key_ingredients?.trim() || '' },
  ]
  const sections = allSections.filter((s) => s.content)

  const [activeTab, setActiveTab] = useState<TabId>('description')
  const active = sections.find((s) => s.id === activeTab) ?? sections[0]

  // Desktop tab strip uses equal-width columns (grid). The base font is 20px, but a
  // product with all 7 tabs makes the columns narrow enough that the longest label
  // would wrap. To keep every label on ONE line, measure the widest label against its
  // column and shrink the font by the minimum amount needed (never below 12px). Only
  // runs at the lg breakpoint (where the grid is active); below that the strip scrolls.
  const stripRef = useRef<HTMLDivElement>(null)
  const [fitFont, setFitFont] = useState<number | null>(null)
  const labelsKey = sections.map((s) => s.id).join('|')
  useEffect(() => {
    const strip = stripRef.current
    if (!strip) return
    let raf = 0
    const fit = () => {
      if (!strip.isConnected) return
      // Grid (equal columns) is only active at lg; otherwise the strip scrolls — no shrink.
      if (typeof window === 'undefined' || !window.matchMedia('(min-width: 1024px)').matches) {
        setFitFont(null)
        return
      }
      const BASE = 20
      const MIN = 12
      const btns = Array.from(strip.children) as HTMLElement[]
      if (!btns.length) return
      const cs = getComputedStyle(btns[0])
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)
      const ctx = document.createElement('canvas').getContext('2d')
      if (!ctx) return
      const lsEm = -0.025 // matches tracking-tight
      let font = BASE
      btns.forEach((b) => {
        const label = (b.textContent || '').trim()
        ctx.font = `${cs.fontWeight} ${BASE}px ${cs.fontFamily}`
        const textW = ctx.measureText(label).width + lsEm * BASE * label.length
        const avail = b.clientWidth - padX - 2
        if (avail > 0 && textW > avail) {
          font = Math.min(font, Math.floor((BASE * avail) / textW))
        }
      })
      setFitFont(font < BASE ? Math.max(MIN, font) : null)
    }
    const schedule = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(fit)
    }
    schedule()
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule)
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', schedule)
    }
  }, [labelsKey])

  return (
    <div className="border border-[#BBBBBB]">
      {/* Horizontal tab strip — scrolls on small screens; equal-width columns at lg
          with an auto-fitted font (see effect above) so every label stays on one line. */}
      <div
        ref={stripRef}
        className="flex lg:grid lg:grid-flow-col lg:auto-cols-fr items-stretch overflow-x-auto lg:overflow-visible scrollbar-hide border-b border-[#BBBBBB]"
      >
        {sections.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={fitFont ? { fontSize: `${fitFont}px` } : undefined}
            className={`flex items-center justify-center text-center flex-shrink-0 whitespace-nowrap px-4 sm:px-3 lg:px-3 h-[50px] sm:min-h-[56px] font-bebas text-[15px] sm:text-[17px] lg:text-[20px] leading-none tracking-tight transition-colors ${
              active.id === tab.id
                ? 'text-[#4348AE] border-b-2 border-[#4348AE] -mb-px'
                : 'text-[#C1C1C1] hover:text-[#999999]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content — each Enter (new line) becomes its own paragraph with spacing;
          runs of blank lines collapse into a single gap. */}
      <div className="p-6 sm:p-[40px_60px] min-h-[200px] lg:min-h-[280px] text-[15px] sm:text-[16px] leading-[1.65] text-black">
        {active.content
          .split(/\n+/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((para, i) => (
            <p key={i} className={i > 0 ? 'mt-3' : ''}>{para}</p>
          ))}
      </div>
    </div>
  )
}

// ============ FAQ SECTION ============
type FAQItem = {
  question: string
  answer: string
}

// Build a "коли краще використовувати" answer from the product's usage instructions
// (column "Спосіб застосування"). Derived live, so it always matches the sheet.
function whenToUseAnswer(usage?: string | null, name?: string): string {
  const u = (usage || '').toLowerCase()
  if (!u.trim()) {
    return 'Засіб можна використовувати як вранці, так і ввечері — у складі вашої повсякденної рутини догляду. Якщо у формулі є кислоти чи ретиноїди, краще застосовувати ввечері та завершувати ранковий догляд засобом із SPF.'
  }
  const n = (name || '').toLowerCase()
  const has = (...a: string[]) => a.some((s) => u.includes(s))
  const inName = (...a: string[]) => a.some((s) => n.includes(s))

  const morning = has('вранц', 'зранку', 'ранков', 'ранку', 'вдень')
  const evening = has('ввечері', 'увечері', 'вечірн', 'на ніч', 'перед сном', 'вночі')
  const acids = /\b(aha|bha|pha)\b/.test(n + ' ' + u)
  const isShampoo = has('шампун') || inName('shampoo', 'шампун')
  const isSpf = inName('spf', 'sun cream', 'sunscreen', 'сонцезахис') || has('сонцезахисний крем')
  const isExfoliant =
    acids || has('пілінг', 'ексфоліац', 'відлущ', 'саліцилов', 'гліколев', 'янтарна кислота', 'ретинол', 'ретиноїд') || inName('peeling', 'пілінг', 'retinol', 'ретинол')
  const isSupplement =
    inName('gummy', 'jelly stick', 'probiotic', 'collagen 5000') ||
    has('таблет', 'мармелад', 'натще', 'під час їжі', 'розжув', 'запива', 'добову порцію', 'рекомендована добова', 'дієтична добавка')

  let freq = ''
  const wk = u.match(/(\d+)\s*[–-]?\s*(\d+)?\s*раз[а-яіїє]*\s*(на|в)\s*тижд/)
  if (has('щоденн', 'щодня', 'кожен день', 'кожного дня')) freq = 'щодня'
  else if (wk) freq = wk[2] ? `${wk[1]}–${wk[2]} рази на тиждень` : `${wk[1]} раз(и) на тиждень`

  let timing: string
  if (isSupplement) timing = evening ? 'ввечері, перед сном' : 'у будь-який зручний час, дотримуючись добової порції'
  else if (isShampoo) timing = 'під час миття волосся'
  else if (isSpf) timing = 'вранці, останнім кроком догляду'
  else if (isExfoliant) timing = 'ввечері'
  else if (morning && evening) timing = 'і вранці, і ввечері'
  else if (evening) timing = 'ввечері, у вечірній рутині'
  else if (morning) timing = 'вранці'
  else timing = 'як вранці, так і ввечері'

  let ans = `Найкраще використовувати ${timing}${freq ? ' — ' + freq : ''}.`
  if (isExfoliant) ans += ' У складі активні кислоти/ретиноїди, тож застосовуйте ввечері, а вранці завершуйте догляд засобом із SPF.'
  else if (isSpf) ans += ' Оновлюйте кожні 2–3 години за активного перебування на сонці.'
  return ans
}

// Q "чутлива шкіра" ← column "Для якої шкіри підходить"
function sensitiveSkinAnswer(fit?: string | null): string {
  const f = (fit || '').toLowerCase()
  if (!f.trim()) return 'Засіб делікатний і загалом підходить для чутливої шкіри. Перед першим використанням зробіть тест на невеликій ділянці (наприклад, на згині ліктя) і зачекайте 24 години.'
  if (f.includes('чутлив')) return 'Так, засіб підходить і для чутливої шкіри.'
  if (/всі типи|всіх типів|будь-як.{0,5}тип|для всіх типів/.test(f)) return 'Так, підходить для всіх типів шкіри, включно з чутливою. Перед першим застосуванням рекомендуємо тест на невеликій ділянці.'
  const types: string[] = []
  if (f.includes('жирн')) types.push('жирної')
  if (f.includes('сух')) types.push('сухої')
  if (f.includes('комбінован')) types.push('комбінованої')
  if (f.includes('нормальн')) types.push('нормальної')
  if (f.includes('проблемн')) types.push('проблемної')
  if (f.includes('зріл') || f.includes('віков')) types.push('зрілої')
  if (f.includes('зневоднен')) types.push('зневодненої')
  if (types.length) return `Засіб найкраще підходить для ${types.join(', ')} шкіри. Для чутливої шкіри рекомендуємо спершу зробити тест на невеликій ділянці.`
  return 'Для чутливої шкіри рекомендуємо перед застосуванням зробити тест на невеликій ділянці шкіри й зачекати 24 години.'
}

// Q "як часто" ← column "Спосіб застосування"
function frequencyAnswer(usage?: string | null): string {
  const u = (usage || '').toLowerCase()
  if (!u.trim()) return 'Користуйтесь засобом згідно з рекомендаціями на упаковці — зазвичай у складі повсякденної рутини догляду.'
  const perDay = u.match(/(\d+)\s*[–-]?\s*(\d+)?\s*раз[а-яіїє]*\s*(на|в)\s*(день|добу)/)
  const wk = u.match(/(\d+)\s*[–-]?\s*(\d+)?\s*раз[а-яіїє]*\s*(на|в)\s*тижд/)
  if (/щоденн|щодня|кожен день|кожного дня/.test(u)) {
    if (perDay) return `Засіб підходить для щоденного застосування — ${perDay[2] ? perDay[1] + '–' + perDay[2] : perDay[1]} раз(и) на день.`
    return 'Засіб підходить для щоденного застосування — використовуйте його регулярно у складі своєї рутини догляду.'
  }
  if (wk) return `Рекомендована частота — ${wk[2] ? wk[1] + '–' + wk[2] + ' рази' : wk[1] + ' раз(и)'} на тиждень.`
  if (perDay) return `Використовуйте ${perDay[2] ? perDay[1] + '–' + perDay[2] : perDay[1]} раз(и) на день згідно зі способом застосування.`
  return 'Користуйтесь засобом регулярно, згідно з рекомендаціями зі способу застосування.'
}

// Q "час до результату" ← column "Клінічно підтверджено"
function weekWord(n: number): string {
  const a = n % 10, b = n % 100
  if (a === 1 && b !== 11) return 'тиждень'
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'тижні'
  return 'тижнів'
}
function resultsTimeAnswer(clinical?: string | null, name?: string, subcategory?: string | null): string {
  // Masks give an immediate effect — override with a "after first use" answer.
  const n = (name || '').toLowerCase()
  const sub = (subcategory || '').toLowerCase()
  const isMask = (/маск|mask/.test(n) || sub.includes('маск')) && !/applicator|аплікатор|brush|лопатк|щітк/.test(n)
  if (isMask) return 'Перший результат помітний вже після першого використання.'

  const c = (clinical || '').toLowerCase()
  if (!c.trim()) return 'Перші результати зазвичай помітні через 2–3 тижні регулярного використання; для максимального ефекту рекомендуємо курс 4–6 тижнів.'
  const oneUse = /після\s*1\s*використан|з першого застосуванн|вже після першого|після першого використан/.test(c)
  const weeks = /(?:після|за|через)\s*(\d+)\s*(?:[–-]\s*(\d+)\s*)?тижн/.exec(c)
  const parts: string[] = []
  if (oneUse) parts.push('частину ефекту помітно вже після першого застосування')
  if (weeks) {
    const w = weeks[2] ? `${weeks[1]}–${weeks[2]} ${weekWord(+weeks[2])}` : `${weeks[1]} ${weekWord(+weeks[1])}`
    parts.push(`виразніший результат — приблизно за ${w} регулярного застосування`)
  }
  if (parts.length) return `За даними виробника, ${parts.join('; ')}.`
  return 'Засіб має підтверджену ефективність; перші результати зазвичай помітні через 2–3 тижні регулярного застосування, повний ефект — через 4–6 тижнів.'
}

// ── Product-type aware FAQ ──────────────────────────────────────────────
// Skincare FAQ (sensitive skin / morning-evening routine / weeks-to-result) is
// meaningless for ingestible supplements (gummies, collagen sticks, probiotics)
// or for passive tools (towel, sponge, brush). For those we show a tailored set
// of questions with correct, researched answers instead of guessed skincare text.
type FaqProduct = {
  id: string
  usage_instructions?: string | null
  fit_skin?: string | null
  clinical_proof?: string | null
  subcategory?: string | null
  category?: string | null
  name: string
}

function asSentence(s: string): string {
  const t = (s || '').trim()
  if (!t) return ''
  const capped = t.charAt(0).toUpperCase() + t.slice(1)
  return /[.!?…]$/.test(capped) ? capped : capped + '.'
}

function faqProductType(p: FaqProduct): 'supplement' | 'tool' | 'skincare' {
  const n = (p.name || '').toLowerCase()
  const cat = (p.category || '').toLowerCase()
  // Passive tools / accessories — but NOT treatment pads (those answer skincare Qs well).
  const isTool = /(towel|рушник|sponge|спонж|brush|пензл|щітк|applicator|аплікатор|spatula|лопатк|шпатель)/.test(n)
  if (isTool && !/\bpad\b|п[ае]ди|п[ае]д[іиа]/.test(n)) return 'tool'
  // Ingestible supplements / inner beauty.
  const ingestible = /gummy|мармелад|jelly stick|желейн.{0,4}стік|probiotic|пробіотик|синбіотик|таблетк|драже|саше|sachet|\binner\b|collagen\s*\d{3,}|колаген\s*\d{3,}/.test(n)
  const isHealthCare = cat.includes('health') && cat.includes('care')
  if (isHealthCare || ingestible) {
    const topical = /крем|cream|сироват|serum|тонер|toner|есенц|essence|лосьйон|lotion|cleansing|очищенн|маск|mask|гель|gel/.test(n)
    if (!topical) return 'supplement'
  }
  return 'skincare'
}

function supplementKind(n: string): 'sleep' | 'probiotic' | 'glutathione' | 'collagen' | 'generic' {
  const s = n.toLowerCase()
  if (/melamate|мелатонін|melatonin|sleep|для сну|\bсну\b|\bсон\b/.test(s)) return 'sleep'
  if (/probiotic|пробіотик|синбіотик|lactofit|лактоф/.test(s)) return 'probiotic'
  if (/glutathione|глутатіон/.test(s)) return 'glutathione'
  if (/collagen|колаген|biotin|біотин/.test(s)) return 'collagen'
  return 'generic'
}

function supplementFaqs(p: FaqProduct): FAQItem[] {
  const kind = supplementKind(p.name || '')
  const usage = (p.usage_instructions || '').trim()
  const clinical = (p.clinical_proof || '').trim()
  let intake: string, freq: string, when: string, results: string
  switch (kind) {
    case 'sleep':
      intake = 'Розжуйте 1 мармеладку — запивати водою не потрібно. Не перевищуйте рекомендовану добову порцію.'
      freq = '1 мармеладка на день. Засіб призначений для щоденного приймання курсом.'
      when = 'Найкраще приймати приблизно за 30–60 хвилин до сну.'
      results = 'Засіб сприяє розслабленню та легшому засинанню — багато хто відчуває ефект уже в перші дні, а стабільніший результат настає за 2–4 тижні регулярного приймання.'
      break
    case 'probiotic':
      intake = 'Висипте вміст 1 стіка безпосередньо в рот або розчиніть у воді кімнатної температури (не гарячій, щоб зберегти живі бактерії).'
      freq = '1 стік на день. Підходить для щоденного приймання курсом.'
      when = 'У будь-який зручний час; зручно приймати вранці. Головне — робити це регулярно щодня.'
      results = 'Для відчутного балансу травлення зазвичай потрібно 1–2 тижні регулярного приймання.'
      break
    case 'glutathione':
      intake = 'Приймайте 1 порцію (саше/стік) на день. Не перевищуйте рекомендовану добову норму.'
      freq = '1 порція на день, курсом.'
      when = 'У будь-який зручний час доби, бажано щодня в один і той самий час.'
      results = 'Для рівнішого тону та сяйва шкіри зазвичай потрібно 4–8 тижнів регулярного приймання.'
      break
    case 'collagen':
      intake = 'Приймайте 1 порцію (стік/желе/напій) на день: желе можна з’їсти безпосередньо, рідкий колаген — випити. Запивати не обов’язково.'
      freq = '1 порція на день. Підходить для щоденного приймання курсом.'
      when = 'У будь-який зручний час; для кращого засвоєння можна приймати натще або перед сном. Головне — регулярність.'
      results = 'Покращення пружності та зволоженості шкіри, стану волосся й нігтів зазвичай помітне за 4–8 тижнів регулярного приймання.'
      break
    default:
      intake = 'Приймайте 1 порцію на день згідно з рекомендаціями на упаковці.'
      freq = '1 порція на день, курсом.'
      when = 'У будь-який зручний час доби, бажано щодня в один і той самий час.'
      results = 'Перші результати зазвичай помітні за кілька тижнів регулярного приймання.'
  }
  // Respect explicit sheet data if the owner fills it in later.
  if (usage) { intake = asSentence(usage); freq = frequencyAnswer(usage); when = whenToUseAnswer(usage, p.name) }
  if (clinical) results = resultsTimeAnswer(clinical, p.name, p.subcategory)
  return [
    { question: 'Як приймати цей засіб?', answer: intake },
    { question: 'Як часто потрібно приймати цей засіб?', answer: freq },
    { question: 'Коли краще приймати цей засіб?', answer: when },
    { question: 'Коли з’явиться результат?', answer: results },
  ]
}

function toolFaqs(p: FaqProduct): FAQItem[] {
  const n = (p.name || '').toLowerCase()
  const usage = (p.usage_instructions || '').trim()
  const isTowel = /towel|рушник/.test(n)
  const isSponge = /sponge|спонж/.test(n)
  let use: string, sensitive: string, often: string, care: string
  if (isTowel) {
    use = 'Змочіть рушник теплою водою, нанесіть гель для душу та м’якими круговими рухами пройдіться по тілу, після чого змийте водою.'
    sensitive = 'Так. Рушник зроблений з м’якої тканини й делікатно очищує шкіру. Для чутливої шкіри використовуйте легкий натиск і не тріть надто інтенсивно.'
    often = 'Для делікатного очищення можна користуватися щодня, а для відлущування — 2–3 рази на тиждень.'
    care = 'Після використання добре прополощіть рушник і повісьте сушитися в провітрюваному місці, щоб уникнути розмноження бактерій.'
  } else if (isSponge) {
    use = 'Змочіть спонж водою до м’якості, нанесіть на нього очищувальний засіб і м’якими круговими рухами очистіть обличчя, потім ретельно сполосніть.'
    sensitive = 'Так. Спонж делікатний і підходить для чутливої шкіри — використовуйте легкі рухи без сильного натиску.'
    often = 'Можна використовувати щодня під час умивання.'
    care = 'Після кожного використання ретельно промивайте спонж і просушуйте. Рекомендуємо змінювати його кожні 1–2 місяці.'
  } else {
    use = 'Наберіть засіб на аплікатор і рівномірно розподіліть його по шкірі. Інструмент допомагає нанести продукт гігієнічно, не торкаючись його руками.'
    sensitive = 'Так. Інструмент виготовлений з гладкого делікатного матеріалу й підходить для чутливої шкіри.'
    often = 'Використовуйте щоразу під час нанесення відповідного засобу.'
    care = 'Після використання промийте інструмент водою з милом і дайте йому повністю висохнути.'
  }
  if (usage) use = asSentence(usage)
  return [
    { question: 'Як користуватися цим аксесуаром?', answer: use },
    { question: 'Чи підходить цей аксесуар для чутливої шкіри?', answer: sensitive },
    { question: 'Як часто можна використовувати?', answer: often },
    { question: 'Як доглядати за виробом?', answer: care },
  ]
}

function buildFaqs(product: FaqProduct): FAQItem[] {
  if (medicubeTrios.has(product.id)) return [
    { question: 'Що входить до боксу?', answer: 'Один повнорозмірний крем, одна банка педів і одна тканинна маска Medicube у подарунок. Усі три засоби вже в наборі.' },
    { question: 'Як пораховано знижку?', answer: 'Перекреслена ціна — це сума цін крему та педів окремо. Знижка діє на цю суму. Вартість маски до неї не додаємо.' },
    { question: 'Чи потрібно додавати маску в кошик окремо?', answer: 'Ні, ми покладемо її до боксу. Якщо окремо додати ще одну маску, вона буде додатковою платною позицією.' },
  ]
  const type = faqProductType(product)
  if (type === 'supplement') return supplementFaqs(product)
  if (type === 'tool') return toolFaqs(product)
  return [
    { question: 'Чи підходить цей засіб для чутливої шкіри?', answer: sensitiveSkinAnswer(product.fit_skin) },
    { question: 'Як часто потрібно використовувати цей засіб?', answer: frequencyAnswer(product.usage_instructions) },
    { question: 'Коли краще використовувати цей засіб?', answer: whenToUseAnswer(product.usage_instructions, product.name) },
    { question: 'Скільки часу потрібно для видимого результату?', answer: resultsTimeAnswer(product.clinical_proof, product.name, product.subcategory) },
  ]
}

function FAQSection({
  product,
}: {
  product: FaqProduct
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  const faqs: FAQItem[] = buildFaqs(product)

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index)
  }

  return (
    <section className="py-16">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
        <h2 className="font-bebas text-[48px] sm:text-[64px] lg:text-[80px] leading-[1] text-black mb-10">
          ПОШИРЕНІ ЗАПИТАННЯ
        </h2>

        <div className="flex flex-col">
          {faqs.map((faq, index) => (
            <div
              key={index}
              className={`border transition-colors ${
                openIndex === index 
                  ? 'bg-[#FFE8F0] border-[#D56989]' 
                  : 'border-[#BBBBBB]'
              } ${index > 0 ? '-mt-px' : ''}`}
            >
              <button
                onClick={() => toggleFAQ(index)}
                className="w-full flex items-center justify-between px-[20px] sm:px-[30px] py-[20px] text-left"
              >
                <span className={`text-[14px] sm:text-[16px] ${openIndex === index ? 'font-semibold' : 'font-normal'} text-black pr-4`}>
                  {faq.question}
                </span>
                <span className="w-[30px] h-[30px] flex items-center justify-center flex-shrink-0">
                  {openIndex === index ? (
                    <svg width="20" height="2" viewBox="0 0 20 2" fill="none">
                      <path d="M0 1H20" stroke="black" strokeWidth="2" />
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <path d="M10 0V20M0 10H20" stroke="black" strokeWidth="2" />
                    </svg>
                  )}
                </span>
              </button>
              
              {openIndex === index && (
                <div className="px-[20px] sm:px-[30px] pb-[20px]">
                  <p className="text-[14px] sm:text-[16px] text-black leading-[1.5]">
                    {faq.answer}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ============ REVIEW TYPES ============
type Review = {
  id: string
  product_id: string
  author_name: string
  author_email: string | null
  rating: number
  title: string | null
  content: string
  is_verified_purchase: boolean
  is_approved: boolean
  reply: string | null
  reply_at: string | null
  created_at: string
  updated_at: string
}

// ============ PRODUCT REVIEWS SECTION ============
const REVIEW_BACKGROUNDS = ['#FFE8F0', '#FFFFD5', '#E2F9FF']

function ProductReviewsSection({ 
  productId, 
  productName,
  reviews,
  isModalOpen,
  setIsModalOpen,
  onReviewSubmitted
}: { 
  productId: string
  productName: string
  reviews: Review[]
  isModalOpen: boolean
  setIsModalOpen: (open: boolean) => void
  onReviewSubmitted: () => void
}) {
  const [expandedReviews, setExpandedReviews] = useState<Set<string>>(new Set())

  const toggleExpand = (reviewId: string) => {
    const newExpanded = new Set(expandedReviews)
    if (newExpanded.has(reviewId)) {
      newExpanded.delete(reviewId)
    } else {
      newExpanded.add(reviewId)
    }
    setExpandedReviews(newExpanded)
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('uk-UA', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  return (
    <section id="reviews" className="bg-[#E2F9FF] py-16 sm:py-20">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
        <div className="flex items-start sm:items-end justify-between gap-4 sm:gap-6 mb-12 flex-col sm:flex-row">
          <h2 className="font-bebas uppercase text-black text-[48px] leading-[52px] sm:text-[64px] sm:leading-[68px] lg:text-[80px] lg:leading-[80px]">
            Відгуки {reviews.length > 0 && <span className="text-[#999999]">({reviews.length})</span>}
          </h2>
          <button
            onClick={() => setIsModalOpen(true)}
            className="h-[50px] px-[61px] py-[14px] border border-black text-black font-semibold text-[16px] uppercase tracking-wide hover:bg-black hover:text-white transition-colors"
          >
            Залишити відгук
          </button>
        </div>

        {reviews.length === 0 ? (
          // Empty state
          <div className="bg-[#F8F7FB] rounded-[20px] p-8 sm:p-12 text-center">
            <div className="w-20 h-20 mx-auto mb-6 bg-[#BCC2F4] rounded-full flex items-center justify-center">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <h3 className="text-[24px] font-semibold text-black mb-3">
              Поки немає відгуків
            </h3>
            <p className="text-[16px] text-gray-600 mb-6 max-w-md mx-auto">
              Будьте першим, хто залишить відгук про цей товар! Ваша думка допоможе іншим покупцям зробити правильний вибір.
            </p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex h-[50px] px-8 items-center justify-center bg-[#BCC2F4] text-black font-semibold text-[16px] uppercase tracking-wide hover:bg-[#A8AFEB] transition-colors"
            >
              Написати перший відгук
            </button>
          </div>
        ) : (
          // Reviews grid
          <div className="relative">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {reviews.slice(0, 6).map((review, index) => {
                const isExpanded = expandedReviews.has(review.id)
                const shouldTruncate = review.content.length > 200
                
                return (
                  <div
                    key={review.id}
                    className="relative rounded-[20px] p-[30px] pt-[30px] pb-[40px]"
                    style={{ backgroundColor: REVIEW_BACKGROUNDS[index % 3] }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-gilroy text-[16px] leading-[21px] font-medium text-black">
                        {formatDate(review.created_at)}
                      </span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <svg
                            key={star}
                            width="18"
                            height="18"
                            viewBox="0 0 20 20"
                            fill={star <= review.rating ? '#E57373' : 'none'}
                            stroke="#E57373"
                            strokeWidth="1.5"
                          >
                            <path d="M10 1.5l2.47 5.01 5.53.8-4 3.9.94 5.5L10 14.26l-4.94 2.45.94-5.5-4-3.9 5.53-.8L10 1.5z" />
                          </svg>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 mt-6">
                      <div className="w-[48px] h-[48px] rounded-full bg-[#7C83C9] flex items-center justify-center text-white font-semibold text-[16px]">
                        {getInitials(review.author_name)}
                      </div>
                      <div>
                        <p className="font-gilroy text-[16px] leading-[21px] font-medium text-black">
                          {review.author_name}
                        </p>
                        {review.is_verified_purchase && (
                          <p className="font-gilroy text-[14px] leading-[18px] font-normal text-green-600 flex items-center gap-1">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                            </svg>
                            Підтверджена покупка
                          </p>
                        )}
                      </div>
                    </div>

                    {review.title && (
                      <p className="mt-4 font-gilroy text-[18px] leading-[24px] font-semibold text-black">
                        {review.title}
                      </p>
                    )}

                    <p className="mt-4 font-gilroy text-[16px] leading-[22px] sm:text-[18px] sm:leading-[24px] font-normal tracking-[0.01em] text-black">
                      {shouldTruncate && !isExpanded 
                        ? `${review.content.slice(0, 200)}...` 
                        : review.content
                      }
                    </p>

                    {shouldTruncate && (
                      <button
                        onClick={() => toggleExpand(review.id)}
                        className="mt-4 font-gilroy text-[16px] leading-[22px] sm:text-[18px] sm:leading-[24px] font-semibold text-black hover:underline"
                      >
                        {isExpanded ? 'Згорнути' : 'Читати далі'}
                      </button>
                    )}

                    {review.reply && (
                      <div className="mt-5 rounded-[14px] bg-white/70 p-4 border-l-4 border-[#7C83C9]">
                        <p className="font-gilroy text-[14px] leading-[18px] font-semibold text-[#4348AE]">
                          Відповідь eonni
                        </p>
                        <p className="mt-1 font-gilroy text-[15px] leading-[21px] text-black/80 whitespace-pre-line">
                          {review.reply}
                        </p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Review Form Modal */}
        <EasyReviewForm
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          productId={productId}
          productName={productName}
          onSubmitted={onReviewSubmitted}
        />
      </div>
    </section>
  )
}

// ============ FREQUENTLY BOUGHT TOGETHER ============
// Two complementary picks per product. We have no purchase-history yet, so the
// pairing is rule-based on the product's attributes:
//   1) Routine step (cleanser→toner→serum→cream→SPF, plus mask/eye/lip/hair/
//      body/device/supplement) — we recommend the NEXT logical step(s), the way
//      a real K-beauty routine is built, not another of the same type.
//   2) Same brand (people complete a brand's set) — a bonus.
//   3) Shared active-ingredient tags — a bonus.
//   4) Shared skin type — a bonus.
// The 2nd pick prefers a different step than the 1st for variety. Each card
// shows the dominant reason it was chosen, so the logic is transparent.
type FbtItem = {
  id: string
  name: string
  sale_price: number | null
  image_url: string | null
  image_path: string | null
  subcategory: string | null
  brand: string | null
  tags: string | null
  skin_type: string | null
  coming_soon?: number | null
  stock_quantity?: number | null
}

type RoutineStep =
  | 'cleanser' | 'toner' | 'serum' | 'cream' | 'spf' | 'mask'
  | 'eye' | 'lip' | 'hair' | 'body' | 'device' | 'supplement' | 'other'

/** Компактні теги під кнопками: перші кілька, решта — за «+N». */
function ProductTags({ tags }: { tags?: string | null }) {
  const [open, setOpen] = useState(false)
  const list = (tags || '').split(',').map((t) => t.trim()).filter(Boolean)
  if (list.length === 0) return null
  const LIMIT = 6
  const shown = open ? list : list.slice(0, LIMIT)
  return (
    <div className="mt-4 w-full max-w-[605px] flex flex-wrap items-center gap-1">
      {shown.map((tag, i) => (
        <Link
          key={i}
          prefetch={false}
          href={`/catalog?tag=${encodeURIComponent(tag)}`}
          className="text-[11px] leading-[16px] px-2 py-[1px] rounded-full bg-[#F5F3FF] text-[#4348AE] hover:bg-[#E7DEFF] transition-colors"
        >
          {tag}
        </Link>
      ))}
      {list.length > LIMIT && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="text-[11px] leading-[16px] px-2 py-[1px] rounded-full text-[#4348AE] underline"
        >
          {open ? 'згорнути' : `+${list.length - LIMIT}`}
        </button>
      )}
    </div>
  )
}

function routineStep(name?: string | null, subcategory?: string | null, tags?: string | null): RoutineStep {
  const s = `${subcategory || ''} ${name || ''} ${tags || ''}`.toLowerCase()
  if (/spf|sun ?cream|sunscreen|сонцезахис/.test(s)) return 'spf'
  if (/шампун|кондиц|волосс|\bhair\b|бальзам для волосся/.test(s)) return 'hair'
  if (/добавк|gummy|мармелад|probiotic|пробіотик|саше|колаген\s*\d{3,}|jelly stick|\binner\b/.test(s)) return 'supplement'
  if (/девайс|прилад|пристр|booster|бустер|масажер|device|age-?r/.test(s)) return 'device'
  if (/тіло|\bbody\b|для рук|для ніг|hand cream|foot/.test(s)) return 'body'
  if (/очі|\beye\b|навколо очей/.test(s)) return 'eye'
  if (/губ|\blip\b/.test(s)) return 'lip'
  if (/маск|\bmask\b/.test(s)) return 'mask'
  if (/очищенн|cleans|пінк|гель для вмив|демакіяж|гідрофіл|вмиван/.test(s)) return 'cleanser'
  if (/сироват|serum|ампул|ampoule|шот|\bshot\b/.test(s)) return 'serum'
  if (/тонер|toner|п[ае]ди|\bп[ае]д/.test(s) || /essence|есенц/.test(s)) return 'toner'
  if (/крем|cream|молочко|емульс|lotion|гель-крем/.test(s)) return 'cream'
  return 'other'
}

const STEP_PAIRS: Record<RoutineStep, RoutineStep[]> = {
  cleanser: ['toner', 'serum', 'cream'],
  toner: ['serum', 'cream', 'cleanser'],
  serum: ['cream', 'toner', 'spf'],
  cream: ['serum', 'cleanser', 'spf'],
  spf: ['serum', 'cream', 'cleanser'],
  mask: ['serum', 'cream', 'toner'],
  eye: ['serum', 'cream'],
  lip: ['cream', 'serum'],
  hair: ['hair'],
  body: ['body'],
  device: ['serum', 'cream', 'device'],
  supplement: ['supplement', 'serum'],
  other: ['serum', 'cream', 'cleanser'],
}

function tagSet(s?: string | null) {
  return new Set((s || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean))
}

function recommendTwo(
  current: { id: string; name: string; subcategory: string | null; brand: string | null; tags?: string | null; skin_type?: string | null },
  pool: FbtItem[]
): { item: FbtItem; reason: string; step: RoutineStep }[] {
  const curStep = routineStep(current.name, current.subcategory, current.tags)
  const curTags = tagSet(current.tags)
  const curSkin = tagSet(current.skin_type)
  const partners = STEP_PAIRS[curStep] || []
  const sameTypeOk = curStep === 'hair' || curStep === 'body' || curStep === 'supplement'

  const scored = pool
    .filter(p => p.id !== current.id && canRecommend(p) && isPurchasable(p) && (p.sale_price ?? 0) > 0)
    .map(p => {
      const step = routineStep(p.name, p.subcategory, p.tags)
      const reasons: { w: number; text: string }[] = []
      let score = 0
      const pi = partners.indexOf(step)
      if (pi >= 0) { const w = 6 - pi; score += w; reasons.push({ w, text: 'Доповнює догляд (наступний крок)' }) }
      if (step === curStep && !sameTypeOk) score -= 2
      if (p.brand && current.brand && p.brand.toLowerCase() === current.brand.toLowerCase()) {
        score += 2.5; reasons.push({ w: 2.5, text: `Той самий бренд` })
      }
      const sharedTags = Array.from(tagSet(p.tags)).filter(t => curTags.has(t)).length
      if (sharedTags > 0) { const w = sharedTags * 1.5; score += w; reasons.push({ w, text: 'Схожі активні компоненти' }) }
      const sharedSkin = Array.from(tagSet(p.skin_type)).filter(t => curSkin.has(t)).length
      if (sharedSkin > 0) { const w = sharedSkin; score += w; reasons.push({ w, text: 'Підходить вашому типу шкіри' }) }
      reasons.sort((a, b) => b.w - a.w)
      return { item: p, step, score, reason: reasons[0]?.text || 'Гарна пара до цього засобу' }
    })
    .sort((a, b) => b.score - a.score)

  if (scored.length === 0) return []
  const picks = [scored[0]]
  const firstStep = scored[0].step
  let second = scored.slice(1).find(s => s.step !== firstStep)
  if (!second) second = scored[1]
  if (second) picks.push(second)
  return picks
}

function FrequentlyBoughtTogether({ current }: { current: Product }) {
  const [recs, setRecs] = useState<{ item: FbtItem; reason: string }[]>([])
  const [addingId, setAddingId] = useState<string | null>(null)
  // Окремо від addingId: галочку показуємо лише після успішної відповіді.
  const [addedId, setAddedId] = useState<string | null>(null)
  const { addToCart } = useCart()

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(
          `/api/products?category=${encodeURIComponent(current.category || '')}&limit=60&exclude=${encodeURIComponent(current.id)}`
        )
        if (!res.ok) return
        const data = await res.json()
        const pool: FbtItem[] = Array.isArray(data) ? data : data.products || []
        if (!cancelled) setRecs(recommendTwo(current, pool))
      } catch {
        /* ignore */
      }
    })()
    return () => { cancelled = true }
  }, [current])

  if (recs.length === 0) return null

  const handleAdd = async (id: string) => {
    setAddingId(id)
    const ok = await addToCart(id)
    setAddingId(null)
    if (ok) {
      setAddedId(id)
      setTimeout(() => setAddedId((v) => (v === id ? null : v)), 1500)
    }
  }

  return (
    <section className="py-12 sm:py-16 bg-[#E2F9FF]">
      <div className="max-w-[900px] mx-auto px-6 sm:px-8">
        <h2 className="font-bebas uppercase text-black text-[34px] sm:text-[44px] leading-[1.05] mb-2 text-center">
          Часто купують разом
        </h2>
        <p className="text-center text-[14px] text-[#666] mb-8">
          Підібрали засоби, що доповнюють цей у вашому догляді
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {recs.map(({ item, reason }) => {
            const img = item.image_url || item.image_path || '/products/product-1.png'
            return (
              <div key={item.id} className="bg-white rounded-[18px] border border-[#E5E5E5] p-4 flex gap-4 items-center">
                <Link
                  href={`/product/${item.id}`}
                  className="relative w-[84px] h-[84px] rounded-[12px] overflow-hidden bg-[#F8F7FB] flex-shrink-0"
                >
                  <Image src={img} alt={item.name} fill className="object-contain p-1.5" sizes="84px" />
                </Link>
                <div className="flex-grow min-w-0">
                  <span className="inline-block text-[10px] px-2 py-[2px] rounded-full bg-[#F5F3FF] text-[#4348AE] mb-1">
                    {reason}
                  </span>
                  <Link
                    href={`/product/${item.id}`}
                    className="block text-[14px] text-black hover:text-[#4348AE] leading-snug line-clamp-2"
                  >
                    {item.name}
                  </Link>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="font-semibold text-[15px] text-black">₴{item.sale_price ?? 0}</span>
                    <button
                      onClick={() => handleAdd(item.id)}
                      disabled={addingId === item.id}
                      className="ml-auto h-9 px-3 rounded-lg bg-[#4348AE] text-white text-[13px] font-semibold hover:bg-[#373B8A] transition-colors disabled:opacity-60"
                    >
                      {addingId === item.id ? 'Додаю…' : addedId === item.id ? 'Додано ✓' : 'У кошик'}
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

// ============ SIMILAR PRODUCTS SECTION ============
function SimilarProductsSection({ products, currentProductId }: { products: SimilarProduct[]; currentProductId: string }) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [itemsPerView, setItemsPerView] = useState(3)
  const [addingId, setAddingId] = useState<string | null>(null)
  // Окремо від addingId: галочку показуємо лише після успішної відповіді.
  const [addedId, setAddedId] = useState<string | null>(null)
  const { addToCart } = useCart()
  
  // Filter out current product
  // Лише ті, що можна купити — інакше кнопка «у кошик» давала помилку (10.12.2026)
  const similarProducts = products.filter(p => p.id !== currentProductId && isPurchasable(p)).slice(0, 6)
  
  const handleAddToCart = async (productId: string) => {
    setAddingId(productId)
    const ok = await addToCart(productId)
    setAddingId(null)
    if (ok) {
      setAddedId(productId)
      setTimeout(() => setAddedId((v) => (v === productId ? null : v)), 1500)
    }
  }

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth
      if (width < 768) {
        setItemsPerView(1)
      } else if (width < 1024) {
        setItemsPerView(2)
      } else {
        setItemsPerView(3)
      }
    }

    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const maxIndex = Math.max(0, similarProducts.length - itemsPerView)

  const handleNext = () => {
    setCurrentIndex((prev) => (prev < maxIndex ? prev + 1 : maxIndex))
  }

  const visibleProducts = similarProducts.slice(currentIndex, currentIndex + itemsPerView)

  if (similarProducts.length === 0) return null

  return (
    <section className="bg-[#E2F9FF] py-16 sm:py-20">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
        <div className="flex items-start justify-between gap-6 mb-10">
          <h2 className="font-bebas uppercase text-black text-[48px] leading-[52px] sm:text-[64px] sm:leading-[68px] lg:text-[80px] lg:leading-[80px]">
            Схожі товари
          </h2>
          <Link
            href="/catalog"
            className="inline-flex items-center justify-center bg-primary hover:bg-primary-light text-black font-semibold text-[15px] tracking-[0.1em] px-10 py-4 rounded-[12px] transition-colors duration-300 uppercase shadow-[0_8px_20px_rgba(0,0,0,0.08)]"
          >
            Усі товари
          </Link>
        </div>

        <div className="relative">
          <div className="overflow-hidden">
            <div className="flex gap-5 sm:gap-6">
              {visibleProducts.map((product) => (
                <Link
                  key={product.id}
                  href={`/product/${product.id}`}
                  className="flex-shrink-0 w-full sm:w-[320px] lg:w-[360px] xl:w-[393px] group"
                >
                  <div className="relative w-full h-[340px] sm:h-[360px] lg:h-[380px] xl:h-[400px] rounded-[20px] overflow-hidden bg-[#F8F7FB] border border-[#E5E5E5] shadow-[0_4px_16px_rgba(0,0,0,0.06)] group-hover:shadow-[0_8px_24px_rgba(0,0,0,0.12)] transition-shadow">
                    <Image
                      src={product.image_url || product.image_path || '/products/product-1.png'}
                      alt={product.name}
                      fill
                      className="object-contain p-4"
                      sizes="(min-width: 1280px) 393px, (min-width: 1024px) 360px, (min-width: 640px) 320px, 100vw"
                      loading="lazy"
                      placeholder="blur"
                      blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzYwIiBoZWlnaHQ9IjM2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjRjhGN0ZCIi8+PC9zdmc+"
                    />

                    {product.discount_amount ? (
                      <div className="absolute top-3 left-3 z-[4] flex flex-col items-start gap-1.5">
                        <span className="h-[34px] px-3.5 rounded-[8px] bg-[#E84A8A] text-white text-[17px] font-bold tracking-[0.02em] flex items-center shadow-[0_6px_16px_rgba(232,74,138,0.5)]">
                          −{product.discount_amount}%{promoLabel(product.id, product.discount_amount) ? <span className="ml-1.5 whitespace-nowrap">{promoLabel(product.id, product.discount_amount)}</span> : null}
                        </span>
                      </div>
                    ) : null}

                    <WishlistButton productId={product.id} variant="icon" className="absolute top-3 right-3 z-[5]" />

                    <button
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        handleAddToCart(product.id)
                      }}
                      disabled={addingId === product.id}
                      className={`absolute bottom-3 right-3 rounded-lg p-2.5 transition-all shadow-md ${
                        addingId === product.id || addedId === product.id
                          ? 'bg-[#4348AE] text-white'
                          : 'bg-[#E2F9FF] hover:bg-[#F5F5F5] text-black'
                      }`}
                      aria-label="Додати в кошик"
                    >
                      {addingId === product.id ? (
                        <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 3a9 9 0 1 0 9 9" /></svg>
                      ) : addedId === product.id ? (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="9" cy="21" r="1" />
                          <circle cx="20" cy="21" r="1" />
                          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                        </svg>
                      )}
                    </button>
                  </div>

                  <div className="mt-4">
                    <h3
                      className="text-black text-[18px] leading-[24px] font-normal mb-2"
                      style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        minHeight: '48px',
                      }}
                    >
                      {product.name}
                    </h3>

                    <div className="flex items-center gap-2">
                      <span className="text-black text-[18px] leading-[24px] font-semibold">
                        ₴{product.sale_price ?? 0}
                      </span>
                      {product.original_price && product.original_price > (product.sale_price ?? 0) && (
                        <span className="text-[#999999] line-through text-[14px] leading-[20px] font-normal">
                          ₴{product.original_price}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {similarProducts.length > itemsPerView && currentIndex < maxIndex && (
            <button
              onClick={handleNext}
              className="absolute right-4 sm:right-6 lg:right-8 top-[170px] sm:top-[180px] lg:top-[190px] xl:top-[200px] p-0 w-[50px] h-[50px] transition-all duration-300 z-10 hover:opacity-80"
              aria-label="Наступний продукт"
            >
              <Image src="/arrow-next.png" alt="Наступний продукт" width={50} height={50} />
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

// ============ MAIN PRODUCT PAGE ============
export default function ProductPage() {
  const params = useParams()
  const router = useRouter()
  const routeId = params.id as string
  const { addToCart, items: cartItems } = useCart()
  
  const initialProduct = useInitialProduct<Product & { relatedCards?: SimilarProduct[] }>()
  const [product, setProduct] = useState<Product | null>(initialProduct)

  // The URL segment arrives percent-encoded — a Cyrillic slug reaches the client
  // as %D0%BF%D0%B0…, and sending that back to the API matches no product: it made
  // add-to-cart fail with 409 and left the reviews list silently empty. So the id
  // the server returned is what every later call uses; the route segment is only
  // ever a lookup key, and is merely decoded as a fallback while the fetch runs.
  const productId = product?.id ?? decodeRouteId(routeId)
  useStoreStep(product && product.id === decodeRouteId(routeId) ? {
    kind: 'view_item', value: Number(product.sale_price), name: product.name,
    items: [{ item_id: product.id, price: Number(product.sale_price) }],
  } : null)
  const [similarProducts, setSimilarProducts] = useState<SimilarProduct[]>(initialProduct?.relatedCards ?? [])
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewFormOpen, setReviewFormOpen] = useState(false)
  const [reviewRating, setReviewRating] = useState<{ average: number; count: number }>({ average: 0, count: 0 })
  const [loading, setLoading] = useState(!initialProduct)
  const [error, setError] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)

  const [question, setQuestion] = useState(false)
  const inCart = cartItems.find(item => item.product_id === productId)?.quantity ?? 0
  const remaining = Math.max(0, maxOrderable(product ?? {}) - inCart)
  useEffect(() => {
    setQuantity(q => Math.min(q, Math.max(1, remaining)))
  }, [remaining])
  const [selectedVolume, setSelectedVolume] = useState<string>(
    () => (initialProduct?.volume_options ? String(initialProduct.volume_options).split(',')[0].trim() : ''),
  )
  const [addingToCart, setAddingToCart] = useState(false)
  // «Додано в кошик» — тільки після 200 від сервера.
  const [addedToCart, setAddedToCart] = useState(false)
  // Окремий стан для «Купити зараз»: перехід на checkout має
  // відбутися лише після підтвердженого додавання, а до того кнопка
  // показує, що запит у дорозі.
  const [buyingNow, setBuyingNow] = useState(false)
  const [notifyOpen, setNotifyOpen] = useState(false)
  const [notifyContact, setNotifyContact] = useState('')
  const [notifyStatus, setNotifyStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')

  const fetchReviews = async (id: string) => {
    try {
      const reviewsResponse = await fetch(`/api/reviews?product_id=${id}`)
      if (reviewsResponse.ok) {
        const reviewsData = await reviewsResponse.json()
        setReviews(reviewsData.reviews || [])
        setReviewRating({
          average: reviewsData.rating || 0,
          count: reviewsData.reviewCount || 0,
        })
      }
    } catch (err) {
      console.error('Failed to fetch reviews:', err)
    }
  }

  useEffect(() => {
    async function fetchProduct() {
      try {
        const response = await fetch(`/api/product/${routeId}`)
        if (!response.ok) {
          throw new Error('Product not found')
        }
        const data = await response.json()
        setProduct(data)

        if (data.volume_options) {
          const volumes = data.volume_options.split(',').map((v: string) => v.trim())
          if (volumes.length > 0) {
            setSelectedVolume(volumes[0])
          }
        }

        // Головне вже є — знімаємо завантаження просто зараз. Раніше покупець
        // дивився на спінер, поки по черзі доїдуть іще схожі товари й відгуки,
        // хоча ні те, ні інше не потрібне для показу самої картки.
        setLoading(false)

        // Схожі товари та відгуки — паралельно й у фоні: вони не залежать
        // одне від одного й нижче на сторінці.
        void Promise.all([
          // Схожі = той самий вид засобу (до крему — креми), без самого товару.
          // Якщо в підкатегорії замало — доповнюємо товарами з категорії (15.12.2026).
          (async () => {
            const load = async (qs: string): Promise<SimilarProduct[]> => {
              const r = await fetch(`/api/products?${qs}&exclude=${encodeURIComponent(data.id)}&limit=8`)
              if (!r.ok) return []
              const j = await r.json()
              const candidates: SimilarProduct[] = Array.isArray(j) ? j : j.products || []
              return candidates.filter(canRecommend)
            }
            let list: SimilarProduct[] = data.subcategory
              ? await load(`subcategory=${encodeURIComponent(data.subcategory)}`)
              : []
            if (list.length < 4 && data.category) {
              const more = await load(`category=${encodeURIComponent(data.category)}`)
              const seen = new Set(list.map((p) => p.id))
              list = [...list, ...more.filter((p) => !seen.has(p.id))].slice(0, 8)
            }
            // Те, що можна купити зараз, — першим.
            list.sort((a, b) => Number(!!a.coming_soon) - Number(!!b.coming_soon))
            const first = initialProduct?.id === data.id ? initialProduct?.relatedCards ?? [] : []
            const used = new Set(first.map(p => p.id))
            setSimilarProducts([...first, ...list.filter(p => !used.has(p.id))])
          })().catch(() => {}),
          fetchReviews(data.id).catch(() => {}),
        ])
      } catch (err) {
        setError('Товар не знайдено')
        setLoading(false)
      }
    }

    if (routeId) {
      fetchProduct()
    }
  }, [routeId, initialProduct])

  if (loading) {
    return (
      <main className="min-h-screen bg-[#E2F9FF]">
        <div className="flex items-center justify-center py-32">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-gray-200 border-t-[#BCC2F4]"></div>
        </div>
        <Footer />
      </main>
    )
  }

  if (error || !product) {
    return (
      <main className="min-h-screen bg-[#E2F9FF]">
        <div className="flex flex-col items-center justify-center py-32">
          <h1 className="text-2xl font-semibold text-black mb-4">Товар не знайдено</h1>
          <Link href="/catalog" className="text-[#7C83C9] hover:underline">
            Повернутися до каталогу
          </Link>
        </div>
        <Footer />
      </main>
    )
  }

  const images = [
    product.image_url || product.image_path,
    product.image_url_2,
    product.image_url_3,
    product.image_url_4,
    product.image_url_5,
    product.image_url_6,
    product.image_url_7,
    product.image_url_8,
    product.image_url_9,
    product.image_url_10,
    product.image_url_11,
    product.image_url_12,
  ].filter(Boolean) as string[]

  const volumeOptions = product.volume_options 
    ? product.volume_options.split(',').map((v) => v.trim()).filter(Boolean)
    : []

  // Немає залишку (або товар помічено «Скоро в наявності») → купити не можна.
  // Правило те саме, що в каталозі — src/lib/stock.ts.
  const savings = giftSetSavings(product)
  const portionBenefit = portionSets.get(product.id)
  const fixedGift = fixedGiftIds.has(product.id)
  const soldOut = isUnavailable(product)
  const orderLimit = Math.max(1, remaining)

  const handleNotify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!notifyContact.trim() || !product) return
    setNotifyStatus('sending')
    try {
      const res = await fetch('/api/restock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id, productName: product.name, contact: notifyContact.trim() }),
      })
      setNotifyStatus(res.ok ? 'done' : 'error')
    } catch {
      setNotifyStatus('error')
    }
  }

  const brandSlug = brands.find(b => b.name === product.brand)?.slug
  const line = brandSlug && !GIFT_SET_IDS.has(product.id) ? productLine(brandSlug, product.name) : undefined
  const parts = product.name.split(', ')
  if (parts[0].toLowerCase() === product.brand?.toLowerCase()) parts.shift()
  const [shortName,...rest] = parts
  const purpose = rest.join(', ')
  const rating = reviewRating.average
  const reviewCount = reviewRating.count

  return (
    <main className="min-h-screen bg-[#E2F9FF]">
      {/* Product Hero Section */}
      <section className="py-4 sm:py-12">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <Breadcrumbs category={product.category} subcategory={product.subcategory} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-8 lg:gap-16">
            {/* Left: Image Gallery */}
            <div>
              <ImageGallery images={images} productName={product.name} />
            </div>

            {/* Right: Product Info */}
            <div className="flex flex-col">
              {product.brand && (
                <p className="mb-1 flex flex-wrap items-center gap-x-3 text-sm tracking-widest uppercase">
                  {product.brand === 'Medicube'
                    ? (
                      <Link className="inline-flex py-1 mb-1" href="/brands/medicube">
                        <Image src={medicubeLogo} width={112} height={40} alt="Medicube" className="w-[98px] sm:w-[112px] h-auto" />
                      </Link>
                    )
                    : fixedGift && product.brand === 'eonni'
                      ? <Image src="/logo.svg" width={88} height={36} alt="eonni" className="mb-2 h-auto w-[80px]" />
                      : <Link className="hover:underline" href={brandHref(product.brand)}>{product.brand}</Link>}
                  {brandSlug && line && <Link href={lineHref(brandSlug,line.id)} prefetch={false} className="py-1 normal-case tracking-normal text-[#393D95] hover:underline">{line.name} →</Link>}
                </p>
              )}
              <h1 className="font-gilroy text-[21px] sm:text-[32px] lg:text-[36px] leading-[1.25] font-semibold text-black mb-2 sm:mb-4">
                <span className="sm:hidden">{shortName || product.name}</span>
                <span className="hidden sm:inline">{product.name}</span>
              </h1>
              {purpose && <p className="sm:hidden text-sm mb-3 line-clamp-2" title={product.name}>{purpose}</p>}

              {/* Кнопка відгуку видима завжди — і коли відгуків ще немає (29.12.2026). */}
              <div className="mb-3 sm:mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
                {reviewCount > 0 && <StarRating rating={rating} reviewCount={reviewCount} />}
                <button
                  type="button"
                  onClick={() => setReviewFormOpen(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[#4348AE] px-4 text-[14px] font-semibold text-[#4348AE] transition-colors hover:bg-[#4348AE] hover:text-white"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                  Написати відгук
                </button>
              </div>

              {/* Regular price only — the registered-customer discount is applied
                  and shown in the cart, not while browsing. */}
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-4 sm:mb-6">
                  <span className={`text-[32px] font-semibold ${savings > 0 || (product.original_price && product.original_price > (product.sale_price ?? 0)) ? 'text-[#E84A8A]' : 'text-black'}`}>
                  {(product.sale_price ?? 0).toLocaleString('uk-UA')} ₴
                </span>
                  {fixedGift && savings > 0 && product.separate_total != null && (
                    <span className="text-sm text-[#645f77]">
                      {portionBenefit ? 'Складники' : 'Окремо'} <s className="text-[18px] sm:text-[20px] whitespace-nowrap line-through">{giftMoney(product.separate_total)}</s>
                    </span>
                  )}
                {!fixedGift && product.original_price && product.original_price > (product.sale_price ?? 0) && (
                  <>
                    <span className="text-[20px] text-[#999999] line-through">
                      {product.original_price.toLocaleString('uk-UA')} ₴
                    </span>
                    <span className="text-[14px] font-bold text-white bg-[#E84A8A] rounded-[6px] px-2 py-0.5">
                      −{product.discount_amount}%{promoLabel(product.id, product.discount_amount) ? <span className="ml-1.5 whitespace-nowrap">{promoLabel(product.id, product.discount_amount)}</span> : null}
                    </span>
                  </>
                )}
              </div>

              {savings > 0 && (
                <div className="mb-4 text-sm text-[#494365]">
                  <span className="inline-block rounded-lg bg-[#fff0f7] px-2 py-1 font-semibold text-[#942158]">Економія {giftMoney(savings)}</span>
                  {portionBenefit && (
                    <p className="mt-1.5">У вартості складників враховано {portionBenefit}. Ціну однієї штуки розраховано з повної пачки. Окремо такі порції не продаються.</p>
                  )}
                </div>
              )}
              {!product.discount_eligible && (
                <div className="mb-4">
                  <PriceException product={product} />
                </div>
              )}
              {volumeOptions.length > 0 && (
                <div className="mb-6">
                  <VolumeSelector
                    options={volumeOptions}
                    selected={selectedVolume}
                    onSelect={setSelectedVolume}
                  />
                </div>
              )}

              {soldOut ? (
                <div className="flex flex-col gap-3 mt-auto">
                  <div className="w-full max-w-[605px] rounded-[14px] border border-[#E5E5E5] bg-[#F8F7FB] px-5 py-4">
                    <p className="font-bebas uppercase text-[24px] leading-[26px] text-black">Скоро в наявності</p>
                    <p className="mt-1.5 font-gilroy text-[14px] leading-[20px] text-[#666666]">
                      Товару зараз немає на складі, тому оформити замовлення не можна. Лишіть контакт — повідомимо, щойно він знову зʼявиться.
                    </p>
                  </div>

                  {notifyStatus === 'done' ? (
                    <div className="w-full max-w-[605px] min-h-[50px] flex items-center justify-center px-4 py-3 bg-[#F5F3FF] border border-[#DCD4F5] text-[#4348AE] font-semibold text-[15px] text-center">
                      Дякуємо! Повідомимо, щойно товар зʼявиться 💜
                    </div>
                  ) : notifyOpen ? (
                    <form onSubmit={handleNotify} className="w-full max-w-[605px] flex flex-col sm:flex-row gap-2">
                      <input
                        id="notify-contact" value={notifyContact}
                        onChange={(e) => setNotifyContact(e.target.value)}
                        placeholder="Email або телефон"
                        className="flex-1 h-[50px] px-4 border border-[#CCCCCC] bg-white text-[15px] outline-none focus:border-[#4348AE]"
                      />
                      <button
                        type="submit"
                        disabled={notifyStatus === 'sending'}
                        className="h-[50px] px-6 bg-[#4348AE] text-white font-semibold text-[15px] uppercase tracking-wide hover:bg-[#373B8A] transition-colors disabled:opacity-60"
                      >
                        {notifyStatus === 'sending' ? '…' : 'Повідомити мене'}
                      </button>
                    </form>
                  ) : (
                    <StickyPurchase notify total={0} count={0} busy={false} added={false} disabled={false}
                      onAdd={async () => {
                        setNotifyOpen(true)
                        requestAnimationFrame(() => {
                          const field = document.getElementById('notify-contact')
                          field?.scrollIntoView({block:'center'})
                          field?.focus({preventScroll:true})
                        })
                      }} />
                  )}

                  {notifyStatus === 'error' && (
                    <p className="text-[13px] text-red-500">Перевірте email або номер телефону</p>
                  )}

                  <GlobeLink />
                  <WishlistButton productId={productId} variant="full" className="w-full max-w-[605px]" />
                </div>
              ) : (
              <>
              {inCart > 0 && <Link href="/cart" className="mb-3 text-sm font-semibold text-[#4348AE] underline underline-offset-4">
                Уже в кошику · {inCart} шт. Переглянути →
              </Link>}
              {remaining > 1 && <div className="mb-4 sm:mb-6">
                <label className="block text-[14px] text-[#666666] mb-2">{inCart ? 'Додати ще' : 'Кількість'}</label>
                <QuantitySelector quantity={quantity} onQuantityChange={setQuantity} max={orderLimit} />
              </div>}

              <div className="flex flex-col gap-3 mt-auto">
                <StickyPurchase total={Number(product.sale_price) * (remaining ? quantity : inCart)} count={remaining ? quantity : inCart}
                  inBasket={!remaining}
                  disabled={addingToCart || buyingNow} added={addedToCart} busy={addingToCart}
                  onAdd={async () => {
                    if (!remaining) { router.push('/cart'); return }
                    setAddingToCart(true)
                    try {
                      if (await addToCart(productId, quantity)) {
                        setAddedToCart(true)
                        setTimeout(() => setAddedToCart(false), 2000)
                      }
                    } finally { setAddingToCart(false) }
                  }} />
                <button
                  onClick={async () => {
                    // Товар уже в кошику — просто ведемо на оформлення (раніше додавали
                    // зверху і, якщо в кошику вже весь залишок, кнопка нічого не робила).
                    if (cartItems.some((i) => i.product_id === productId)) {
                      router.push('/checkout')
                      return
                    }
                    setBuyingNow(true)
                    const ok = await addToCart(productId, quantity)
                    setBuyingNow(false)
                    // Без підтвердження на checkout не йдемо — інакше на повільному
                    // звʼязку покупець побачив би там порожній кошик.
                    if (ok) router.push('/checkout')
                  }}
                  disabled={addingToCart || buyingNow}
                  className="w-full max-w-[605px] h-[50px] bg-[#E2F9FF] border border-black text-black font-semibold text-[16px] uppercase tracking-wide hover:bg-gray-50 transition-colors flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {buyingNow ? 'Додаю…' : inCart ? 'Оформити замовлення' : 'Купити зараз'}
                </button>
                <button type="button" aria-haspopup="dialog" onClick={() => setQuestion(true)}
                  className="min-h-11 flex items-center justify-center gap-2 text-[15px] font-semibold text-[#4348AE] hover:underline underline-offset-4">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="w-5 h-5">
                    <path strokeLinejoin="round" d="M21 12a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1-5a9 9 0 1 1 17-4Z" />
                    <path strokeLinecap="round" d="M8 10h8m-8 4h5" />
                  </svg>
                  Запитати про товар
                </button>
                {question && <MessageDialog product={product.name} close={() => setQuestion(false)} />}
                <GlobeLink />
                <WishlistButton productId={productId} variant="full" className="w-full max-w-[605px]" />
              </div>
              </>
              )}

              {/* Теги — після кнопок покупки й компактно (13.12.2026): на телефоні
                  великі теги відсували «Додати в кошик» за межі екрана. */}
              {purpose && <details className="mt-4 text-sm sm:hidden"><summary>Повна назва</summary><p className="py-2">{product.name}</p></details>}
              <ProductTags tags={product.tags} />
            </div>
          </div>
        </div>
      </section>

      {/* Product Tabs Section */}
      <section className="py-8">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-8 lg:px-[72px] xl:px-[100px]">
          <ProductTabs product={product} />
        </div>
      </section>

      {/* Frequently bought together (2 complementary picks) */}
      <FrequentlyBoughtTogether current={product} />

      {/* FAQ Section */}
      {!fixedGift && <FAQSection product={product} />}

      {/* Reviews Section */}
      <ProductReviewsSection 
        productId={productId}
        productName={product.name}
        reviews={reviews}
        isModalOpen={reviewFormOpen}
        setIsModalOpen={setReviewFormOpen}
        onReviewSubmitted={() => fetchReviews(productId)}
      />

      {/* Similar Products Section */}
      <SimilarProductsSection products={similarProducts} currentProductId={productId} />

      {/* Subscribe Section */}
      <SubscribeSection />

      {/* Delivery Section */}
      <DeliverySection />

      <Footer />
      <div aria-hidden style={{height:'var(--buy-height,0px)'}} />
    </main>
  )
}
