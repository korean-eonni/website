import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getUserByEmailOrPhone, verifyPassword, createSession, mergeGuestCartToUser } from '@/lib/userStore'
import { loginBlocked, recordLoginFailure, clearLoginFailures, clientIp, LOGIN_BLOCKED_MESSAGE } from '@/lib/smsCodes'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    // The field is still called `email` for compatibility, but it now accepts an
    // email OR a phone number — customers remember their phone far more reliably.
    const identifier = String(body.identifier ?? body.email ?? '').trim()
    const password = body.password

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Вкажіть email або номер телефону та пароль' },
        { status: 400 }
      )
    }

    const user = await getUserByEmailOrPhone(identifier)
    // Same message whether the account doesn't exist or the password is wrong, so
    // the form can't be used to discover which numbers are registered.
    const WRONG = 'Невірний email/телефон або пароль'
    // Захист від підбору пароля (10.12.2026): після кількох невдалих спроб — пауза.
    const ip = clientIp(request)
    const accountKey = user ? user.id : identifier.toLowerCase().replace(/\s/g, '')
    if (await loginBlocked(accountKey, ip)) {
      return NextResponse.json({ error: LOGIN_BLOCKED_MESSAGE }, { status: 429 })
    }
    if (!user) {
      await recordLoginFailure(accountKey, ip)
      return NextResponse.json({ error: WRONG }, { status: 401 })
    }

    const isValid = await verifyPassword(user, password)
    if (!isValid) {
      await recordLoginFailure(accountKey, ip)
      return NextResponse.json({ error: WRONG }, { status: 401 })
    }
    await clearLoginFailures(accountKey)

    // Create session
    const session = await createSession(user.id)

    // Set cookie
    const cookieStore = await cookies()
    cookieStore.set('session_token', session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: new Date(session.expires_at),
      path: '/',
    })

    // Кошик, зібраний до входу, переїжджає в профіль — інакше покупець
    // втрачав його рівно тоді, коли реєструвався заради знижки. Помилка
    // тут не має завалити вхід, тому лише пишемо в лог.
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
    console.error('Login error:', error)
    return NextResponse.json({ error: 'Помилка входу. Спробуйте ще раз.' }, { status: 500 })
  }
}

