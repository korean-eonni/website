import { createHmac, timingSafeEqual } from 'node:crypto'

// Only the server can certify which items made up the recommended basic routine.
export function basicProof(ids: string[]) {
  const secret = process.env.ADMIN_SECRET
  if (!secret || ids.length < 2 || ids.length > 3 || new Set(ids).size !== ids.length) return null
  return createHmac('sha256', secret).update('skin-test:basic:v1:' + JSON.stringify([...ids].sort())).digest('hex')
}

export function validBasicProof(ids: string[], proof: unknown) {
  if (typeof proof !== 'string' || !/^[a-f0-9]{64}$/.test(proof)) return false
  const expected = basicProof(ids)
  return !!expected && timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(proof, 'hex'))
}
