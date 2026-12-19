'use client'

import { usePathname } from 'next/navigation'
import MicrosoftClarity from './MicrosoftClarity'
import GoogleTag from './GoogleTag'
import AdAttributionCapture from './AdAttributionCapture'
import MetaPixel from './MetaPixel'

export default function StorefrontAnalytics() {
  const path = usePathname()
  if (!path || path === '/admin' || path.startsWith('/admin/')) return null
  return <>
    <MicrosoftClarity />
    <GoogleTag />
    <AdAttributionCapture />
    <MetaPixel />
  </>
}
