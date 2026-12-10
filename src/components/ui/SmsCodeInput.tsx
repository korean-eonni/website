'use client'

import { useEffect, useState } from 'react'

/**
 * Поле для 6-значного коду з SMS + «Надіслати код ще раз» з таймером (10.12.2026).
 */
export default function SmsCodeInput({
  value,
  onChange,
  phone,
  onResend,
  className = '',
}: {
  value: string
  onChange: (v: string) => void
  phone: string
  onResend: () => Promise<void> | void
  className?: string
}) {
  const [left, setLeft] = useState(60)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [left])

  return (
    <div className={className}>
      <label className="block text-[14px] text-[#666] mb-2">
        Код з SMS <span className="text-[#999]">(надіслали на {phone})</span>
      </label>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={6}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="w-full h-[50px] px-4 border border-[#BBBBBB] rounded-lg font-gilroy text-[20px] tracking-[0.4em] outline-none focus:border-[#4348AE] transition-colors bg-white"
        placeholder="••••••"
      />
      <p className="mt-2 text-[13px] text-[#666]">
        {left > 0 ? (
          <>Надіслати код ще раз можна через {left} с</>
        ) : (
          <button
            type="button"
            onClick={async () => { setLeft(60); await onResend() }}
            className="text-[#4348AE] font-semibold hover:underline"
          >
            Надіслати код ще раз
          </button>
        )}
      </p>
    </div>
  )
}
