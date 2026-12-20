'use client'

import { useAuth } from '@/contexts/AuthContext'
import EmailRegistration from '@/components/account/EmailRegistration'

export default function RegisterOffer({email}: {email: string}) {
  const { user, loading } = useAuth()
  if (loading || user) return null
  return (
    <details className="mt-5 rounded-[16px] bg-[#F5F3FF] ring-1 ring-[#DAD7F5] px-4 text-[#34344E]">
      <summary className="cursor-pointer py-3 text-sm font-semibold text-[#4348AE]">
        Реєстрація за email
      </summary>
      <div className="pb-4">
        <p className="text-sm mb-4">Після встановлення пароля увійдіть у кабінет і поверніться до цієї вкладки. Замовлення можна оформити й без реєстрації.</p>
        <EmailRegistration initialEmail={email} key={email} onLogin={() => window.open('/account', '_blank', 'noopener,noreferrer')} />
      </div>
    </details>
  )
}
