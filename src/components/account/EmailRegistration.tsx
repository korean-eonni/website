'use client'

import { useState } from 'react'

export default function EmailRegistration({ initialEmail, onLogin }: {
  initialEmail: string
  onLogin: (email: string) => void
}) {
  const [email, setEmail] = useState(initialEmail)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await response.json()
      if (!response.ok || !data.checkEmail) setError(data.error || 'Оновіть сторінку й спробуйте ще раз.')
      else setSent(true)
    } catch {
      setError('Не вдалося зв’язатися з магазином. Спробуйте ще раз.')
    } finally { setBusy(false) }
  }

  return <div className="space-y-4 text-[15px] text-[#34344E]">
    {sent ? <div role="status" className="rounded-xl bg-white p-5 space-y-3">
      <p className="font-semibold text-lg">Перевірте пошту</p>
      <p>Якщо <b className="break-all">{email.trim()}</b> ще не зареєстровано, на цю адресу надійде лист від eonni. Відкрийте його й встановіть пароль протягом 30 хвилин.</p>
      <p>Якщо листа немає, перевірте папку «Спам». Повторити запит можна за хвилину.</p>
      <button type="button" className="text-[#4348AE] underline" onClick={() => setSent(false)}>Перевірити адресу або надіслати ще раз</button>
    </div> : <form onSubmit={submit} className="space-y-4">
      <label className="block">Електронна пошта
        <input type="email" required value={email} disabled={busy} onChange={e => setEmail(e.target.value)}
          maxLength={254} autoComplete="email" placeholder="name@example.com"
          className="mt-2 block w-full h-[50px] px-4 rounded-lg border border-[#aaaac2] text-base focus:border-[#4348AE]" />
      </label>
      <p>Ми надішлемо вам лист із посиланням для встановлення пароля.</p>
      <p className="text-sm text-[#555570]">Як ми використовуємо ваші дані, читайте в <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-[#4348AE] underline">політиці конфіденційності</a>.</p>
      {error && <p role="alert" className="text-[#9B2C2C]">{error}</p>}
      <button type="submit" disabled={busy} className="w-full min-h-[50px] rounded-lg bg-[#4348AE] text-white text-base font-semibold hover:bg-[#373B8A] disabled:opacity-60">
        {busy ? 'Надсилаємо…' : 'Надіслати посилання'}
      </button>
    </form>}
    <p className="text-center">Уже маєте акаунт?{' '}
      <button type="button" onClick={() => onLogin(email)} className="text-[#4348AE] font-semibold underline">Увійти</button>
    </p>
  </div>
}
