'use client'

import { forwardRef, useState } from 'react'
import { phoneError, toSubscriberDigits } from '@/lib/phone'

type PhoneInputProps = {
  value: string
  onChange: (value: string) => void
  required?: boolean
  className?: string
  id?: string
  name?: string
  /** Show the problem with the number right away (e.g. after «Продовжити» was pressed). */
  showError?: boolean
}

/**
 * Ukrainian phone field with a fixed, non-editable "+380" prefix — the user only
 * types the 9 subscriber digits. `value`/`onChange` work with the FULL number
 * ("+380XXXXXXXXX", or "" when empty), so callers don't change their state shape.
 * A wrong number is explained under the field (after the customer leaves it, or
 * when the parent asks via `showError`) and the message disappears as soon as
 * the number is fixed — nothing else in the form is touched.
 */
const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  { value, onChange, required, className = '', id, name, showError },
  ref,
) {
  const [blurred, setBlurred] = useState(false)
  const subscriber = toSubscriberDigits(value)
  const problem = (showError || (blurred && subscriber)) ? phoneError(value) : null

  return (
    <div className={className}>
      <div
        className={`flex items-stretch w-full h-[50px] border rounded-lg overflow-hidden transition-colors ${
          problem ? 'border-red-400 focus-within:border-red-500' : 'border-[#BBBBBB] focus-within:border-[#4348AE]'
        }`}
      >
        <span className="flex items-center px-3 bg-[#F8F7FB] text-[#666] text-[16px] font-gilroy border-r border-[#BBBBBB] select-none">
          +380
        </span>
        <input
          ref={ref}
          id={id}
          name={name}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required={required}
          aria-invalid={problem ? true : undefined}
          value={subscriber}
          onChange={(e) => {
            const digits = toSubscriberDigits(e.target.value)
            onChange(digits ? `+380${digits}` : '')
          }}
          onBlur={() => setBlurred(true)}
          placeholder="XX XXX XX XX"
          className="flex-1 min-w-0 px-4 font-gilroy text-[16px] outline-none bg-transparent"
        />
      </div>
      {problem && <p className="mt-2 text-[13px] text-red-600">{problem}</p>}
    </div>
  )
})

export default PhoneInput
