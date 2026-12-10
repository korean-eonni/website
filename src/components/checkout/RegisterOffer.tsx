'use client'

import { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { useCart } from '@/contexts/CartContext'
import SmsCodeInput from '@/components/ui/SmsCodeInput'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Плашка на оформленні: гість увів телефон або пошту — пропонуємо
 * зареєструватися за цими ж даними й отримати −10% на перше замовлення.
 * Після реєстрації знижка застосовується одразу (через AuthContext).
 */
export default function RegisterOffer({
  firstName,
  lastName,
  email,
  phone,
  savings,
}: {
  firstName: string
  lastName: string
  email: string
  phone: string
  savings: number
}) {
  const { user, loading, refresh } = useAuth()
  const { refreshCart } = useCart()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  // SMS-код підтвердження номера (10.12.2026)
  const [codeSent, setCodeSent] = useState(false)
  const [code, setCode] = useState('')
  const [sentTo, setSentTo] = useState('')

  const phoneOk = phone.replace(/\D/g, '').length >= 12
  const emailOk = EMAIL_RE.test(email.trim())
  // Номер у формі змінили після надсилання коду — код уже не для нього.
  if (codeSent && sentTo && sentTo !== phone) {
    setCodeSent(false)
    setCode('')
    setSentTo('')
  }

  if (done) {
    return (
      <div className="mt-6 rounded-[16px] bg-[#E8F7EF] ring-1 ring-[#B7E4C7] p-5">
        <p className="font-semibold text-[16px] text-[#1E7B4A]">Вітаємо, ви зареєстровані!</p>
        <p className="mt-1 text-[14px] text-[#2F5D45]">
          Знижку 10% на перше замовлення застосовано{savings > 0 ? ` — ви економите ₴${savings.toFixed(0)}` : ''}. Нову суму видно в підсумку замовлення.
          Відстежувати замовлення можна у своєму кабінеті, вхід — за номером телефону та паролем.
        </p>
      </div>
    )
  }

  // Реєстрація лише з підтвердженим SMS номером — без телефону не пропонуємо.
  if (loading || user || !phoneOk) return null

  const submit = async (resend = false) => {
    setError(null)
    if (!phoneOk) return setError('Вкажіть номер телефону')
    if (password.length < 6) return setError('Пароль має бути не менше 6 символів')
    const withCode = codeSent && !resend
    if (withCode && code.length < 6) return setError('Введіть 6 цифр коду з SMS')
    setBusy(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailOk ? email.trim() : undefined,
          password,
          firstName: firstName.trim() || undefined,
          lastName: lastName.trim() || undefined,
          phone: phone || undefined,
          code: withCode ? code : undefined,
        }),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) {
        const msg = typeof d?.error === 'string' ? d.error : 'Не вдалося зареєструватися'
        setError(
          msg.includes('вже існує')
            ? 'Ви вже зареєстровані. Увійдіть у кабінет, щоб отримати знижку.'
            : msg
        )
        return
      }
      if (d?.needCode) {
        setCodeSent(true)
        setSentTo(phone)
        setCode('')
        return
      }
      await Promise.all([refresh(), refreshCart()])
      setDone(true)
    } catch {
      setError('Немає звʼязку з сервером. Спробуйте ще раз.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-6 rounded-[16px] bg-[#FFE8F0] ring-1 ring-[#FFD6E6] p-5">
      <p className="font-semibold text-[16px] text-[#B03060]">
        Зареєструйтеся та отримайте знижку 10% на перше замовлення
      </p>
      <p className="mt-1 text-[14px] text-[#7A3550]">
        Реєстрація за вашими даними{savings > 0 ? ` — і ви заощадите ₴${savings.toFixed(0)} уже на цьому замовленні` : ''}. Залишилося лише придумати пароль і підтвердити номер кодом з SMS.
      </p>
      <ul className="mt-2 space-y-0.5 text-[14px] text-[#7A3550]">
        <li>✓ −10% на перше замовлення</li>
        <li>✓ Відстежуйте замовлення у своєму кабінеті</li>
      </ul>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr,1fr,auto]">
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Придумайте пароль (від 6 символів)"
          autoComplete="new-password"
          className={`h-[46px] px-4 rounded-lg border border-[#E8B4C8] bg-white text-[15px] outline-none focus:border-[#E84A8A] sm:col-span-2`}
        />
        <button
          type="button"
          onClick={() => submit()}
          disabled={busy}
          className="h-[46px] px-6 rounded-lg bg-[#E84A8A] text-white font-semibold text-[15px] hover:bg-[#D13C7A] disabled:opacity-60"
        >
          {busy ? 'Зачекайте…' : codeSent ? 'Підтвердити' : 'Зареєструватися'}
        </button>
      </div>
      {codeSent && (
        <SmsCodeInput className="mt-3" value={code} onChange={setCode} phone={phone} onResend={() => submit(true)} />
      )}
      {error && <p className="mt-2 text-[13px] text-[#9B2C2C]">{error}</p>}
    </div>
  )
}
