import { randomBytes, createHash, randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { sql } from '@vercel/postgres'
import { mailbox, smtp } from './receiptMail'
import { ensureUserSchema } from './userStore'

const digest = (value: string) => createHash('sha256').update(value).digest('hex')

async function ensureLinks() {
  await ensureUserSchema()
  await sql`CREATE TABLE IF NOT EXISTS registration_links (
    token_hash text PRIMARY KEY, email text NOT NULL, source_hash text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`
}

export async function requestRegistration(email: string, ip: string) {
  await ensureLinks()
  const token = randomBytes(32).toString('hex')
  const tokenHash = digest(token)
  const source = digest('signup:' + ip)
  await sql`DELETE FROM registration_links WHERE created_at < now() - interval '1 hour'`
  // One address per minute, with hourly limits per address and source.
  const { rows } = await sql`
    INSERT INTO registration_links (token_hash,email,source_hash)
    SELECT ${tokenHash},${email},${source}
    WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = ${email})
      AND NOT EXISTS (SELECT 1 FROM registration_links WHERE email=${email}
        AND created_at > now() - interval '1 minute')
      AND (SELECT count(*) FROM registration_links WHERE email=${email}) < 5
      AND (SELECT count(*) FROM registration_links WHERE source_hash=${source}) < 15
    RETURNING 1`
  if (!rows.length) return
  const link = 'https://eonni.com.ua/account/activate#' + token
  const subject = 'Встановіть пароль для акаунта eonni'
  const note = 'Посилання діє 30 хвилин. Якщо ви не реєструвалися на eonni.com.ua, просто проігноруйте цей лист.'
  try {
    const result = await smtp().sendMail({
      from: { name: 'eonni', address: mailbox() }, to: { name: '', address: email },
      subject,
      text: ['Вітаємо в eonni!', 'Щоб завершити реєстрацію, встановіть пароль за посиланням', link, note].join('\n\n'),
      html: `<div lang="uk" style="font:16px/1.6 Arial,sans-serif;color:#242344;max-width:480px;margin:auto;padding:24px">
        <h1 style="color:#4348AE;font-size:26px">Вітаємо в eonni!</h1>
        <p>Підтвердьте свою електронну адресу та створіть пароль для входу в особистий кабінет.</p>
        <p style="margin:30px 0"><a href="${link}" style="background:#4348AE;color:white;padding:14px 20px;border-radius:12px;text-decoration:none">Встановити пароль</a></p>
        <p style="font-size:14px">${note}</p></div>`,
    })
    if (!result.accepted.length) throw Error('Mail not accepted')
  } catch (error) {
    // An undelivered message cannot complete signup. Allow a new attempt.
    await sql`DELETE FROM registration_links WHERE token_hash=${tokenHash}`
    throw error
  }
}

export async function completeRegistration(token: string, password: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null
  await ensureLinks()
  const hash = digest(token)
  const valid = await sql`SELECT 1 FROM registration_links WHERE token_hash=${hash}
    AND created_at > now() - interval '30 minutes'`
  if (!valid.rows.length) return null
  const passwordHash = await bcrypt.hash(password, 10)
  const now = new Date().toISOString()
  // A single use, even with simultaneous submissions. Never reset an existing password.
  const result = await sql`
    WITH claim AS (
      DELETE FROM registration_links WHERE token_hash=${hash}
        AND created_at > now() - interval '30 minutes' RETURNING email
    )
    INSERT INTO users (id, email, password_hash, phone_verified, created_at, updated_at)
    SELECT ${randomUUID()}, claim.email, ${passwordHash}, false, ${now}, ${now} FROM claim
    WHERE NOT EXISTS (SELECT 1 FROM users WHERE lower(users.email)=claim.email)
    ON CONFLICT (email) DO NOTHING RETURNING id`
  return result.rows[0]?.id as string | undefined
}
