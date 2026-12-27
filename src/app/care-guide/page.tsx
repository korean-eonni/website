import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import Footer from '@/components/layout/Footer'
import { brands } from '@/data/brands'
import { productLine, lineHref } from '@/data/brandLines'
import { listProducts } from '@/lib/productStore'
import { unavailableLabel } from '@/lib/stock'
import Buy from '../vita-c-gift/Buy'
import { sections } from './sections'

export const dynamic = 'force-dynamic'
const title = 'Як вибрати корейський догляд'
const description = 'Порівняй педи, сироватки, тонери, креми, SPF, маски та засоби для волосся за дією, текстурою і ціною. Обирай за порадами виробників.'
const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://eonni.com.ua').trim().replace(/\/$/, '')
export const metadata: Metadata = {
  title, description, alternates: {canonical:'/care-guide'},
  openGraph: {title, description, url:'/care-guide', type:'article', locale:'uk_UA'},
}

const money = new Intl.NumberFormat('uk-UA', {maximumFractionDigits:2})
const productHref = (id:string) => '/product/' + encodeURIComponent(id)

async function liveGuide() {
  const products = await listProducts('is_active = 1', [
    'id','brand','name','sale_price','original_price','is_active','stock_quantity','coming_soon','image_url','image_path',
  ])
  const byId = new Map(products.map(p => [p.id, p]))
  return sections.flatMap(section => {
    const cards = section.choices.flatMap(choice => {
      const p = byId.get(choice.id)
      if (!p) return []
      const slug = brands.find(b => b.name === p.brand)?.slug
      const line = slug && productLine(slug, p.name)
      const price = Number(p.sale_price)
      const original = Number(p.original_price)
      return [{
        ...choice, brand:p.brand, photo:p.image_url || p.image_path,
        price:Number.isFinite(price) && price > 0 ? price : null,
        before:Number.isFinite(original) && original > price && price > 0 ? original : null,
        unavailable:unavailableLabel(p),
        series:slug && line ? lineHref(slug,line.id) : null,
      }]
    })
    return cards.length ? [{...section, cards}] : []
  })
}

type Card = Awaited<ReturnType<typeof liveGuide>>[number]['cards'][number]

function ChoiceCard({ item, priority }: {item:Card; priority:boolean}) {
  const href = productHref(item.id)
  return <article className="flex min-w-0 flex-col rounded-[22px] bg-white p-4 shadow-[0_5px_26px_rgba(62,54,114,.05)] sm:p-5">
    <Link href={href} prefetch={false} className="group flex items-center gap-3 md:flex-col md:items-start">
      {item.photo && <div className="relative aspect-square w-[30%] max-w-[108px] shrink-0 self-center overflow-hidden md:w-full md:max-w-[192px]">
        <Image src={item.photo} alt="" fill sizes="(max-width:767px) 108px, 192px" priority={priority}
          className="object-contain transition-transform duration-300 motion-safe:group-hover:scale-105" />
      </div>}
      <div className="min-w-0">
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-[#52559a]">{item.brand}</p>
        <h3 className="mt-1 text-lg font-semibold leading-tight group-hover:text-[#4348AE] sm:text-xl">{item.name}</h3>
        {item.size && <p className="mt-1 text-sm text-[#59596b]">{item.size}</p>}
      </div>
    </Link>
    <div className="my-4 border-t border-[#ebebf4] pt-3">
      <p className="font-semibold text-[#393D95]">{item.goal}</p>
      <p className="mt-1 leading-snug text-[#3d3c53]">{item.copy}</p>
    </div>
    <div className="mt-auto flex flex-col">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
        {item.price && <strong className="text-xl tabular-nums">{money.format(item.price)} ₴</strong>}
        {item.before && <del className="text-sm text-[#666577]">{money.format(item.before)} ₴</del>}
        {item.unavailable && <span className="text-sm text-[#55546a]">{item.unavailable}</span>}
      </div>
      {item.price && !item.unavailable ? <Buy id={item.id} /> :
        <Link prefetch={false} className="rounded-xl bg-[#ededff] py-3 text-center text-sm font-semibold text-[#393D95]" href={href}>До картки товару →</Link>}
      {item.series && <Link prefetch={false} className="mt-2 py-2 text-center text-sm text-[#494969] hover:underline" href={item.series}>Уся лінійка →</Link>}
    </div>
  </article>
}

export default async function CareGuide() {
  const groups = await liveGuide()
  const cards = groups.flatMap(s => s.cards)
  const schema = {
    '@context':'https://schema.org', '@type':'CollectionPage', name:title,
    url:base + '/care-guide', description, inLanguage:'uk-UA',
    mainEntity:{'@type':'ItemList', numberOfItems:cards.length, itemListElement:cards.map((card,i) => ({
      '@type':'ListItem', position:i+1, name:card.brand + ' ' + card.name, url:base + productHref(card.id),
    }))},
  }
  return <main className="min-h-screen bg-[#E2F9FF] font-gilroy leading-relaxed text-[#24243a]">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}} />
    <div className="mx-auto max-w-[1220px] px-4 py-6 sm:px-8 sm:py-10">
      <nav aria-label="Навігація" className="mb-4 flex gap-3 text-sm text-[#393D95]">
        <Link href="/">Головна</Link> / <Link href="/brands">Бренди</Link>
      </nav>
      <header id="topics" className="scroll-mt-28 rounded-[26px] bg-gradient-to-br from-white via-[#f5f5ff] to-[#ffe8f1] p-5 sm:p-9">
        <h1 className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-3 max-w-2xl sm:text-lg">Обери, що шукаєш, і порівняй засоби за складом, текстурою та способом нанесення.</p>
        <nav aria-label="Порівняння" className="mt-5 flex flex-wrap gap-2">
          {groups.map(s => <a key={s.id} href={'#'+s.id}
            className="inline-flex min-h-10 items-center rounded-full border border-[#d7d6f2] bg-white px-3 text-sm font-semibold text-[#393D95] transition-colors hover:bg-[#4348AE] hover:text-white sm:px-4 sm:text-base">
            {s.label}
          </a>)}
        </nav>
      </header>
      {groups.map((s,index) => <section key={s.id} id={s.id} className="mt-8 scroll-mt-32 sm:mt-12">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-sm font-semibold uppercase tracking-[0.1em] text-[#4348AE]">{s.label}</p>
          <a className="py-2 text-sm font-semibold text-[#393D95] hover:underline" href="#topics">Усі теми ↑</a>
        </div>
        <h2 className="mt-1 text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{s.title}</h2>
        <p className="mt-2 max-w-3xl leading-snug sm:text-lg">{s.lead}</p>
        <div className={'mt-5 grid gap-4 sm:gap-5 ' + (s.cards.length===3 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
          {s.cards.map((item,i) => <ChoiceCard key={item.id} item={item} priority={index===0 && i===0} />)}
        </div>
      </section>)}
      <aside className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#fff2f6] p-6 sm:p-8">
        <div><h2 className="text-xl font-semibold">Хочеш підібрати весь догляд за обличчям?</h2>
          <p className="mt-1">Пройди короткий тест і отримай добірку для своєї шкіри.</p></div>
        <Link className="rounded-xl bg-[#4348AE] px-5 py-3 font-semibold text-white" href="/skin-test">Пройти Skin Test →</Link>
      </aside>
      {cards.length > 0 && <details id="sources" className="group mt-6 rounded-2xl bg-white/75 text-sm text-[#494969]">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-semibold [&::-webkit-details-marker]:hidden">
          Джерела інформації
          <span aria-hidden="true" className="text-xl leading-none text-[#4348AE] group-open:rotate-45">+</span>
        </summary>
        <div className="grid gap-5 border-t border-[#e1e1f1] p-5 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map(group => <div key={group.id}>
            <h2 className="mb-1 font-semibold text-[#24243a]">{group.label}</h2>
            <ul>
              {group.cards.map(item => <li key={item.id}>
                <a href={item.source} target="_blank" rel="noopener noreferrer"
                  className="inline-block py-2 text-[#393D95] underline-offset-4 hover:underline">
                  {item.brand} {item.name}{item.sourceNote && ' · ' + item.sourceNote} <span aria-hidden="true">↗</span>
                </a>
              </li>)}
            </ul>
          </div>)}
        </div>
      </details>}
    </div><Footer />
  </main>
}
