/**
 * Одноразові SMS-коди (реєстрація, відновлення пароля) і захист від підбору
 * пароля та від зайвих SMS (10.12.2026).
 */
import { sql } from '@vercel/postgres'
import { createHash, randomInt } from 'crypto'
import { sendSms } from '@/lib/sms'

export type CodePurpose = 'register' | 'reset'

const CODE_TTL_MIN = 10
const MAX_ATTEMPTS = 5
const RESEND_AFTER_SEC = 60
const MAX_PER_PHONE_HOUR = 5
const MAX_PER_IP_HOUR = 10

/** Код на цей номер щойно надіслано — просто показуємо поле для коду. */
export const CODE_ALREADY_SENT = 'CODE_ALREADY_SENT'

let ready = false
async function ensure() {
  if (ready) return
  await sql`
    CREATE TABLE IF NOT EXISTS sms_codes (
      id SERIAL PRIMARY KEY,
      phone TEXT NOT NULL,
      purpose TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INT NOT NULL DEFAULT 0,
      used BOOLEAN NOT NULL DEFAULT FALSE,
      ip TEXT,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  await sql`
    CREATE TABLE IF NOT EXISTS auth_failures (
      key TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `
  ready = true
}

function hashCode(phone: string, purpose: string, code: string) {
  const salt = process.env.POSTGRES_URL?.slice(-16) || 'eonni'
  return createHash('sha256').update(`${salt}:${phone}:${purpose}:${code}`).digest('hex')
}

export function clientIp(request: Request): string {
  return (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
}

/** Надсилає код. Повертає текст помилки або null. */
export async function sendCode(phone: string, purpose: CodePurpose, ip: string): Promise<string | null> {
  await ensure()
  const { rows: recent } = await sql`
    SELECT
      COUNT(*) FILTER (WHERE phone = ${phone} AND created_at > NOW() - INTERVAL '1 hour')::int AS per_phone,
      COUNT(*) FILTER (WHERE ip = ${ip} AND created_at > NOW() - INTERVAL '1 hour')::int AS per_ip,
      MAX(created_at) FILTER (WHERE phone = ${phone} AND purpose = ${purpose}) AS last_at
    FROM sms_codes
    WHERE created_at > NOW() - INTERVAL '1 hour'
  `
  const r = recent[0] || {}
  if (r.last_at && Date.now() - new Date(r.last_at).getTime() < RESEND_AFTER_SEC * 1000) {
    return CODE_ALREADY_SENT
  }
  if (Number(r.per_phone) >= MAX_PER_PHONE_HOUR || Number(r.per_ip) >= MAX_PER_IP_HOUR) {
    return 'Забагато запитів коду. Спробуйте через годину.'
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const { rows } = await sql`
    INSERT INTO sms_codes (phone, purpose, code_hash, ip, expires_at)
    VALUES (${phone}, ${purpose}, ${hashCode(phone, purpose, code)}, ${ip}, NOW() + (${CODE_TTL_MIN} * INTERVAL '1 minute'))
    RETURNING id
  `
  try {
    await sendSms(phone, `eonni: ваш код ${code}. Нікому його не повідомляйте.`)
  } catch (e) {
    await sql`DELETE FROM sms_codes WHERE id = ${rows[0].id}`
    return e instanceof Error ? e.message : 'Не вдалося надіслати SMS.'
  }
  return null
}

/** Перевіряє код. Повертає текст помилки або null (код правильний і вже використаний). */
export async function checkCode(phone: string, purpose: CodePurpose, code: string): Promise<string | null> {
  await ensure()
  const { rows } = await sql`
    SELECT id, code_hash, attempts FROM sms_codes
    WHERE phone = ${phone} AND purpose = ${purpose} AND used = FALSE AND expires_at > NOW()
    ORDER BY created_at DESC LIMIT 1
  `
  const row = rows[0]
  if (!row) return 'Код недійсний або застарів. Надішліть новий код.'
  if (Number(row.attempts) >= MAX_ATTEMPTS) return 'Забагато невдалих спроб. Надішліть новий код.'
  const clean = String(code || '').replace(/\D/g, '')
  if (hashCode(phone, purpose, clean) !== row.code_hash) {
    await sql`UPDATE sms_codes SET attempts = attempts + 1 WHERE id = ${row.id}`
    return 'Невірний код. Перевірте SMS і спробуйте ще раз.'
  }
  await sql`UPDATE sms_codes SET used = TRUE WHERE id = ${row.id}`
  return null
}

// ---- Захист від підбору пароля ----
// 10.12.2026: блокуємо пару «акаунт + адреса, з якої підбирають», а не весь акаунт —
// інакше будь-хто міг навмисно «заблокувати» чужий акаунт 8 неправильними паролями.
// Загальна межа на акаунт (з усіх адрес) — значно вища, на випадок розподіленого підбору.
const FAIL_WINDOW_MIN = 15
const MAX_FAILS_PER_ACCOUNT_IP = 8
const MAX_FAILS_PER_ACCOUNT = 50
const MAX_FAILS_PER_IP = 40

export async function loginBlocked(accountKey: string, ip: string): Promise<boolean> {
  await ensure()
  const { rows } = await sql`
    SELECT
      COUNT(*) FILTER (WHERE key = ${'acc:' + accountKey + '@' + ip})::int AS accip,
      COUNT(*) FILTER (WHERE key = ${'acc:' + accountKey})::int AS acc,
      COUNT(*) FILTER (WHERE key = ${'ip:' + ip})::int AS ipc
    FROM auth_failures
    WHERE created_at > NOW() - (${FAIL_WINDOW_MIN} * INTERVAL '1 minute')
  `
  return (
    Number(rows[0]?.accip) >= MAX_FAILS_PER_ACCOUNT_IP ||
    Number(rows[0]?.acc) >= MAX_FAILS_PER_ACCOUNT ||
    Number(rows[0]?.ipc) >= MAX_FAILS_PER_IP
  )
}

export async function recordLoginFailure(accountKey: string, ip: string): Promise<void> {
  await ensure()
  await sql`INSERT INTO auth_failures (key) VALUES (${'acc:' + accountKey + '@' + ip}), (${'acc:' + accountKey}), (${'ip:' + ip})`
  // прибираємо старе, щоб таблиця не росла
  await sql`DELETE FROM auth_failures WHERE created_at < NOW() - INTERVAL '1 day'`
}

export async function clearLoginFailures(accountKey: string): Promise<void> {
  await ensure()
  await sql`DELETE FROM auth_failures WHERE key = ${'acc:' + accountKey} OR key LIKE ${'acc:' + accountKey + '@%'}`
}

export const LOGIN_BLOCKED_MESSAGE = `Забагато невдалих спроб входу. Спробуйте через ${FAIL_WINDOW_MIN} хвилин або напишіть нам у підтримку — допоможемо.`
