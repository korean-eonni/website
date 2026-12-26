import { redirect } from 'next/navigation'
import { isAuthed } from '@/lib/adminAuth'
import { shopInsights } from '@/lib/shopInsights'
import { shortTitle } from '@/lib/cartSuggestions'
import ShopBalance from '@/components/admin/ShopBalance'

export const dynamic = 'force-dynamic'

const money = (n: number | null) => n == null ? '—' : Number(n).toLocaleString('uk-UA', { maximumFractionDigits: 2 }) + ' грн'
const percent = (n: number, base: number) => Number(base) > 0
  ? (100 * n / base).toLocaleString('uk-UA', { maximumFractionDigits: 1 }) + '%' : '—'

export default async function Insights() {
  if (!isAuthed()) redirect('/admin')
  const { steps, suggestions, orders, periods, products, chatgpt } = await shopInsights()
  const counts = [steps.views, steps.carts, steps.checkouts, steps.orders, steps.paid].map(Number)
  const labels = ['Переглянули товар', 'Додали в кошик', 'Почали оформлення', 'Оформили замовлення', 'Оплатили']
  const all = suggestions[0]
  const start = steps.since && new Date(steps.since).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' })
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 text-slate-900 sm:px-8">
      <a href="/admin" className="text-sm text-indigo-700">← До адмінки</a>
      <h1 className="mt-6 text-3xl font-semibold">Шлях до покупки</h1>
      <ShopBalance periods={periods} />
      <section className="mt-6 rounded-2xl border border-teal-200 bg-teal-50 p-5">
        <h2 className="font-semibold">Замовлення з ChatGPT · останні 30 днів</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {['Замовлення', 'Очікують оплати', 'Оплачені', 'Оплачена сума'].map((label,i) => (
            <div key={label}><dt className="text-sm text-slate-600">{label}</dt>
              <dd className="mt-1 text-xl font-semibold">{[chatgpt.paid + chatgpt.pending, chatgpt.pending, chatgpt.paid, money(chatgpt.revenue)][i]}</dd>
            </div>
          ))}
        </dl>
        {!!chatgpt.topPages.length && <div className="mt-4 text-sm">
          <h3 className="font-semibold">Сторінки входу за кількістю замовлень</h3>
          {chatgpt.topPages.map(([path,n]) => <p key={path} className="break-all"><a className="underline" href={path}>{path}</a> · {n}</p>)}
        </div>}
        <p className="mt-3 text-sm text-slate-600">За останнім збереженим джерелом переходу (utm_source або сайт переходу), коли покупець дав згоду. Скасування, невдалі оплати й повернення виключено. Запити покупців у ChatGPT магазину недоступні.</p>
      </section>
      <p className="mt-2 text-sm text-slate-600">Останні 30 днів · Статуси оплати оновлюються разом із замовленнями.</p>
      <section className="my-6 rounded-2xl bg-indigo-50 p-5">
        <h2 className="mb-4 font-medium">Усі замовлення за датою оформлення</h2>
        <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">
          {['Оформили', 'Оплатили', 'Скасували', 'Оплачена сума'].map((label, i) => (
            <div key={label}><dt className="text-sm text-slate-600">{label}</dt>
              <dd className="mt-1 text-xl font-semibold">{[orders.total, orders.paid, orders.cancelled, money(orders.revenue)][i]}</dd></div>
          ))}
        </dl>
        <p className="mt-4 text-sm">Частка оплачених замовлень — {percent(orders.paid, orders.total)}. Включає покупки без відстеження візиту.</p>
      </section>
      <h2 className="text-xl font-semibold">Від перегляду до оплати</h2>
      <p className="my-3 text-sm text-slate-600">Кожен рядок враховує візити, де перші події відбулися в цьому порядку. Новий візит починається після 30 хвилин без подій. Покупки з каталогу без перегляду картки сюди не входять. Післяплата може надійти пізніше.</p>
      {start ? (
        <div className="rounded-2xl border p-5">
          <p className="mb-5 text-sm">Перший перегляд у вибірці за {start}. Праворуч вказано частку переходів із попереднього кроку.</p>
          {labels.map((label, i) => (
            <div className="mb-4" key={label}>
              <div className="flex flex-wrap justify-between gap-1 text-sm"><span>{label}</span>
                <span className="tabular-nums font-medium">{counts[i]} {i > 0 && counts[i-1] > 0 && ' · ' + percent(counts[i], counts[i-1]) + ' · не перейшли ' + (counts[i-1] - counts[i])}</span></div>
              <div className="mt-1.5 h-2 rounded-lg bg-slate-100"><div className="h-full rounded-lg bg-indigo-600" style={{ width: (100 * counts[i] / counts[0]) + '%' }} /></div>
            </div>
          ))}
        </div>
      ) : <p className="rounded-xl bg-slate-50 p-4">Ще немає відстежених переглядів. Дані за минулі візити не збиралися.</p>}
      <h2 className="mt-9 text-xl font-semibold">Від картки до покупки за товарами</h2>
      <p className="my-3 text-sm text-slate-600">До 50 товарів за 30 днів. Лише візити зі згодою на аналітику після запуску деталізації. Кожен товар рахуємо один раз за візит. До кошика можна додати й з каталогу. Оплата враховується, якщо цей товар додали й замовили в тому самому візиті, навіть коли оплатили згодом.</p>
      {products.length ? <div className="overflow-x-auto rounded-xl border">
        <table className="w-full min-w-[680px] text-right text-sm tabular-nums">
          <thead className="bg-slate-100"><tr>{['Товар','Перегляди','Додавання','Додали після перегляду','З оплатою'].map(h =>
            <th key={h} className="p-3 first:text-left">{h}</th>)}</tr></thead>
          <tbody>{products.map(p => <tr key={p.id} className="border-t">
            <td className="p-3 text-left">{p.name}</td><td className="p-3">{p.views}</td><td className="p-3">{p.adds}</td>
            <td className="p-3">{p.after_view} · {percent(p.after_view, p.views)}</td><td className="p-3">{p.buyers}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="rounded-xl bg-slate-50 p-4">Очікуємо на перші візити з деталізацією за товарами.</p>}
      <h2 className="mt-9 text-xl font-semibold">Рекомендації в кошику</h2>
      <p className="my-3 text-sm text-slate-600">Показ зараховується, якщо видно щонайменше половину картки. Додавання рахуємо після успішного натискання кнопки рекомендації. Покази й додавання враховано один раз за візит для кожного товару. У підсумку кожен візит рахується один раз.</p>
      {suggestions.length > 1 ? (
        <>
          <p className="my-3 text-sm">Візитів із рекомендацією, що завершилася оплатою — {all.buyers}. Оплачених одиниць — {all.units}.</p>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[710px] text-right text-sm tabular-nums">
              <thead className="bg-slate-100"><tr>{['Товар', 'Покази', 'Додавання', 'Оплачені замовлення', 'Виторг', 'Валовий прибуток'].map(h =>
                <th key={h} className="p-3 font-medium first:text-left">{h}</th>)}</tr></thead>
              <tbody>{suggestions.map(r => <tr key={r.id ?? 'total'} className={r.id ? 'border-t' : 'bg-indigo-50 font-semibold'}>
                <td className="p-3 text-left">{r.id ? (r.name ? shortTitle(r.name) : r.id) : 'Разом'}</td>
                {[r.views,r.adds,r.paid,money(r.revenue),money(r.profit)].map((v,i) =>
                  <td className="whitespace-nowrap p-3" key={i}>{v}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
        </>
      ) : <p className="rounded-xl bg-slate-50 p-4">Показів та додавань рекомендацій за цей період ще немає.</p>}
      <p className="mt-4 text-sm text-slate-600">Зараховуємо одну одиницю за прямим додаванням, навіть якщо кількість потім збільшили. Видалення з кошика скидає зв’язок. Валовий прибуток враховує знижку та закупівлю, без пакування, комісій і доставки. Прочерк означає, що даних бракує. Ці продажі не доводять, що без рекомендацій їх не було б.</p>
    </main>
  )
}
