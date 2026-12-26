'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { validateMessage } from '@/lib/siteMessages'

const inputClass = 'mt-1.5 block w-full rounded-[14px] border border-[#C9DBE8] bg-white px-4 py-3 text-[16px] font-normal text-black placeholder:text-[#737688] focus:border-[#4348AE] focus:outline-none focus:ring-2 focus:ring-[#4348AE]/15'

export default function SiteMessageForm({ close, product }: { close?: () => void; product?: string }) {
  const prefix = product ? 'Про товар «' + product.slice(0, 300) + '»\n' : ''
  const [pending, setPending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const retry = useRef<{ data: string; id: string }>()

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    const fields = validateMessage({
      name: String(form.get('name')), phone: String(form.get('phone')), message: String(form.get('message')),
    })
    if ('error' in fields) return setError(fields.error!)
    setError('')
    setPending(true)
    try {
      const content = { ...fields, message: prefix + fields.message }
      const data = JSON.stringify(content)
      if (retry.current?.data !== data) retry.current = { data, id: crypto.randomUUID() }
      const res = await fetch('/api/site-messages', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...content, id: retry.current.id, website: form.get('website') }),
      })
      if (res.status === 429) return setError('Забагато звернень. Спробуйте ще раз через 10 хвилин.')
      if (!res.ok || !(await res.json()).ok) throw new Error()
      retry.current = undefined
      setSent(true)
    } catch {
      setError('Не вдалося підтвердити надсилання. Перевірте з’єднання та спробуйте ще раз.')
    } finally {
      setPending(false)
    }
  }

  if (sent) return (
    <div className="text-center py-5 text-[#202044]" role="status">
      <p className="text-xl font-semibold">Дякуємо! Повідомлення отримано.</p>
      <p className="mt-2">Зв’яжемося з вами за вказаним номером.</p>
      <button type="button" className="mt-6 text-[#4348AE] font-semibold underline underline-offset-4"
        onClick={close || (() => setSent(false))}>{close ? 'Закрити' : 'Написати ще'}</button>
    </div>
  )

  return (
    <form method="post" onSubmit={send} className="grid gap-4 font-gilroy text-[15px] text-[#171735]">
      {product && <p className="text-sm font-semibold text-[#4348AE] [overflow-wrap:anywhere]">{product.slice(0, 300)}</p>}
      <fieldset disabled={pending} className="grid min-w-0 gap-4 font-semibold">
        <input hidden name="website" autoComplete="off" tabIndex={-1} />
        <label>Ім’я
          <input required name="name" autoComplete="name" maxLength={100} placeholder="Як до вас звертатися?" className={inputClass} />
        </label>
        <label>Номер телефону
          <input required type="tel" name="phone" autoComplete="tel" maxLength={30} placeholder="+380 __ ___ __ __" className={inputClass} />
        </label>
        <label>Повідомлення
          <textarea required name="message" rows={product ? 3 : 4} maxLength={3000 - prefix.length} placeholder="Чим можемо допомогти?"
            className={inputClass + ' resize-y min-h-[96px]'} />
        </label>
      </fieldset>
      <p className="text-[14px] text-[#51556A] leading-snug">Відповімо за вказаним номером телефону.{' '}
        <a href="/privacy-policy" className="underline underline-offset-2" target="_blank" rel="noopener noreferrer">Політика конфіденційності</a>
      </p>
      {error && <p role="alert" className="text-[#A11532]">{error}</p>}
      <button type="submit" disabled={pending} className="rounded-full bg-[#4348AE] hover:bg-[#373B8A] text-white text-[16px] font-semibold min-h-[50px] disabled:opacity-60">
        {pending ? 'Надсилаємо…' : 'Надіслати повідомлення'}
      </button>
    </form>
  )
}

export function MessageDialog({ close, product }: { close: () => void; product?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.documentElement.style.overflow
    dialog.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = previous
      dialog.close()
    }
  }, [])

  return (
    <dialog ref={ref} role="dialog" aria-labelledby="site-message-title" onCancel={close} data-lenis-prevent
      onClick={event => { if (event.target === event.currentTarget) close() }}
      className="m-auto w-[calc(100%-2rem)] max-w-[440px] max-h-[90dvh] overflow-y-auto overscroll-contain bg-[#E2F9FF] rounded-[28px] p-0 shadow-2xl backdrop:bg-[#121331]/45 backdrop:backdrop-blur-sm">
      <div className="p-5 sm:p-7">
        <div className="flex items-center justify-between mb-5 gap-2">
          <h2 id="site-message-title" className="font-bebas text-[32px] leading-none uppercase text-[#171735]">{product ? 'Запитати про товар' : 'Написати на сайт'}</h2>
          <button type="button" aria-label="Закрити форму" onClick={close}
            className="rounded-full w-10 h-10 shrink-0 grid place-items-center text-[#4348AE] bg-white hover:bg-[#F8F7FB]">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M6 18L18 6" /></svg>
          </button>
        </div>
        <SiteMessageForm close={close} product={product} />
      </div>
    </dialog>
  )
}
