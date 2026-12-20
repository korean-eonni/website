'use client'

import { useEffect, useRef, useState } from 'react'
import { browserChoices, lifetime, off, type Choices } from '@/lib/visitMetrics'
import { clearOptionalData, privacyChange, retryWithdrawals } from '@/lib/privacyClient'
import { usePathname } from 'next/navigation'
import MicrosoftClarity from './MicrosoftClarity'
import GoogleTag from './GoogleTag'
import AdAttributionCapture from './AdAttributionCapture'
import MetaPixel from './MetaPixel'

export default function StorefrontAnalytics() {
  const path = usePathname()
  const [choice, setChoice] = useState<Choices>(off)
  const active = useRef(off)
  useEffect(() => {
    let timer: number
    function update() {
      window.clearTimeout(timer)
      const allowed = browserChoices()
      const next = allowed || off
      const prev = active.current
      const revoking = (prev.ads && !next.ads) || (prev.analytics && !next.analytics)
      if (revoking) {
        const w = window as Window & {
          fbq?: (...args: string[]) => void
          gtag?: (...args: unknown[]) => void
          clarity?: (...args: string[]) => void
        }
        try { if (!next.ads) w.fbq?.('consent', 'revoke') } catch {}
        try { if (!next.analytics) w.clarity?.('consent', 'false') } catch {}
        try { w.gtag?.('consent','update',{
          ad_storage:next.ads ? 'granted' : 'denied', ad_user_data:next.ads ? 'granted' : 'denied',
          ad_personalization:'denied', analytics_storage:next.analytics ? 'granted' : 'denied',
        }) } catch {}
      }
      if (prev.ads && next.ads && next.analytics && !prev.analytics) {
        const w = window as Window & { gtag?: (...args: unknown[]) => void }
        try { w.gtag?.('consent', 'update', { analytics_storage:'granted' }) } catch {}
      }
      clearOptionalData(next)
      // Third-party scripts that have executed cannot be unloaded by React.
      if (revoking) { window.location.reload(); return }
      active.current = next
      setChoice(next)
      if (allowed && (next.ads || next.analytics)) {
        timer = window.setTimeout(update, Math.min(86400000, allowed.time + lifetime * 1000 - Date.now() + 5))
      }
    }
    const sync = (e: StorageEvent) => { if (e.key === privacyChange || !e.key) update() }
    update()
    retryWithdrawals()
    window.addEventListener('online',retryWithdrawals)
    window.addEventListener(privacyChange, update)
    window.addEventListener('pageshow', update)
    window.addEventListener('storage', sync)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('online',retryWithdrawals)
      window.removeEventListener(privacyChange, update)
      window.removeEventListener('pageshow', update)
      window.removeEventListener('storage', sync)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  if (!path || path === '/admin' || path.startsWith('/admin/')) return null
  return <>
    {choice.analytics && <MicrosoftClarity />}
    {choice.ads && <>
      <GoogleTag analytics={choice.analytics} />
      <AdAttributionCapture />
      <MetaPixel />
    </>}
  </>
}
