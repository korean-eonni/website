'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '@/contexts/AuthContext'

/** Відгук про магазин загалом (не про конкретний товар) — з блоку на головній. */
export const SHOP_REVIEW_ID = 'shop'

const RATING_WORDS = ['', 'Погано', 'Так собі', 'Нормально', 'Добре', 'Чудово']

/**
 * Проста форма відгуку: зірки → текст → ім'я → «Надіслати».
 * Відкривається поверх усього сайту (шапка її не закриває). На телефоні форма
 * займає рівно ту частину екрана, яку не закриває клавіатура, а поле, у яке
 * пишуть, само прокручується у видиму частину — текст завжди видно.
 */
export default function EasyReviewForm({
  isOpen,
  onClose,
  productId,
  productName,
  onSubmitted,
}: {
  isOpen: boolean
  onClose: () => void
  productId: string
  /** Назва товару; без неї — відгук про магазин. */
  productName?: string
  onSubmitted?: () => void
}) {
  const { user } = useAuth()
  const [rating, setRating] = useState(5)
  const [hover, setHover] = useState(0)
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [viewH, setViewH] = useState<number | null>(null)
  const [viewTop, setViewTop] = useState(0)
  const nameFilled = useRef(false)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  // Ім'я з акаунта підставляємо ОДИН раз за відкриття — інакше стерти його неможливо
  // (поле одразу заповнювалось знову).
  useEffect(() => {
    if (!isOpen) { nameFilled.current = false; return }
    if (user && !nameFilled.current) {
      nameFilled.current = true
      const n = [user.first_name, user.last_name?.charAt(0) ? `${user.last_name.charAt(0)}.` : '']
        .filter(Boolean)
        .join(' ')
        .trim()
      if (n) setName((cur) => cur || n)
    }
  }, [isOpen, user])

  // Поки форма відкрита: сторінка під нею не прокручується, Esc закриває,
  // висота форми = видима частина екрана (над клавіатурою).
  useEffect(() => {
    if (!isOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current() }
    window.addEventListener('keydown', onKey)
    const vv = window.visualViewport
    // iPhone з клавіатурою зсуває видиму частину вниз (offsetTop) — форма їде слідом
    const fit = () => { setViewH(vv ? vv.height : window.innerHeight); setViewTop(vv ? vv.offsetTop : 0) }
    fit()
    vv?.addEventListener('resize', fit)
    vv?.addEventListener('scroll', fit)
    window.addEventListener('resize', fit)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
      vv?.removeEventListener('resize', fit)
      vv?.removeEventListener('scroll', fit)
      window.removeEventListener('resize', fit)
    }
  }, [isOpen])

  // Поле тексту росте разом із текстом.
  useEffect(() => {
    const t = textRef.current
    if (!t) return
    // поле росте з текстом, але не вище ~третини видимої частини екрана: решту гортаєш
    // усередині поля, а курсор завжди лишається на виду (не під клавіатурою)
    const maxH = Math.max(120, Math.round((viewH ?? window.innerHeight) * 0.38))
    const keep = t.scrollTop // height:auto скидає прокрутку поля — без цього курсор «зникав»
    t.style.height = 'auto'
    t.style.height = Math.min(maxH, Math.max(120, t.scrollHeight)) + 'px'
    t.style.overflowY = t.scrollHeight > maxH ? 'auto' : 'hidden'
    // пишуть у кінці — показуємо кінець; редагують середину — лишаємо, де було
    t.scrollTop = t.selectionEnd >= t.value.length ? t.scrollHeight : keep
  }, [text, isOpen, viewH])

  // Коли висота змінилась (відкрилась клавіатура) — тримаємо поле, де пишуть, на виду.
  useEffect(() => {
    const el = document.activeElement as HTMLElement | null
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) {
      el.scrollIntoView({ block: 'nearest' })
    }
  }, [viewH])

  const reset = () => {
    setRating(5)
    setText('')
    setError(null)
    setDone(false)
  }

  const close = () => {
    onClose()
    if (done) reset()
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (text.trim().length < 3) {
      setError('Напишіть, будь ласка, кілька слів')
      textRef.current?.focus()
      return
    }
    if (!name.trim()) {
      setError('Вкажіть, будь ласка, ваше ім\'я')
      return
    }
    setSending(true)
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: productId,
          author_name: name.trim(),
          rating,
          content: text.trim(),
        }),
      })
      if (!res.ok) throw new Error()
      setDone(true)
      onSubmitted?.()
    } catch {
      setError('Не вдалося надіслати. Спробуйте ще раз.')
    } finally {
      setSending(false)
    }
  }

  if (!isOpen || typeof document === 'undefined') return null

  const shown = hover || rating

  return createPortal(
    <div
      className="fixed inset-x-0 top-0 z-[1000] flex items-end sm:items-center justify-center sm:p-4"
      style={{ height: viewH ? `${viewH}px` : '100dvh', transform: viewTop ? `translateY(${viewTop}px)` : undefined }}
      data-lenis-prevent
      role="dialog"
      aria-modal="true"
      aria-label="Залишити відгук"
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={close} />

      <div className="relative w-full sm:max-w-[520px] max-h-full overflow-y-auto overscroll-contain bg-white rounded-t-[24px] sm:rounded-[24px] shadow-2xl px-5 pt-5 pb-6 sm:p-8">
        <button
          type="button"
          onClick={close}
          className="absolute top-3 right-3 w-10 h-10 flex items-center justify-center rounded-full text-black/50 hover:text-black hover:bg-black/5 transition-colors"
          aria-label="Закрити"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        {done ? (
          <div className="text-center py-6">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[#4348AE] text-white flex items-center justify-center">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="font-bebas text-[32px] leading-none text-black mb-2">Дякуємо за відгук!</p>
            <p className="text-[15px] text-black/60 mb-6">Він з&apos;явиться на сайті після перевірки.</p>
            <button
              type="button"
              onClick={close}
              className="h-[50px] px-10 rounded-full bg-black text-white text-[15px] font-semibold hover:bg-[#4348AE] transition-colors"
            >
              Готово
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h3 className="font-bebas text-[34px] sm:text-[40px] leading-none text-black pr-10">Ваш відгук</h3>
            <p className="mt-1 text-[14px] text-black/55 line-clamp-2 pr-6">
              {productName ? productName : 'Про магазин eonni'}
            </p>

            {/* Оцінка */}
            <div className="mt-5 flex items-center gap-3">
              <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    onMouseEnter={() => setHover(s)}
                    className="p-0.5 transition-transform active:scale-90 hover:scale-110"
                    aria-label={`${s} з 5`}
                  >
                    <svg width="36" height="36" viewBox="0 0 24 24" fill={shown >= s ? '#4348AE' : 'none'} stroke={shown >= s ? '#4348AE' : '#C9C5DA'} strokeWidth="1.6" strokeLinejoin="round">
                      <path d="M12 2.5l2.95 5.97 6.6.96-4.78 4.66 1.13 6.57L12 17.55l-5.9 3.1 1.13-6.57L2.45 9.43l6.6-.96L12 2.5z" />
                    </svg>
                  </button>
                ))}
              </div>
              <span className="text-[15px] font-semibold text-[#4348AE]">{RATING_WORDS[shown]}</span>
            </div>

            {/* Текст */}
            <textarea
              ref={textRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onFocus={(e) => {
                const el = e.currentTarget
                setTimeout(() => el.scrollIntoView({ block: 'nearest' }), 350)
              }}
              maxLength={2000}
              rows={4}
              placeholder={productName ? 'Що вам сподобалось? Як працює засіб?' : 'Як вам замовлення, доставка, косметика?'}
              aria-label="Текст відгуку"
              className="mt-5 block w-full min-h-[120px] px-4 py-3 bg-white text-black caret-[#4348AE] placeholder:text-black/35 text-[16px] leading-[24px] border-2 border-[#E4DEFA] rounded-[16px] outline-none focus:border-[#4348AE] transition-colors resize-none select-text selection:bg-[#4348AE]/25"
            />

            {/* Ім'я */}
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onFocus={(e) => {
                const el = e.currentTarget
                setTimeout(() => el.scrollIntoView({ block: 'nearest' }), 350)
              }}
              maxLength={50}
              autoComplete="given-name"
              placeholder="Ваше ім'я"
              aria-label="Ваше ім'я"
              className="mt-3 block w-full h-[52px] px-4 bg-white text-black select-text selection:bg-[#4348AE]/25 caret-[#4348AE] placeholder:text-black/35 text-[16px] border-2 border-[#E4DEFA] rounded-[16px] outline-none focus:border-[#4348AE] transition-colors"
            />

            {error && <p className="mt-3 text-[14px] text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={sending}
              className="mt-5 w-full h-[54px] rounded-full bg-black text-white text-[16px] font-semibold hover:bg-[#4348AE] transition-colors disabled:opacity-60"
            >
              {sending ? 'Надсилаємо…' : 'Надіслати відгук'}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  )
}
