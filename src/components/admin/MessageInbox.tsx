'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { SiteMessage } from '@/lib/siteMessages'

type Inbox = { unread: number; messages?: SiteMessage[]; pages?: number }
const endpoint = '/api/admin/messages'
const date = new Intl.DateTimeFormat('uk-UA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Kyiv' })

function useInbox(page = 0) {
  const [data, setData] = useState<Inbox>()
  const [failed, setFailed] = useState(false)
  const active = useRef<AbortController>()
  const refresh = useCallback(async () => {
    if (document.hidden) return
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    try {
      const result = await fetch(endpoint + '?page=' + page, { cache: 'no-store', signal: controller.signal })
      if (result.status === 401) {
        setData(undefined)
        window.location.replace('/admin')
        return
      }
      if (!result.ok) throw new Error()
      setData(await result.json())
      setFailed(false)
    } catch {
      if (!controller.signal.aborted) setFailed(true)
    }
  }, [page])

  useEffect(() => {
    setData(undefined)
    refresh()
    const timer = setInterval(refresh, 20000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      active.current?.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])
  return { data, failed, refresh }
}

export function MessageLink() {
  const { data, failed } = useInbox()
  const unread = data?.unread ?? 0
  return (
    <a href="/admin/messages" aria-live="polite"
      className={'h-10 px-4 rounded-lg border uppercase text-[14px] inline-flex items-center gap-2 font-semibold ' +
        (unread || failed ? 'text-red-700 border-red-500 bg-red-50 hover:bg-red-100' : 'border-[#4348AE] text-[#4348AE] hover:bg-[#F5F3FF]')}>
      Повідомлення
      {unread > 0 && <span aria-label={'Непрочитаних ' + unread} className="bg-red-600 text-white min-w-6 px-1.5 text-center rounded-full leading-6">{unread}</span>}
      {failed && <span title="Не вдалося оновити лічильник">!</span>}
    </a>
  )
}

export default function MessageInbox() {
  const [page, setPage] = useState(1)
  const { data, failed, refresh } = useInbox(page)
  const [saving, setSaving] = useState('')
  const [error, setError] = useState(false)

  async function markRead(id: string) {
    setSaving(id)
    setError(false)
    try {
      const result = await fetch(endpoint, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }),
      })
      if (!result.ok) throw new Error()
      await refresh()
    } catch {
      setError(true)
    } finally {
      setSaving('')
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex gap-3 justify-between items-center flex-wrap">
        <h1 className="text-[36px] font-bebas uppercase">Повідомлення</h1>
        <span aria-live="polite" className={data?.unread ? 'font-semibold text-red-700' : 'text-gray-600'}>
          {data ? 'Непрочитаних ' + data.unread : failed ? '' : 'Завантажуємо…'}
        </span>
      </div>
      {failed && <p role="alert" className="text-red-700">Не вдалося оновити список. <button onClick={refresh} className="underline">Повторити</button></p>}
      {error && <p role="alert" className="text-red-700">Не вдалося зберегти позначку. Спробуйте ще раз.</p>}
      {data?.messages?.length === 0 && <p>Повідомлень поки немає.</p>}
      {data?.messages?.map(item => (
        <article key={item.id} className={'border rounded-2xl shadow-sm p-5 space-y-3 ' +
          (item.read_at ? 'bg-white border-gray-200' : 'bg-red-50 border-red-400 border-l-4')}>
          <div className="flex flex-wrap items-center gap-3">
            {!item.read_at && <span className="bg-red-600 text-white px-3 py-1 text-sm font-semibold rounded-full">Нове</span>}
            <strong className="text-lg [overflow-wrap:anywhere]">{item.name}</strong>
            <a className="text-[#4348AE] underline underline-offset-4" href={'tel:' + item.phone}>{item.phone}</a>
            <time className="text-gray-600 sm:ml-auto text-sm" dateTime={item.created_at}>{date.format(new Date(item.created_at))}</time>
          </div>
          <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{item.message}</p>
          {!item.read_at && (
            <button disabled={!!saving} className="rounded-lg border px-4 py-2 bg-white text-red-700 border-red-300 hover:border-red-600 disabled:opacity-60"
              onClick={() => markRead(item.id)}>{saving === item.id ? 'Зберігаємо…' : 'Позначити як прочитане'}</button>
          )}
        </article>
      ))}
      {(page > 1 || (data?.pages ?? 0) > 1) && (
        <nav className="flex items-center gap-4">
          <button disabled={!!saving || page === 1} className="text-[#4348AE] disabled:opacity-40" onClick={() => setPage(page - 1)}>← Назад</button>
          <span>{page} / {data?.pages ?? '…'}</span>
          <button disabled={!!saving || page >= (data?.pages ?? 0)} className="text-[#4348AE] disabled:opacity-40" onClick={() => setPage(page + 1)}>Далі →</button>
        </nav>
      )}
    </section>
  )
}
