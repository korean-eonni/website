import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import type { Metadata } from 'next'
import Link from 'next/link'
import Footer from '@/components/layout/Footer'
import FloatingIcons from '@/components/FloatingIcons'
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping'

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://eonni.com.ua').trim().replace(/\/$/, '')

export const metadata: Metadata = {
  title: { absolute: 'Корейська косметика в Києві — магазин eonni' },
  description:
    'Купити корейську косметику в Києві з відправленням у день замовлення. Магазин eonni: оригінальна K-beauty від Medicube, Mediheal, Torriden, UNOVE, VT Cosmetics. Доставка по всій Україні Новою Поштою.',
  keywords: [
    'корейська косметика київ',
    'купити корейську косметику київ',
    'k-beauty київ',
    'корейські засоби київ',
    'магазин корейської косметики київ',
    'корейська косметика Оболонь',
    'корейська косметика з доставкою київ',
    'eonni київ',
  ],
  alternates: { canonical: '/kyiv' },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Корейська косметика в Києві — eonni',
    description: 'Оригінальна K-beauty з доставкою по Києву та Новою Поштою по всій Україні.',
    type: 'website',
    locale: 'uk_UA',
    url: `${SITE_URL}/kyiv`,
  },
}

const cityBreadcrumb = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Головна', item: SITE_URL },
    { '@type': 'ListItem', position: 2, name: 'Київ', item: `${SITE_URL}/kyiv` },
  ],
}

const cityFaq = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Як замовити корейську косметику в Києві?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          'Оберіть товари в каталозі eonni, додайте в кошик, оформіть замовлення та виберіть зручний спосіб доставки Новою Поштою по всій Україні.',
      },
    },
    {
      '@type': 'Question',
      name: 'Скільки коштує доставка корейської косметики в Києві?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          `Доставка Новою Поштою по Києву — від 70 ₴. Кур'єр до дверей — від 130 ₴. Безкоштовна доставка від суми замовлення ${FREE_SHIPPING_THRESHOLD} ₴.`,
      },
    },
    {
      '@type': 'Question',
      name: 'Які бренди корейської косметики є в наявності в Києві?',
      acceptedAnswer: {
        '@type': 'Answer',
        text:
          'Medicube, Mediheal, Torriden, UNOVE, LACTOFIT, VITAHALO, VT Cosmetics, BIOHEAL BOH, CJ WELLCARE, INNERLAB, ARDIEM — офіційно з Кореї, з повним складом у Києві.',
      },
    },
  ],
}

export default function KyivPage() {
  return (
    <main className="min-h-screen bg-[#E2F9FF] relative overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(cityBreadcrumb) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(cityFaq) }}
      />

      {/* Hero */}
      <section className="relative py-16 sm:py-20 lg:py-24 overflow-hidden">
        <FloatingIcons count={7} offset={5} />
        <div className="relative max-w-[1200px] mx-auto px-6 sm:px-8 lg:px-12">
          <p className="text-[14px] uppercase tracking-[0.2em] text-[#666666]">
            Київ · Оболонь
          </p>
          <h1 className="mt-4 font-bebas uppercase text-black text-[44px] leading-[48px] sm:text-[64px] sm:leading-[68px] lg:text-[80px] lg:leading-[84px]">
            Корейська косметика<br />в Києві
          </h1>
          <p className="mt-6 max-w-[720px] text-black font-gilroy text-[16px] leading-[24px] sm:text-[18px] sm:leading-[28px]">
            Магазин eonni — оригінальна K-beauty з доставкою по Києву та всій Україні.
            Догляд за обличчям, тілом і волоссям, корейські БАДи та косметичні девайси від офіційних
            представників. Замовлення, оформлені та оплачені до 16:00 у робочі дні, відправляємо того ж дня.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/catalog"
              className="inline-flex items-center justify-center bg-primary hover:bg-primary-light text-black uppercase font-semibold h-[50px] px-8 transition-all duration-300"
            >
              Каталог
            </Link>
            <Link
              href="/contacts"
              className="inline-flex items-center justify-center bg-black hover:bg-[#333333] text-white uppercase font-semibold tracking-[0.05em] h-[50px] px-8 transition-all duration-300"
            >
              Контакти
            </Link>
          </div>
        </div>
      </section>

      {/* Info blocks */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 lg:px-12 grid gap-6 md:grid-cols-3">
          <div className="bg-white rounded-[20px] p-6 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.06)]">
            <p className="text-[14px] uppercase tracking-[0.15em] text-[#4348AE] font-semibold">
              Адреса
            </p>
            <h2 className="mt-3 font-bebas text-[28px] leading-[30px] text-black">
              Київ, Оболонь
            </h2>
            <p className="mt-2 font-gilroy text-[15px] leading-[22px] text-[#4A5061]">
              вул. Левка Лук&apos;яненка, 21<br />
              Оболонський район
            </p>
          </div>
          <div className="bg-white rounded-[20px] p-6 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.06)]">
            <p className="text-[14px] uppercase tracking-[0.15em] text-[#4348AE] font-semibold">
              Графік
            </p>
            <h2 className="mt-3 font-bebas text-[28px] leading-[30px] text-black">
              Щодня
            </h2>
            <p className="mt-2 font-gilroy text-[15px] leading-[22px] text-[#4A5061]">
              Пн–Нд: 12:00 — 23:00
            </p>
          </div>
          <div className="bg-white rounded-[20px] p-6 sm:p-8 shadow-[0_4px_20px_rgba(0,0,0,0.06)]">
            <p className="text-[14px] uppercase tracking-[0.15em] text-[#4348AE] font-semibold">
              Доставка
            </p>
            <h2 className="mt-3 font-bebas text-[28px] leading-[30px] text-black">
              По Києву
            </h2>
            <p className="mt-2 font-gilroy text-[15px] leading-[22px] text-[#4A5061]">
              Нова Пошта від 70 ₴<br />
              Безкоштовно від {FREE_SHIPPING_THRESHOLD} ₴
            </p>
          </div>
        </div>
      </section>

      {/* Why eonni Kyiv */}
      <section className="py-12 sm:py-16">
        <div className="max-w-[1200px] mx-auto px-6 sm:px-8 lg:px-12">
          <h2 className="font-bebas uppercase text-black text-[32px] leading-[36px] sm:text-[48px] sm:leading-[52px] lg:text-[60px] lg:leading-[64px]">
            Чому кияни обирають eonni
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="font-bebas text-[22px] leading-[26px] text-black">
                Оригінальні бренди з Кореї
              </h3>
              <p className="mt-2 font-gilroy text-[15px] leading-[22px] text-[#4A5061]">
                Працюємо безпосередньо з офіційними представниками Medicube, Mediheal,
                Torriden, UNOVE, VT&nbsp;Cosmetics, LACTOFIT, VITAHALO, BIOHEAL&nbsp;BOH,
                CJ&nbsp;WELLCARE, INNERLAB, ARDIEM, BB&nbsp;LAB та Skinfood. Кожен товар має сертифікати
                автентичності.
              </p>
            </div>
            <div>
              <h3 className="font-bebas text-[22px] leading-[26px] text-black">
                Швидке отримання
              </h3>
              <p className="mt-2 font-gilroy text-[15px] leading-[22px] text-[#4A5061]">
                Склад у Києві — повна наявність товарів. Відправлення Новою Поштою в будь-який район та місто України
                у день замовлення.
              </p>
            </div>
            <div>
              <h3 className="font-bebas text-[22px] leading-[26px] text-black">
                Експертний підбір догляду
              </h3>
              <p className="mt-2 font-gilroy text-[15px] leading-[22px] text-[#4A5061]">
                Наша команда консультує по типах шкіри, проблемах та послідовності
                нанесення засобів. Безкоштовно — в Instagram-чаті або за телефоном.
              </p>
            </div>
            <div>
              <h3 className="font-bebas text-[22px] leading-[26px] text-black">
                Зручна оплата та повернення
              </h3>
              <p className="mt-2 font-gilroy text-[15px] leading-[22px] text-[#4A5061]">
                Оплата карткою онлайн або при отриманні.{' '}
                <Link href="/returns-exchange" className="underline underline-offset-4">Умови обміну та повернення</Link> залежать від товару й причини звернення.
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  )
}
