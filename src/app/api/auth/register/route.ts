import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createUser, getUserByEmail, getUserByEmailOrPhone, createSession, mergeGuestCartToUser } from '@/lib/userStore'
import { normalizePhone, phoneError } from '@/lib/phone'
import { SMS_CODES_ENABLED } from '@/lib/smsFeature'
import { sendCode, checkCode, clientIp, CODE_ALREADY_SENT } from '@/lib/smsCodes'

export const dynamic = 'force-dynamic'

/**
 * Реєстрація з підтвердженням номера (10.12.2026):
 *  1) без `code` — перевіряємо дані й надсилаємо SMS-код → { needCode: true };
 *  2) з `code` — перевіряємо код і створюємо акаунт.
 */
export async function POST(request: Request) {
  try {
    const { email, password, firstName, lastName, phone, code } = await request.json()

    const emailNorm = typeof email === 'string' && email.trim() ? email.trim() : null
    const phoneNorm = typeof phone === 'string' && phone.trim() ? normalizePhone(phone) || null : null
    if (!phoneNorm) {
      return NextResponse.json({ error: 'Вкажіть номер телефону' }, { status: 400 })
    }
    const phoneProblem = phoneError(phoneNorm)
    if (phoneProblem) {
      return NextResponse.json({ error: phoneProblem, field: 'phone' }, { status: 400 })
    }
    if (!password) {
      return NextResponse.json({ error: 'Вкажіть пароль' }, { status: 400 })
    }
    if (emailNorm && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNorm)) {
      return NextResponse.json({ error: 'Невірний формат email' }, { status: 400 })
    }
    if (String(password).length < 6) {
      return NextResponse.json({ error: 'Пароль має бути не менше 6 символів' }, { status: 400 })
    }

    if (emailNorm && (await getUserByEmail(emailNorm))) {
      return NextResponse.json({ error: 'Користувач з таким email вже існує' }, { status: 400 })
    }
    if (await getUserByEmailOrPhone(phoneNorm)) {
      return NextResponse.json({ error: 'Користувач з таким номером телефону вже існує' }, { status: 400 })
    }

    // Поки SMS-коди вимкнено — реєстрація без коду, але номер вважається
    // непідтвердженим (гостьові замовлення на нього в кабінеті не показуються).
    const verify = SMS_CODES_ENABLED
    if (verify && !code) {
      const err = await sendCode(phoneNorm, 'register', clientIp(request))
      if (err && err !== CODE_ALREADY_SENT) return NextResponse.json({ error: err }, { status: 429 })
      return NextResponse.json({ needCode: true })
    }
    if (verify) {
      const codeErr = await checkCode(phoneNorm, 'register', String(code))
      if (codeErr) return NextResponse.json({ error: codeErr, field: 'code' }, { status: 400 })
    }

    const user = await createUser(emailNorm, password, firstName, lastName, phoneNorm, verify)
    const session = await createSession(user.id)

    const cookieStore = await cookies()
    cookieStore.set('session_token', session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: new Date(session.expires_at),
      path: '/',
    })

    // Кошик, зібраний до входу, переїжджає в профіль.
    const guestSession = cookieStore.get('cart_session')?.value
    if (guestSession) {
      try {
        await mergeGuestCartToUser(guestSession, user.id)
      } catch (mergeError) {
        console.error('Guest cart merge failed:', mergeError)
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        phone: user.phone,
      },
    })
  } catch (error: any) {
    console.error('Registration error:', error)
    return NextResponse.json({ error: 'Помилка реєстрації. Спробуйте ще раз.' }, { status: 500 })
  }
}
