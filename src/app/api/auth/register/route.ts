import { NextResponse } from 'next/server'
import { recipient } from '@/lib/receiptMail'
import { clientIp } from '@/lib/smsCodes'
import { requestRegistration, completeRegistration } from '@/lib/registration'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

export async function POST(request: Request) {
  const error = (message: string, status = 400) => NextResponse.json({ error: message }, { status })
  if (!request.headers.get('content-type')?.startsWith('application/json')) return error('Невірний формат запиту.', 415)
  const body = await request.json().catch(() => null)
  try {
    if (typeof body?.token === 'string') {
      const password = body.password
      if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
        return error('Введіть від 8 до 72 символів. Для довгого пароля з кирилицею використайте менше символів.')
      }
      const id = await completeRegistration(body.token, password)
      if (!id) return error('Посилання вже використане або застаріло. Увійдіть або почніть реєстрацію знову.', 410)
      return NextResponse.json({ success: true })
    }
    if (!body || typeof body !== 'object' || 'password' in body) return error('Оновіть сторінку для реєстрації через email.')
    const email = typeof body.email === 'string' && recipient(body.email).toLowerCase()
    if (!email) return error('Перевірте електронну адресу.')
    await requestRegistration(email, clientIp(request))
    // Same result for existing accounts and throttled requests.
    return NextResponse.json({ checkEmail: true }, { status: 202 })
  } catch {
    return error('Реєстрація тимчасово недоступна. Спробуйте ще раз пізніше.', 503)
  }
}
