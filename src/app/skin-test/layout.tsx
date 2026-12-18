import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import type { Metadata } from 'next'

// 15.12.2026: раніше сторінка тесту успадковувала заголовок і canonical головної,
// тож Google вважав її копією головної й не показував у пошуку.
export const metadata: Metadata = {
  title: 'Тест на тип шкіри онлайн — підбір корейського догляду',
  description:
    'Безкоштовний тест на тип шкіри від eonni: 18–19 питань, близько 3 хвилин. Дізнайтеся тип і потреби шкіри та отримайте підібраний корейський догляд зі знижкою 5% або 10%.',
  alternates: { canonical: '/skin-test' },
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Тест на тип шкіри | eonni',
    description: 'Дізнайтеся свій тип шкіри за 3 хвилини й отримайте підібраний догляд зі знижкою 5% або 10%.',
    type: 'website',
    locale: 'uk_UA',
    url: '/skin-test',
  },
}

export default function SkinTestLayout({ children }: { children: React.ReactNode }) {
  return children
}
