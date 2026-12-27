import { redirect } from 'next/navigation'

export const metadata = { robots: { index: false } }

/**
 * Посилання з реклами в Instagram. Тепер веде одразу на головну, де перший
 * постер показує подарунок і умови. Мітки реклами (utm, fbclid) зберігаємо.
 */
export default function VitaOffer({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const query = new URLSearchParams({ gift: '1' })
  for (const [key, value] of Object.entries(searchParams)) {
    if (key !== 'gift' && value !== undefined) for (const v of [value].flat()) query.append(key, v)
  }
  redirect('/?' + query)
}
