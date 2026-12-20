'use client'

import { useEffect, useState } from 'react'
import { browserChoices, off, privacySignal, type Choices } from '@/lib/visitMetrics'
import { privacyChange, setChoices } from '@/lib/privacyClient'

const button = 'min-h-11 rounded-xl bg-[#4348AE] hover:bg-[#333989] px-4 py-3 text-[15px] font-semibold text-white focus-visible:outline-offset-4'
const link = 'min-h-10 text-[#34398E] font-semibold underline underline-offset-4 hover:text-black'

export default function PrivacyPanel() {
  const [open, show] = useState(true)
  const [details, expand] = useState(false)
  const [draft, edit] = useState<Choices>(off)
  const [message, notify] = useState('')
  const [blocked, block] = useState(false)
  const [granted, setGranted] = useState<Choices>(off)

  useEffect(() => {
    function sync() {
      const prefs = browserChoices()
      block(privacySignal())
      show(!prefs && !privacySignal())
      expand(false)
      setGranted(prefs || off)
      edit(prefs || off)
    }
    const onStorage = (e: StorageEvent) => { if (e.key === privacyChange || !e.key) sync() }
    sync()
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', sync)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', sync)
    }
  }, [])

  function save(choice: Choices) {
    if (!setChoices(choice)) {
      notify('Браузер не зберіг вибір. Перевір налаштування cookies у браузері.')
      return
    }
    setGranted(choice)
    edit(choice)
    show(false)
    expand(false)
    notify(choice.ads || choice.analytics ? 'Вибір збережено.' : 'Аналітику й вимірювання реклами вимкнено.')
  }

  return <section id="privacy-settings" aria-label="Налаштування приватності"
    className="mt-6 scroll-mt-28 pb-20 md:pb-8 font-gilroy text-[15px] text-[#232546]">
    {open ? <div className="rounded-[22px] bg-white/90 p-5 sm:p-7 ring-1 ring-[#4348AE]/10">
      {(granted.ads || granted.analytics) && <p className="mb-3 text-sm text-[#34398E]">Після відкликання дозволу сторінка оновиться. Якщо заповнюєш форму, спочатку збережи дані.</p>}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
        <div className="max-w-[690px]">
          <h2 className="text-xl font-semibold leading-tight">Твій вибір щодо cookies</h2>
          <p className="mt-2 leading-relaxed">Необхідні cookies допомагають зберігати кошик і оформлювати замовлення.
            З твого дозволу ми також аналізуємо користування сайтом і передаємо Google та Meta дані про покупки,
            щоб дізнатися, яка реклама працює. Купувати можна за будь-якого вибору.</p>
          <a className="inline-block mt-2 text-sm underline underline-offset-4" href="/privacy-policy#section-6">Як ми використовуємо дані</a>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:min-w-[320px]">
          <button type="button" className={button} onClick={() => save({analytics:true,ads:true})}>Дозволити все</button>
          <button type="button" className={button} onClick={() => save(off)}>Відмовитися</button>
          <button type="button" className={link + ' sm:col-span-2'} aria-expanded={details}
            aria-controls="privacy-options" onClick={() => expand(!details)}>{details ? 'Згорнути' : 'Налаштувати окремо'}</button>
        </div>
      </div>
      <div hidden={!details} id="privacy-options" className="mt-4 border-t border-[#4348AE]/15 pt-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="flex gap-3 items-start cursor-pointer">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#4348AE]" checked={draft.analytics}
              onChange={e => edit({...draft, analytics:e.target.checked})} />
            <span><strong className="block mb-1">Аналітика сайту</strong>
              eonni аналізує перегляди та дії в кошику. Microsoft Clarity показує, як люди користуються сайтом, зокрема в записах сеансів.</span>
          </label>
          <label className="flex gap-3 items-start cursor-pointer">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[#4348AE]" checked={draft.ads}
              onChange={e => edit({...draft, ads:e.target.checked})} />
            <span><strong className="block mb-1">Вимірювання реклами</strong>
              Google Ads і Meta отримують дані про переходи, товари й покупки. Google також може зіставляти покупки з рекламою за хешованими контактними даними.</span>
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
          <button type="button" className={button} onClick={() => save(draft)}>Зберегти вибір</button>
          <button type="button" className={link} onClick={() => { show(false); expand(false) }}>Закрити без змін</button>
        </div>
      </div>
    </div> : <div className="text-center">
      {blocked ? <p>Браузер забороняє відстеження. Аналітику та рекламу вимкнено.</p> :
        <button type="button" className={link} onClick={() => {
          edit(browserChoices() || off); show(true); expand(true); notify('')
        }}>Налаштування приватності</button>}
    </div>}
    <p role="status" className="text-center text-sm">{message}</p>
  </section>
}
