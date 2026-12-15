'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { captureAdAttributionFromUrl } from '@/lib/adAttribution'
import { captureVisitSource } from '@/lib/visitSource'

/** Remembers the Google Ads click (gclid / utm_*) and where the visitor came from, for order attribution. */
export default function AdAttributionCapture() {
  const pathname = usePathname()
  useEffect(() => {
    captureAdAttributionFromUrl()
    captureVisitSource()
  }, [pathname])
  return null
}
