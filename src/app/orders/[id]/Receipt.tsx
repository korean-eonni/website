'use client'

import { useEffect, useState } from 'react'

type Props = {
  order: { id: string; status: string; payment_status: string; payment_method: string; email?: string }
  queued: boolean
  onPaid?: (value: boolean) => void
  initial: string | null
}

export default function Receipt({ order, initial, queued, onPaid }: Props) {
  const [url, setUrl] = useState(initial)
  const [paid, setPaid] = useState(order.payment_status === 'paid')
  const online = order.payment_method === 'platon'
  const inactive = order.status === 'cancelled' || ['failed','refunded'].includes(order.payment_status)
  const historical = !queued && (order.status === 'delivered' || (online && order.payment_status === 'paid'))
  useEffect(() => {
    if (url || !online || inactive || historical) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    let count = 0
    const refresh = async () => {
      try {
        const res = await fetch('/api/orders/' + order.id, { cache:'no-store', signal:controller.signal })
        if (res.ok) {
          const data = await res.json()
          if (data.order?.limited || controller.signal.aborted) return
          onPaid?.(data.order?.payment_status === 'paid')
          setPaid(data.order?.payment_status === 'paid')
          if (data.receiptUrl) {
            setUrl(data.receiptUrl)
            return
          }
        }
      } catch { /* A later check can recover from a network interruption. */ }
      if (!controller.signal.aborted && ++count < 8) timer = setTimeout(refresh, count < 3 ? 4000 : 10000)
    }
    timer = setTimeout(refresh, 3000)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [url, online, inactive, order.id, historical, onPaid])

  if (!url && (inactive || historical)) return null
  const message = queued ? 'Чек з’явиться тут після реєстрації.' : online
    ? paid ? 'Оплату підтверджено. Чек з’явиться тут після реєстрації.' : 'Очікуємо підтвердження оплати від Platon.'
    : order.payment_method === 'cash_on_delivery'
      ? 'Чек з’явиться після підтвердження отримання посилки й оплати Новою поштою.'
      : 'Чек з’явиться після того, як Нова пошта прийме посилку.'
  return (
    <section aria-live="polite" className="mt-6 rounded-2xl bg-white/80 p-4 text-sm text-[#444]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-black">Фіскальний чек</h3>
        {url && <a href={url} target="_blank" rel="noreferrer" className="rounded-xl bg-[#4348AE] px-4 py-3 font-semibold text-white hover:bg-[#373B8A]">Відкрити PDF ↗</a>}
      </div>
      {!url && <p className="mt-1">{message}{order.email && ' Копію надішлемо на вашу пошту.'}</p>}
    </section>
  )
}
