/**
 * Відправка SMS через TurboSMS (HTTP API, 10.12.2026).
 * Ключ і підпис відправника — у змінних середовища Vercel:
 *   TURBOSMS_TOKEN  — ключ з кабінету TurboSMS (Шлюз (API) → HTTP API)
 *   TURBOSMS_SENDER — підпис відправника (альфа-імʼя), за замовчуванням «eonni»
 */
const API = 'https://api.turbosms.ua/message/send.json'

export class SmsError extends Error {}

export async function sendSms(phone: string, text: string): Promise<void> {
  const token = process.env.TURBOSMS_TOKEN
  const digits = phone.replace(/\D/g, '')
  if (!token) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[sms:dev] ${digits}: ${text}`)
      return
    }
    throw new SmsError('SMS тимчасово недоступні. Спробуйте пізніше або напишіть нам у підтримку.')
  }
  const res = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      recipients: [digits],
      sms: { sender: process.env.TURBOSMS_SENDER || 'eonni', text },
    }),
  })
  const data = await res.json().catch(() => null)
  const code = Number(data?.response_code)
  // 0 / 8xx — повідомлення прийняте TurboSMS
  if (!res.ok || !(code === 0 || (code >= 800 && code < 900))) {
    console.error('TurboSMS error:', res.status, JSON.stringify(data))
    throw new SmsError('Не вдалося надіслати SMS. Перевірте номер або спробуйте пізніше.')
  }
  const per = Array.isArray(data?.response_result) ? data.response_result[0] : null
  const perCode = per ? Number(per.response_code) : 0
  if (per && !(perCode === 0 || (perCode >= 800 && perCode < 900))) {
    console.error('TurboSMS recipient error:', JSON.stringify(per))
    throw new SmsError('Не вдалося надіслати SMS на цей номер. Перевірте номер.')
  }
}
