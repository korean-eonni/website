'use client'

import { useAuth } from '@/contexts/AuthContext'
import EmailRegistration from '@/components/account/EmailRegistration'

export default function RegisterOffer({ email, savings, rate }: { rate: number; email: string; savings: number }) {
  const { user, loading } = useAuth()
  if (loading || user) return null
  return (
    <details className="mt-5 rounded-[16px] bg-[#F5F3FF] ring-1 ring-[#DAD7F5] px-4 text-[#34344E]">
      <summary className="cursor-pointer py-3 text-sm font-semibold text-[#4348AE]">
        −{rate}% на перше замовлення після реєстрації · економія {savings.toFixed(0)} ₴
      </summary>
      <div className="pb-4">
        <p className="text-sm mb-4">Щоб отримати знижку, встановіть пароль за посиланням у листі, увійдіть у кабінет і поверніться до цієї вкладки. Акційні товари й товари з позначкою «Спеціальна ціна» не беруть участі. Зі Skin Test знижка не сумується. Замовити можна й без реєстрації.</p>
        <EmailRegistration initialEmail={email} key={email} onLogin={() => window.open('/account', '_blank', 'noopener,noreferrer')} />
      </div>
    </details>
  )
}
