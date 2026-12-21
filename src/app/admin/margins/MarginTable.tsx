'use client'

import { useState } from 'react'
import { allowance, DEFAULT_PACKAGING, moneyInput, type MarginRow } from '@/lib/adMargin'

const money = (value:number | null) => value === null ? '—' : value.toLocaleString('uk-UA') + ' ₴'
const filters = ['Усі', 'Невідома собівартість', 'Без запасу', 'Є запас', 'Від постачальника за 0 ₴'] as const
function inFilter(p: MarginRow & { group:number }, filter:number) {
  if (filter === 4) return p.cost === 0
  return !filter || filter === p.group
}
const input = 'min-w-0 w-full rounded-lg border border-[#CFD1E4] bg-white px-3 py-2 text-base focus:outline-[#4348AE]'

export default function MarginTable({ rows }: { rows: MarginRow[] }) {
  const [packaging, setPackaging] = useState(String(DEFAULT_PACKAGING))
  const [other, setOther] = useState('')
  const [postage, setPostage] = useState('')
  const [keep, setKeep] = useState('')
  const [filter, setFilter] = useState<number>(0)
  const [query, setQuery] = useState('')
  const costs = [moneyInput(other), moneyInput(postage), moneyInput(keep), moneyInput(packaging)] as const
  const calculated = rows.map(p => {
    const { margin, limit } = allowance(p,...costs)
    const group = p.cost === null || p.giftCost === null ? 1 : margin === null ? 4
      : margin <= 0 || (limit !== null && limit <= 0) ? 2 : limit !== null ? 3 : 4
    return { ...p, margin, limit, group }
  }).sort((a,b) => a.group - b.group || (a.group === 2 ? 1 : -1) *
    ((a.limit ?? a.margin ?? 0) - (b.limit ?? b.margin ?? 0)) || a.name.localeCompare(b.name,'uk'))
  const matches = calculated.filter(p => inFilter(p,filter) &&
    (p.name + ' ' + p.merchantId).toLowerCase().includes(query.trim().toLowerCase()))
  const fields = [
    ['Пакування та дрібні подарунки',packaging,setPackaging],
    ['Інші витрати на замовлення',other,setOther],
    ['Доставка за рахунок магазину',postage,setPostage],
    ['Скільки залишити магазину',keep,setKeep],
  ] as const

  return <main data-clarity-mask="true" className="bg-[#F8F7FB] min-h-screen px-4 py-7 text-[#202340]">
    <div className="max-w-[1180px] mx-auto">
      <a href="/admin" className="text-[#4348AE] hover:underline">← Товари</a>
      <h1 className="mt-4 text-3xl font-semibold">Скільки можна витратити на покупку</h1>
      <p className="mt-2 text-sm leading-6">Кожен рядок — окреме перше замовлення з одним товаром. Від 1 500 грн діє 5%, від 2 500 грн — 10%. Акційні товари, Rosemary PDRN Set і товари, де після 10% знижки й закупівлі залишається менше 50 грн за одиницю, виключено. Пакування рахуємо один раз на замовлення. Залишок після пакування враховує собівартість товару й автоматичний подарунок Vita C, якщо він доступний. Вартість наборів не враховуємо для подарунка Vita C. Інші промокоди не враховано.</p>
      <section className="my-5 bg-white rounded-2xl p-4 sm:p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {fields.map(([label, value, set]) =>
            <label key={label} className="text-sm font-semibold">{label}, ₴
              <input className={input + ' mt-2 font-normal'} inputMode="decimal" value={value}
                onChange={e => set(e.target.value)} placeholder="Введіть суму" />
              {value && moneyInput(value) === null && <span className="text-red-700 font-normal">Введіть суму від нуля з точністю до копійок</span>}
            </label>)}
        </div>
        <p className="mt-4 text-sm leading-6">Пакування рахуємо один раз на замовлення. Для кошика з кількома товарами не додавайте залишки з різних рядків. До інших витрат включіть комісії, податки й резерв на повернення. Доставку віднімаємо від суми на рекламу лише тоді, коли її оплачує магазин. Якщо витрати немає, введіть 0.</p>
        <p className="mt-1 text-sm text-[#535775]">Межа на рекламу охоплює всі рекламні витрати на одне оплачене замовлення. Поля діють до оновлення сторінки. Ціни та кампанії не змінюються.</p>
      </section>
      <div className="flex flex-wrap gap-2 items-center">
        {filters.map((label,i) => <button key={label} type="button" aria-pressed={filter===i} onClick={() => setFilter(i)}
          className={'rounded-lg px-3 py-2 text-sm font-semibold ' + (filter===i ? 'bg-[#4348AE] text-white' : 'bg-white text-[#4348AE]')}>
          {label} · {calculated.filter(p => inFilter(p,i)).length}
        </button>)}
        <input type="search" className={input + ' lg:ml-auto lg:max-w-xs'} placeholder="Назва або ID Google" aria-label="Пошук товару" value={query} onChange={e => setQuery(e.target.value)} />
      </div>
      <p className="my-3 text-sm" aria-live="polite">Знайдено {matches.length} з {rows.length}. Показано лише доступні товари. Прочерк означає, що даних бракує.</p>
      <section className="rounded-2xl bg-white divide-y divide-[#E7E8F2] px-4 sm:px-6">
        {matches.map(p => <article key={p.id} className="grid gap-3 py-5 lg:grid-cols-[1.25fr_2fr] lg:gap-6">
          <div className="min-w-0">
            <a href={'/admin/' + encodeURIComponent(p.id)} className="font-semibold text-[#4348AE] hover:underline">{p.name}</a>
            <p className="mt-1 text-sm">{money(p.price)} · {p.stock} шт.{p.freeShipping && ' · доставка магазину'}</p>
            <p className="mt-1 text-xs break-all text-[#585D7C]">ID Google · {p.merchantId}</p>
          </div>
          <div>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([['Перше замовлення',p.firstPrice],['Собівартість',p.cost],['Після пакування',p.margin],
                ['На рекламу',p.limit === null ? null : Math.max(0,p.limit)]] as const).map(([label,value]) =>
                <div key={label}><dt className="text-xs text-[#585D7C]">{label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{money(value)}</dd></div>)}
            </dl>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className={p.group<=2 ? 'font-semibold text-red-800' : p.group===3 ? 'text-emerald-800 font-semibold' : 'text-[#585D7C]'}>
                {p.miniature ? 'Мініатюра · без рекомендацій і рекламного бюджету'
                  : p.group===1 ? p.cost===null ? 'Уточніть собівартість товару' : 'Уточніть собівартість подарунка'
                  : p.margin===null ? 'Введіть витрати на пакування'
                  : p.group===2 ? 'Без запасу на рекламу' : p.group===3 ? 'Є запас за цим розрахунком' : 'Введіть витрати й бажаний залишок'}
              </span>
              {p.cost === 0 && <span>Подарунок від постачальника</span>}
              {p.giftCost !== 0 && <span>Vita C · {money(p.giftCost)}</span>}
            </div>
          </div>
        </article>)}
      </section>
    </div>
  </main>
}
