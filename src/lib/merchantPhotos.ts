import { createHash } from 'node:crypto'
import type { ProductRecord } from './productStore'
import reviewed from './merchantPhotos.json'

// Only exact images checked on the public product page. An admin replacing an
// image must not inadvertently submit the new file for a different variant.
const selections: Record<string, string[]> = reviewed
export function merchantPhotos(p: ProductRecord): string[] {
  const approved = selections[p.id] ?? []
  const main = p.image_url || p.image_path
  const others = new Set<string>()
  let preferred: string | undefined
  for (let i = 2; i <= 12; i++) {
    const url = p[('image_url_' + i) as keyof ProductRecord]
    if (!url || typeof url !== 'string' || url === main) continue
    const ref = createHash('sha256').update(p.id + '\n' + url).digest('hex').slice(0, 24)
    if (approved.includes('!' + ref)) preferred = url
    else if (approved.includes(ref)) others.add(url)
  }
  const first = preferred || main
  return (first ? [first, ...Array.from(others)] : Array.from(others)).slice(0, 11)
}
