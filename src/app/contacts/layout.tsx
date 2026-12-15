import { DEFAULT_OG_IMAGES } from '@/lib/ogDefault'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  alternates: { canonical: '/contacts' },
  title: { absolute: 'Контакти | eonni — Корейська косметика' },
  description:
    "Зв'яжіться з eonni: телефон +380938939311, email eonnisupport@gmail.com, Instagram @eonni.korean.cosmetics. Працюємо щодня з 12:00 до 23:00. Київ, вул. Левка Лук'яненка, 21.",
  keywords: 'контакти eonni, корейська косметика Київ, телефон, email, Instagram',
  openGraph: {
    images: DEFAULT_OG_IMAGES,
    title: 'Контакти | eonni — Корейська косметика',
    description: 'Зв\'яжіться з нами: телефон, email, соціальні мережі. Працюємо щодня з 12:00 до 23:00.',
    type: 'website',
    locale: 'uk_UA',
  },
}

export default function ContactsLayout({ children }: { children: React.ReactNode }) {
  return children
}
