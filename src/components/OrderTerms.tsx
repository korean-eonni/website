'use client'

import Link from 'next/link'
import { returns } from '@/lib/returnPolicy'

type Summary = { lines: string[], total: number, payment: string, delivery: string }

export default function OrderTerms({ summary }: { summary?: Summary }) {
  function saveTerms() {
    if (!summary) return
    const text = [
      'eonni.com.ua · Умови покупки від 21.12.2026',
      'ФОП Людвічук Катерина Миколаївна · м. Київ, вул. Левка Лук’яненка, 21',
      'eonnisupport@gmail.com · +380 93 893 93 11',
      '', 'Вибір на момент збереження. Це не чек і не підтвердження оплати.',
      ...summary.lines, 'За товари з урахуванням знижок — ' + summary.total + ' грн',
      summary.payment, summary.delivery,
      'Відправлення Новою поштою. Орієнтовна тривалість перевезення 1–3 дні.',
      'Для оформленого замовлення діють умови на час його оформлення.',
      'https://eonni.com.ua/payment-delivery',
      '', 'Обмін, повернення та гарантія', ...Object.values(returns),
      'https://eonni.com.ua/business-terms', 'https://eonni.com.ua/returns-exchange',
    ].join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'eonni-umovy-pokupky.txt'
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 30000)
  }

  return (
    <div className="my-4 text-left text-sm leading-5 text-[#454565]">
      <p>ФОП Людвічук Катерина Миколаївна · Київ, вул. Левка Лук’яненка, 21</p>
      <p className="mt-1">Щоб виправити замовлення до відправлення, напишіть на <a className="break-all underline" href="mailto:eonnisupport@gmail.com">eonnisupport@gmail.com</a>.</p>
      <details className="mt-2">
        <summary className="cursor-pointer font-semibold text-[#4348AE]">Умови покупки, повернення та гарантії</summary>
        <div className="mt-3 space-y-3">
          <p>Діють умови на момент оформлення. Доставка Новою поштою зазвичай займає 1–3 дні після відправлення. За платної доставки остаточний тариф залежить від напрямку, способу доставки й параметрів посилки.</p>
          <p>{returns.online}</p>
          <p>{returns.notice}</p>
          <p>{returns.condition}</p>
          <p>{returns.contact}</p>
          <p>{returns.shipping}</p>
          <p>{returns.exchange}</p>
          <p>{returns.exclusions}</p>
          <p>{returns.warranty}</p>
          <p>{returns.defect}</p>
          <p>{returns.refund}</p>
        </div>
        {summary && (
          <button type="button" className="mt-3 text-[#4348AE] underline" onClick={saveTerms}>
            Зберегти умови та список товарів (.txt)
          </button>
        )}
      </details>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[#4348AE] underline underline-offset-4">
        <Link href="/business-terms" target="_blank" rel="noopener">Публічна оферта</Link>
        <Link href="/payment-delivery" target="_blank" rel="noopener">Доставка й оплата</Link>
        <Link href="/returns-exchange" target="_blank" rel="noopener">Обмін і повернення</Link>
      </div>
    </div>
  )
}
