import { cookies, headers } from 'next/headers'
import { ADMIN_COOKIE, ADMIN_COOKIE_OPTIONS, checkAdminPassword, makeAdminToken } from '@/lib/adminAuth'
import { clearLoginFailures, loginBlocked, recordLoginFailure } from '@/lib/smsCodes'

/**
 * Вхід в адмінку з захистом від підбору пароля (10.12.2026):
 * після 8 невдалих спроб з однієї адреси — пауза 15 хвилин.
 */
export async function adminLogin(password: string): Promise<'ok' | 'wrong' | 'blocked'> {
  const ip = (headers().get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  if (await loginBlocked('admin', ip)) return 'blocked'
  if (!checkAdminPassword(password)) {
    await recordLoginFailure('admin', ip)
    return 'wrong'
  }
  await clearLoginFailures('admin')
  cookies().set(ADMIN_COOKIE, makeAdminToken(), ADMIN_COOKIE_OPTIONS)
  return 'ok'
}
