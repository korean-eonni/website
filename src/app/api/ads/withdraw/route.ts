import { sql } from '@vercel/postgres'
import { createHash } from 'node:crypto'

export async function POST(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site' ||
      !request.headers.get('content-type')?.startsWith('application/json') ||
      Number(request.headers.get('content-length')) > 256) return new Response(null,{status:400})
  const key = (await request.json().catch(() => null))?.key
  if (typeof key !== 'string' || !/^[a-f0-9-]{36}$/.test(key)) return new Response(null,{status:400})
  const hash = createHash('sha256').update(key).digest('hex')
  await sql`UPDATE paid_conversions SET state='void', agent=NULL, updated_at=now()
    WHERE withdrawal_hash=${hash} AND state IN ('waiting','retry')`
  return new Response(null,{status:204})
}
