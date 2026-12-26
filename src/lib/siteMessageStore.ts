import { sql } from '@vercel/postgres'
import { createHmac } from 'crypto'
import type { SiteMessage } from './siteMessages'

let schema: Promise<void> | undefined
async function createSchema() {
  await sql`CREATE TABLE IF NOT EXISTS site_messages (
    id uuid PRIMARY KEY, name text NOT NULL, phone text NOT NULL, message text NOT NULL,
    sender_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz
  )`
  await sql`CREATE INDEX IF NOT EXISTS site_messages_created ON site_messages (created_at DESC)`
  await sql`CREATE INDEX IF NOT EXISTS site_messages_unread ON site_messages (created_at DESC) WHERE read_at IS NULL`
}

function ready() {
  return schema ??= createSchema().catch(error => { schema = undefined; throw error })
}

export async function receiveMessage(data: Omit<SiteMessage, 'created_at' | 'read_at'>, ip: string) {
  await ready()
  const { id, name, phone, message } = data
  const sender = createHmac('sha256', process.env.ADMIN_SECRET!).update('site-message:' + ip).digest('hex')
  const result = await sql`INSERT INTO site_messages (id, name, phone, message, sender_hash)
    SELECT ${id}::uuid, ${name}, ${phone}, ${message}, ${sender}
    WHERE (SELECT count(*) FROM site_messages WHERE created_at > now() - interval '10 minutes'
           AND (phone = ${phone} OR sender_hash = ${sender})) < 5
    ON CONFLICT (id) DO NOTHING RETURNING id`
  if (result.rows.length) return true
  // Retry after a lost response must not create a duplicate or acknowledge different content.
  const existing = await sql`SELECT 1 FROM site_messages WHERE id = ${id} AND name = ${name}
    AND phone = ${phone} AND message = ${message}`
  return existing.rows.length > 0
}

export async function inbox(page: number) {
  await ready()
  const { rows: [counts] } = await sql`SELECT count(*) FILTER (WHERE read_at IS NULL)::int AS unread,
    count(*)::int AS total FROM site_messages`
  if (!page) return { unread: counts.unread }
  const { rows } = await sql<SiteMessage>`SELECT id, name, phone, message, created_at, read_at
    FROM site_messages ORDER BY (read_at IS NULL) DESC, created_at DESC, id DESC
    LIMIT 30 OFFSET ${(page - 1) * 30}`
  return { unread: counts.unread, pages: Math.ceil(counts.total / 30), messages: rows }
}

export async function markMessageRead(id: string) {
  await ready()
  const result = await sql`UPDATE site_messages SET read_at = COALESCE(read_at, now()) WHERE id = ${id} RETURNING id`
  return result.rows.length > 0
}
