'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

function href(id: string) {
  return '/brands/medicube?series=' + encodeURIComponent(id)
}

export default function SeriesNav({ options, selected }: {
  options: { id: string; name: string }[]
  selected?: string
}) {
  const router = useRouter()

  // Previously shared links used fragment identifiers for the four-card previews.
  useEffect(() => {
    if (selected) return
    const visitLegacyLink = () => {
      const match = options.find(option => '#' + option.id === window.location.hash)
      if (match) router.replace(href(match.id))
    }
    visitLegacyLink()
    window.addEventListener('hashchange', visitLegacyLink)
    return () => window.removeEventListener('hashchange', visitLegacyLink)
  }, [options, router, selected])

  return (
    <nav aria-label="Серії Medicube" className="mt-5 grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
      {options.map(option => (
        <Link key={option.id} href={href(option.id)} prefetch={false}
          aria-current={option.id === selected ? 'page' : undefined}
          className={`rounded-lg py-3 px-1 sm:px-5 text-center font-semibold text-sm sm:text-base transition-colors hover:bg-[#373B8A] hover:text-white ${option.id === (selected ?? 'all-products') ? 'bg-[#4348AE] text-white' : 'bg-white text-[#4348AE]'}`}>
          {option.name} <span aria-hidden="true">↓</span>
        </Link>
      ))}
    </nav>
  )
}
