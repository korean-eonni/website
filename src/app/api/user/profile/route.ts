import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getSessionByToken, getUserByEmailOrPhone, updateUser } from '@/lib/userStore'
import { normalizePhone, phoneError } from '@/lib/phone'

export const dynamic = 'force-dynamic'

export async function PATCH(request: Request) {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('session_token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const session = await getSessionByToken(token)
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const firstName = typeof body.firstName === 'string' ? body.firstName.trim().slice(0, 100) : ''
    const lastName = typeof body.lastName === 'string' ? body.lastName.trim().slice(0, 100) : ''
    const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : ''

    // 10.12.2026: номер перевіряємо й зберігаємо в одному форматі, і не даємо
    // вписати номер, який уже має інший акаунт (інакше власник номера не міг увійти).
    let phone: string | null = null
    if (rawPhone) {
      const err = phoneError(rawPhone)
      if (err) return NextResponse.json({ error: err }, { status: 400 })
      phone = normalizePhone(rawPhone)
      const owner = await getUserByEmailOrPhone(phone)
      if (owner && owner.id !== session.user_id) {
        return NextResponse.json(
          { error: 'Цей номер уже використовується в іншому акаунті. Напишіть нам у підтримку, якщо це ваш номер.' },
          { status: 409 },
        )
      }
    }

    const updatedUser = await updateUser(session.user_id, {
      first_name: firstName || null,
      last_name: lastName || null,
      phone,
    })

    if (!updatedUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        first_name: updatedUser.first_name,
        last_name: updatedUser.last_name,
        phone: updatedUser.phone,
      },
    })
  } catch (error: any) {
    console.error('Failed to update profile:', error)
    return NextResponse.json({ error: 'Не вдалося зберегти. Спробуйте ще раз.' }, { status: 500 })
  }
}

