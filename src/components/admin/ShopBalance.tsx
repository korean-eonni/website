'use client'

import { useState } from 'react'
import { moneyInput } from '@/lib/adMargin'
import { shopBalance, type Period } from '@/lib/shopBalance'

const money = (n: number | null) => n == null ? '—' : n.toLocaleString('uk-UA', { maximumFractionDigits: 2 }) + ' ₴'

export default function ShopBalance({ periods }: { periods: Period[] }) {
  const [key, setKey] = useState('week')
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const p = periods.find(item => item.key === key)
  if (!p) return null
  const field = (id: string, title: string) => {
    const name = key + id
    const value = inputs[name] ?? ''
    return <label className="text-sm">{title}
      <input inputMode="decimal" value={value} placeholder="Сума за період, грн"
        className="mt-1 w-full rounded-lg border border-indigo-200 bg-white p-2 text-base"
        onChange={e => setInputs({ ...inputs, [name]: e.target.value })} />
      {value && moneyInput(value) == null && <span className="text-red-700">Введіть суму до копійок</span>}
    </label>
  }
  const read = (id: string) => moneyInput(inputs[key + id] ?? '')
  const result = shopBalance(p, read('google'), read('meta'), read('other'))
  return (
    <section className="my-6 rounded-2xl border border-indigo-100 bg-white p-5">
      <h2 className="text-xl font-semibold">Чи покривають продажі витрати на рекламу?</h2>
      <div className="my-4 flex flex-wrap gap-2">
        {[['week','7 днів'],['month','Цей місяць'],['previous','Минулий місяць']].map(([id,label]) => (
          <button key={id} aria-pressed={id === key} onClick={() => setKey(id)}
            className={'rounded-full px-4 py-2 text-sm ' + (id === key ? 'bg-[#4348AE] text-white' : 'bg-slate-100')}>{label}</button>
        ))}
      </div>
      <p className="text-sm">{p.dates} · За датою замовлення, Київ. Оплачених {p.paid}, з міткою Google Ads {p.tagged}.</p>
      <dl className="my-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[['Виторг',p.revenue],['Собівартість',p.missing ? null : p.costs],['Валовий прибуток',result.margin],
          ['На замовлення',result.perOrder]].map(([label,value]) => (
          <div key={String(label)}><dt className="text-sm text-slate-600">{label}</dt>
            <dd className="mt-1 text-lg font-semibold">{money(value as number | null)}</dd></div>
        ))}
      </dl>
      {!!p.missing && <p className="mb-3 text-amber-800">Неповна собівартість у {p.missing} замовл. Розрахунок прибутку недоступний.</p>}
      <p className="mb-3 text-sm text-slate-600">Витрати вводяться вручну за вибраний період. Якщо витрат не було, введіть 0. Значення зберігаються лише до перезавантаження сторінки.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {field('google','Google Ads')}{field('meta','Meta Ads')}{field('other','Інші витрати разом')}
      </div>
      <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3" aria-live="polite">
        <div><dt>Реклама разом</dt><dd className="font-semibold">{money(result.spend)}</dd></div>
        <div><dt>Після реклами</dt><dd className={'font-semibold ' + ((result.afterAds ?? 0)<0 ? 'text-red-700' : '')}>{money(result.afterAds)}</dd></div>
        <div><dt>Після всіх введених витрат</dt><dd className={'font-semibold ' + ((result.balance ?? 0)<0 ? 'text-red-700' : '')}>{money(result.balance)}</dd></div>
      </dl>
      <p className="mt-3 text-sm text-slate-600">Враховано всі оплачені й нескасовані замовлення сайту незалежно від джерела. До інших витрат додайте пакування, доставку за рахунок магазину, комісії й податки. <a className="underline" href="/admin/margins">Перевірити окремі товари</a></p>
    </section>
  )
}
