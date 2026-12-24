'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { browserChoices, off, privacySignal } from '@/lib/visitMetrics'
import { setChoices } from '@/lib/privacyClient'

/**
 * Вікно згоди на cookies внизу екрана. Піксель Meta, тег Google і Clarity
 * вмикаються тільки після «Прийняти» (див. StorefrontAnalytics).
 * Вікно показується, доки людина не зробить вибір.
 */
export default function CookieNotice() {
  const path = usePathname()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (privacySignal()) return
    setOpen(!browserChoices())
  }, [])

  if (!open || !path || path.startsWith('/admin')) return null

  function choose(all: boolean) {
    setChoices(all ? { analytics: true, ads: true } : off)
    setOpen(false)
  }

  function settings() {
    setOpen(false)
    document.getElementById('privacy-settings')?.scrollIntoView({ behavior: 'smooth' })
  }

  const btn = 'min-h-11 rounded-xl px-5 py-2.5 text-[15px] font-semibold transition-colors focus-visible:outline-offset-4'

  return (
    <div role="region" aria-label="Cookies"
      className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-[560px] rounded-[22px] bg-white p-5 font-gilroy text-[#232546] shadow-[0_10px_40px_rgba(35,37,70,0.18)] ring-1 ring-[#4348AE]/10 pb-[max(20px,env(safe-area-inset-bottom))]">
      <p className="text-[17px] font-bold uppercase leading-tight tracking-wide">Ми цінуємо вашу конфіденційність</p>
      <p className="mt-2 text-[14px] leading-relaxed">
        Ми використовуємо файли cookie та інші технології, щоб персоналізувати ваш досвід, здійснювати маркетинг
        і збирати аналітичні дані. Дізнатися більше <a href="/privacy-policy" className="underline underline-offset-4">Політика конфіденційності.</a>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => choose(true)} className={btn + ' bg-[#4348AE] text-white hover:bg-[#333989]'}>Прийняти</button>
        <button type="button" onClick={() => choose(false)} className={btn + ' bg-[#EEF0FB] text-[#34398E] hover:bg-[#E2E5F7]'}>Відхилити</button>
      </div>
      <button type="button" onClick={settings}
        className="mt-2 block w-full min-h-10 text-center text-[14px] font-semibold text-[#34398E] underline underline-offset-4 hover:text-black">
        Керуйте налаштуваннями
      </button>
    </div>
  )
}
