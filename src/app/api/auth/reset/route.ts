import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getUserByEmailOrPhone, updatePassword, deleteUserSessions, createSession, mergeGuestCartToUser } from '@/lib/userStore'
import { normalizePhone, phoneError } from '@/lib/phone'
import { SMS_CODES_ENABLED } from '@/lib/smsFeature'
import { sendCode, checkCode, clientIp, CODE_ALREADY_SENT, clearLoginFailures } from '@/lib/smsCodes'
import { sql } from '@vercel/postgres'

export const dynamic = 'force-dynamic'

/**
 * «Забули пароль?» (10.12.2026):
 *  1) { phone } — надсилаємо SMS-код;
 *  2) { phone, code, password } — ставимо новий пароль і входимо.
 */
export async function POST(request: Request) {
  if (!SMS_CODES_ENABLED) {
    return NextResponse.json({ error: 'Відновлення пароля тимчасово недоступне. Напишіть нам у підтримку — допоможемо.' }, { status: 503 })
  }
  try {
    const { phone, code, password } = await request.json()
    const phoneNorm = typeof phone === 'string' ? normalizePhone(phone) : ''
    const problem = phoneNorm ? phoneError(phoneNorm) : 'Вкажіть номер телефону'
    if (problem) return NextResponse.json({ error: problem, field: 'phone' }, { status: 400 })

    const user = await getUserByEmailOrPhone(phoneNorm)
    if (!user) {
      return NextResponse.json({ error: 'Акаунт з таким номером не знайдено. Перевірте номер або зареєструйтеся.', field: 'phone' }, { status: 404 })
    }

    if (!code) {
      const err = await sendCode(phoneNorm, 'reset', clientIp(request))
      if (err && err !== CODE_ALREADY_SENT) return NextResponse.json({ error: err }, { status: 429 })
      return NextResponse.json({ needCode: true })
    }

    if (!password || String(password).length < 6) {
      return NextResponse.json({ error: 'Новий пароль має бути не менше 6 символів', field: 'password' }, { status: 400 })
    }
    const codeErr = await checkCode(phoneNorm, 'reset', String(code))
    if (codeErr) return NextResponse.json({ error: codeErr, field: 'code' }, { status: 400 })

    await updatePassword(user.id, String(password))
    // Код прийшов на цей номер — отже, номер підтверджено.
    await sql`UPDATE users SET phone_verified = TRUE WHERE id = ${user.id}`
    await deleteUserSessions(user.id) // вийти на всіх інших пристроях
    await clearLoginFailures(user.id)

    const session = await createSession(user.id)
    const cookieStore = await cookies()
    cookieStore.set('session_token', session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: new Date(session.expires_at),
      path: '/',
    })
    const guestSession = cookieStore.get('cart_session')?.value
    if (guestSession) {
      try { await mergeGuestCartToUser(guestSession, user.id) } catch { /* ignore */ }
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Password reset error:', error)
    return NextResponse.json({ error: 'Не вдалося змінити пароль. Спробуйте ще раз.' }, { status: 500 })
  }
}
