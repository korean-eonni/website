'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import Magnetic from '@/components/ui/Magnetic'
import BlackFridaySlide from '@/components/sections/BlackFridaySlide'
import { blackFridayPhase } from '@/lib/promo'
import GlobeInvitation from '@/components/snowGlobe/GlobeInvitation'
import { WINTER_DECOR } from '@/lib/winterDecor'
import mask from './VitaGift.module.css'
import { useCart } from '@/contexts/CartContext'
import BoosterSlide from './BoosterSlide'
import type { Booster } from '@/lib/boosterPoster'
import { VITA_NAME, VITA_THRESHOLD, VITA_MIN_REMAINING } from '@/lib/vitaGift'

/** How long each slide stays before switching to the next one. */
const AUTOPLAY_MS = 5000

function VitaGiftSlide({ active }: { active: boolean }) {
  return (
    <div className={mask.slide}>
      <div className={mask.art} />
      <div className={mask.copy}>
        <p>До замовлення від {VITA_THRESHOLD.toLocaleString('uk-UA')} грн</p>
        <p className={mask.product}>{VITA_NAME}</p>
        <h2 className="font-bebas uppercase">У подарунок</h2>
        <span className={mask.signature}>від <span className={mask.brand} role="img" aria-label="eonni" /></span>
        <Link href="/catalog" tabIndex={active ? 0 : -1} className={mask.catalog}>
          Каталог
        </Link>
      </div>
    </div>
  )
}

function SkinProfileSlide() {
  return (
    <>
      {/* Background Image */}
      <div className="absolute inset-0">
        <Image
          src="/hero-image.png"
          alt="SKIN PROFILE"
          fill
          className="object-cover"
          // Єдине зображення, видиме одразу — тільки воно має priority.
          priority
          sizes="100vw"
          // 95 давало 237 КБ WebP на широкому екрані, 82 — 95 КБ; різниці
          // на фотографії не видно, а на мобільному 4G це помітні секунди.
          quality={82}
        />
        <div className="absolute inset-0 bg-black/5" />
      </div>

      {/* Content */}
      <div className="relative h-full max-w-[1440px] mx-auto px-6 sm:px-20 lg:px-24 flex items-center">
        <div className="max-w-[767px] text-white drop-shadow-md">
          <h1 className="text-[44px] leading-[48px] sm:text-[72px] sm:leading-[80px] lg:text-[100px] lg:leading-[100px] font-bebas uppercase tracking-[0]">
            SKIN PROFILE
          </h1>

          <p className="mt-4 sm:mt-6 max-w-[520px] text-[15px] leading-[21px] sm:text-[18px] sm:leading-[24px] lg:text-[20px] lg:leading-[26px] font-gilroy">
            Який в тебе тип шкіри? Пройди тест та отримай свій ідеальний догляд зі знижкою 10%.
          </p>

          <div className="mt-8 sm:mt-10 flex flex-wrap items-center gap-3 sm:gap-4">
            <Magnetic strength={12}>
              <Link
                href="/skin-test"
                className="inline-flex items-center justify-center bg-primary hover:bg-primary-light text-black uppercase transition-all duration-300 w-[160px] sm:w-[200px] h-[46px] sm:h-[50px] text-[16px] sm:text-[18px] font-semibold"
              >
                skin-test
              </Link>
            </Magnetic>
            <Magnetic strength={12}>
              <Link
                href="/catalog"
                className="inline-flex items-center justify-center bg-black hover:bg-[#333333] text-white font-semibold text-[14px] sm:text-[15px] tracking-[0.05em] sm:tracking-[0.1em] px-8 sm:px-12 py-3 sm:py-4 transition-all duration-300 uppercase"
              >
                Каталог
              </Link>
            </Magnetic>
          </div>
        </div>
      </div>
    </>
  )
}

function WinterGlowSlide() {
  return (
    <div className="absolute inset-0 bg-gradient-to-b from-[#CCDEF4] via-[#C4D2F1] to-[#B4BFEA] lg:bg-none lg:bg-[#CCDEF4]">
      {/* Фото: на телефоні — верхня частина постера (текст під обличчям, не на ньому);
          на комп'ютері — праворуч, ліворуч зливається зі снігом */}
      <div className="absolute inset-x-0 top-0 h-[70%] lg:h-full lg:left-auto lg:w-[80%] [mask-image:linear-gradient(to_bottom,black_86%,transparent)] lg:[mask-image:linear-gradient(to_right,transparent,black_22%)]">
        <Image
          src="/hero-winter-girl.jpg"
          alt="Сяйво крізь мороз"
          fill
          className="object-cover object-[50%_30%] lg:object-[50%_40%]"
          priority
          sizes="(min-width:1024px) 80vw, 100vw"
          quality={82}
        />
      </div>
      {/* легка тінь зліва на комп'ютері, щоб білий текст читався на снігу */}
      <div className="hidden lg:block absolute inset-y-0 left-0 w-[60%] bg-gradient-to-r from-[#5E6AA8]/30 to-transparent" />
      <div className="relative h-full max-w-[1440px] mx-auto px-6 sm:px-20 lg:px-24 flex items-end lg:items-center pb-[max(14svh,154px)] lg:pb-[clamp(0px,calc(290px-30svh),100px)]">
        <div className="max-w-[767px] lg:max-w-[clamp(460px,38vw,600px)] text-white drop-shadow-md">
          <h1 className="text-[58px] leading-[56px] sm:text-[72px] sm:leading-[76px] lg:text-[clamp(64px,12svh,100px)] lg:leading-none font-bebas uppercase">
            Сяйво крізь мороз
          </h1>
          <p className="mt-3 sm:mt-6 max-w-[520px] text-[15px] leading-[21px] sm:text-[18px] sm:leading-[24px] lg:text-[20px] lg:leading-[26px] font-gilroy">
            Усе, що потрібно шкірі взимку
          </p>
          <div className="mt-6 sm:mt-10 flex flex-wrap items-center gap-3 sm:gap-4">
            <Magnetic strength={12}>
              <Link
                href="/catalog?winter=1"
                className="inline-flex items-center justify-center bg-[#CBC3FA] hover:bg-[#D8D2FC] text-black uppercase transition-all duration-300 px-5 sm:px-8 h-[46px] sm:h-[50px] text-[16px] sm:text-[18px] font-semibold"
              >
                Зимова підбірка
              </Link>
            </Magnetic>
            <Magnetic strength={12}>
              <Link
                href="/catalog"
                className="inline-flex items-center justify-center bg-black hover:bg-[#333333] text-white font-semibold text-[14px] sm:text-[15px] tracking-[0.05em] sm:tracking-[0.1em] px-6 sm:px-12 h-[46px] sm:h-[50px] transition-all duration-300 uppercase"
              >
                Каталог
              </Link>
            </Magnetic>
          </div>
        </div>
      </div>
    </div>
  )
}

function GiftBoxesSlide() {
  return (
    <div className="absolute inset-0 bg-[#A797C6] lg:bg-[#C3B6D8]">
      {/* Телефон: вертикальна версія картинки на весь постер (низ — продовження підлоги, там текст) */}
      <div className="lg:hidden absolute inset-0">
        <Image
          src="/hero-gift-boxes-mobile.jpg"
          alt="Подарункові бокси eonni"
          loading="eager"
          fill
          className="object-cover object-top"
          sizes="100vw"
          quality={82}
        />
      </div>
      <div className="hidden lg:block absolute inset-y-0 right-0 w-[52%] [mask-image:linear-gradient(to_right,transparent,black_18%)]">
        <Image
          src="/hero-gift-boxes.jpg"
          alt=""
          fill
          className="object-cover object-[50%_45%]"
          sizes="52vw"
          quality={82}
        />
      </div>
      <div className="hidden lg:block absolute inset-y-0 left-0 w-[60%] bg-gradient-to-r from-[#5E6AA8]/30 to-transparent" />
      {/* Телефон: напис у верхньому правому куті, велика рожева кнопка одразу під рейками */}
      <div className="lg:hidden absolute top-2 right-5 text-right text-white [filter:drop-shadow(0_2px_0_#F28DB2)_drop-shadow(0_0_10px_rgba(242,120,170,0.85))]">
        <h2 className="text-[42px] leading-[40px] font-bebas uppercase [-webkit-text-stroke:1px_white]">
          Новорічні<br />бокси <span role="img" aria-label="eonni" className="inline-block align-baseline h-[0.78em] aspect-[139/45.5] bg-white ml-[0.12em] [mask-image:url(/logo.svg)] [mask-size:100%_auto] [mask-position:top] [mask-repeat:no-repeat] [-webkit-mask-image:url(/logo.svg)] [-webkit-mask-size:100%_auto] [-webkit-mask-position:top] [-webkit-mask-repeat:no-repeat]" />
        </h2>
        <p className="mt-2 text-[20px] leading-[25px] font-gilroy font-extrabold">
          Для мами, подруги,<br />коханої і для себе
        </p>
      </div>
      <div className="lg:hidden absolute inset-x-0 flex justify-center top-[min(calc(100%-210px),max(calc((100svh-92px)*0.6377),119.5vw))]">
        <Link
          href="/catalog?sets=1"
          className="relative inline-flex items-center justify-center bg-[#F5AFC4] hover:bg-[#F8C3D3] text-black uppercase transition-all duration-300 px-10 h-[58px] text-[18px] font-semibold whitespace-nowrap shadow-lg"
        >
          Подарункові набори
          <span className="absolute -top-9 -right-10 max-[375px]:-right-3 max-[375px]:-top-12 max-[375px]:scale-90 flex flex-col items-center justify-center w-[68px] h-[68px] rounded-full bg-white text-[#1E2A78] font-gilroy font-extrabold normal-case rotate-[12deg] shadow-[0_3px_0_#F28DB2,0_0_16px_rgba(242,120,170,0.85)] leading-none"><span className="text-[19px]">−10%</span><span className="text-[12px] mt-0.5">на бокси</span></span>
        </Link>
      </div>
      <div className="hidden lg:flex relative h-full max-w-[1440px] mx-auto px-24 items-center pb-[clamp(0px,calc(290px-30svh),100px)]">
        <div className="max-w-[640px] text-white drop-shadow-md">
          <h2 className="text-[38px] leading-[42px] whitespace-nowrap lg:whitespace-normal sm:text-[72px] sm:leading-[76px] lg:text-[clamp(64px,12svh,92px)] lg:leading-none font-bebas uppercase">
            Новорічні бокси <span role="img" aria-label="eonni" className="inline-block align-baseline h-[0.78em] aspect-[139/45.5] bg-white ml-[0.12em] [mask-image:url(/logo.svg)] [mask-size:100%_auto] [mask-position:top] [mask-repeat:no-repeat] [-webkit-mask-image:url(/logo.svg)] [-webkit-mask-size:100%_auto] [-webkit-mask-position:top] [-webkit-mask-repeat:no-repeat]" />
          </h2>
          <p className="mt-3 sm:mt-6 max-w-[520px] text-[15px] leading-[21px] sm:text-[18px] sm:leading-[24px] lg:text-[20px] lg:leading-[26px] font-gilroy">
            Для мами, подруги, коханої і для себе
          </p>
          <div className="mt-6 sm:mt-10 flex flex-nowrap items-center gap-2.5 sm:gap-4">
            <Magnetic strength={12}>
              <Link
                href="/catalog?sets=1"
                className="inline-flex items-center justify-center bg-[#CBC3FA] hover:bg-[#D8D2FC] text-black uppercase transition-all duration-300 px-4 sm:px-8 h-[46px] sm:h-[50px] text-[14px] sm:text-[18px] font-semibold whitespace-nowrap"
              >
                Подарункові набори
              </Link>
            </Magnetic>
          </div>
        </div>
      </div>
    </div>
  )
}

/** 10.12.2026: постер SKIN PROFILE тимчасово схований на її прохання — повернути: true */
const SHOW_SKIN_PROFILE_SLIDE = false

export default function Hero({ bf = false, initialVitaStock = 0, boosters }: { bf?: boolean; initialVitaStock?: number; boosters: Booster[] }) {
  const { vitaStock } = useCart()
  const vita = (vitaStock ?? initialVitaStock) > VITA_MIN_REMAINING
  return <Carousel key={vita ? 'offer' : 'regular'} bf={bf} vita={vita} boosters={boosters} />
}

function Carousel({ bf, vita, boosters }: { bf: boolean; vita: boolean; boosters: Booster[] }) {
  // The browser re-checks the seasonal promo after hydration.
  const [showBf, setShowBf] = useState(bf)
  const [currentSlide, setCurrentSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    const on = blackFridayPhase() !== 'after'
    setShowBf(on)
    if (on && new URLSearchParams(window.location.search).get('bf')) {
      setCurrentSlide(vita ? 1 : 0)
      setPaused(true)
    }
  }, [vita])

  const slides: ('vita' | 'bf' | 'boosters' | 'winter' | 'gifts' | 'skin')[] = [
    ...(vita ? (['vita'] as const) : []),
    ...(showBf ? (['bf'] as const) : []),
    ...(boosters.length ? (['boosters'] as const) : []),
    ...(WINTER_DECOR ? (['gifts', 'winter'] as const) : []),
    ...(SHOW_SKIN_PROFILE_SLIDE || !WINTER_DECOR ? (['skin'] as const) : []),
  ]
  const count = slides.length
  const onBoosters = slides[currentSlide] === 'boosters'
  const go = useCallback((i: number) => setCurrentSlide(((i % count) + count) % count), [count])

  useEffect(() => {
    if (count < 2 || paused || focused) return
    const t = setInterval(() => {
      if (!touch.current && document.visibilityState === 'visible') setCurrentSlide((s) => (s + 1) % count)
    }, onBoosters ? 10000 : AUTOPLAY_MS)
    return () => clearInterval(t)
  }, [count, paused, focused, currentSlide, onBoosters])

  return (
    <section
      className="relative h-full w-full overflow-hidden bg-[#F5F4F8] pt-[92px] [--peek:0px] [--gap:0px]"
      onPointerOver={(e) => {
        if (e.pointerType === 'mouse' && e.target instanceof Element) setPaused(!!e.target.closest('button,a'))
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setPaused(false)
      }}
      onFocus={e => setFocused(e.target.matches(':focus-visible'))}
      onBlur={() => setFocused(false)}
      onTouchStart={e => {
        const t = e.touches[0]
        touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
        swiped.current = false
      }}
      onTouchCancel={() => { touch.current = null }}
      onPointerDown={() => { swiped.current = false }}
      onClickCapture={e => {
        if (swiped.current && e.detail !== 0) {
          e.preventDefault()
          e.stopPropagation()
          swiped.current = false
        }
      }}
      onTouchEnd={(e) => {
        const start = touch.current
        touch.current = null
        const end = e.changedTouches[0]
        if (!start || !end) return
        const dx = end.clientX - start.x
        const dy = end.clientY - start.y
        swiped.current = Math.hypot(dx, dy) > 14
        if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy)) go(currentSlide + (dx < 0 ? 1 : -1))
      }}
    >
      {/* Стрічка постерів: активний по центру, по краях видно сусідні */}
      <div
        className="flex h-full gap-[var(--gap)] transition-transform motion-reduce:transition-none duration-700 ease-[cubic-bezier(.22,.61,.36,1)]"
        style={{ transform: `translateX(calc(var(--peek) + var(--gap) - ${currentSlide} * (100% - 2 * var(--peek) - var(--gap))))` }}
      >
        {slides.map((kind, idx) => (
          <div
            key={kind}
            className={`relative h-full flex-none w-[calc(100%-2*var(--peek)-2*var(--gap))] overflow-hidden transition-opacity motion-reduce:transition-none duration-700 ${currentSlide === idx ? '' : 'opacity-70 cursor-pointer'}`}
            style={{ backgroundImage: "url('/promo-gradient.png')", backgroundSize: 'cover', backgroundPosition: 'center' }}
            aria-hidden={currentSlide !== idx}
            onClick={currentSlide === idx ? undefined : () => go(idx)}
          >
            <div className={currentSlide === idx ? 'contents' : 'contents pointer-events-none'}>
              {kind === 'boosters' ? <BoosterSlide items={boosters} active={currentSlide === idx} /> :
                kind === 'vita' ? <VitaGiftSlide active={currentSlide === idx} /> : kind === 'bf' ? <BlackFridaySlide active={currentSlide === idx} /> : kind === 'winter' ? <WinterGlowSlide /> : kind === 'gifts' ? <GiftBoxesSlide /> : <SkinProfileSlide />}
            </div>
          </div>
        ))}
      </div>

      <GlobeInvitation
        giftPoster={slides[currentSlide] === 'gifts'}
        compact={slides[currentSlide] === 'vita' || onBoosters}
      />

      {count > 1 && (
        <>
          {[-1, 1].map((d) => (
            <button
              key={d}
              onClick={() => go(currentSlide + d)}
              aria-label={d < 0 ? 'Попередній постер' : 'Наступний постер'}
              className={`hidden sm:flex absolute top-1/2 mt-[40px] -translate-y-1/2 z-20 w-11 h-11 lg:w-12 lg:h-12 items-center justify-center rounded-full bg-white/90 hover:bg-white shadow-md text-[#2B2A4C] transition ${d < 0 ? 'left-4 lg:left-6' : 'right-4 lg:right-6'}`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d={d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
              </svg>
            </button>
          ))}
          <div className="absolute bottom-7 sm:bottom-9 left-1/2 -translate-x-1/2 flex gap-2.5 z-20">
            {slides.map((_, index) => (
              <button
                key={index}
                onClick={() => go(index)}
                className={`h-2 rounded-full transition-all duration-300 ${index === currentSlide ? 'w-6' : 'w-2 opacity-60 hover:opacity-80'} ${onBoosters ? 'bg-[#4348ae]' : 'bg-white'}`}
                aria-current={currentSlide === index ? "true" : undefined}
                aria-label={`Слайд ${index + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
