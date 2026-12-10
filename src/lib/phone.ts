// Ukrainian phone numbers: +380 + 9 subscriber digits (2-digit operator code + 7 digits).
// Shared by the phone field, the checkout/registration forms and the order API.

/** Mobile operator codes (the digits after +380 / after the leading 0). */
const UA_MOBILE_CODES = new Set([
  '39', '50', '63', '66', '67', '68', '73', '75', '76', '77', '89',
  '91', '92', '93', '94', '95', '96', '97', '98', '99',
])

/**
 * Whatever the customer typed or pasted → the 9 digits after +380.
 * Handles "0671234567", "+38 (067) 123-45-67", "380671234567", "80671234567".
 * The subscriber part can never start with 0, so a leading 0 (the habit of
 * typing "067…") is dropped instead of silently eating the last digit.
 */
export function toSubscriberDigits(raw: string): string {
  const s = (raw || '').trim()
  let d = s.replace(/\D/g, '')
  // "+380…" — завжди наш префікс, навіть поки номер ще не дописаний (поле зберігає
  // "+380" + те, що набрано). Без цього "+3806" читалось як "3806" і цифри плутались.
  if (/^\+\s*3\s*8\s*0/.test(s)) d = d.slice(3)
  else if (d.startsWith('380') && d.length > 9) d = d.slice(3)
  else if (d.startsWith('80') && d.length > 9) d = d.slice(2)
  d = d.replace(/^0+/, '')
  return d.slice(0, 9)
}

/** "+380XXXXXXXXX", or "" when nothing was typed. */
export function normalizePhone(raw: string): string {
  const d = toSubscriberDigits(raw)
  return d ? `+380${d}` : ''
}

/** Human-readable problem with the number, or null when it looks right. */
export function phoneError(raw: string): string | null {
  const d = toSubscriberDigits(raw)
  if (!d) return 'Введіть номер телефону'
  if (d.length < 9) return 'Номер неповний: після +380 має бути 9 цифр, наприклад 67 123 45 67'
  if (!UA_MOBILE_CODES.has(d.slice(0, 2))) {
    return `Схоже, в номері помилка: коду оператора 0${d.slice(0, 2)} не існує. Перевірте, будь ласка, номер`
  }
  return null
}
