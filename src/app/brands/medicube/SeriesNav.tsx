'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { lineHref } from '@/data/brandLines'

type Option = { id: string; name: string; count:number }
export default function SeriesNav({ slug, options, selected }: {
  slug: string
  options: Option[]
  selected?: string
}) {
  const router = useRouter()
  useEffect(() => {
    if (selected || slug !== 'medicube') return
    const visitLegacyLink = () => {
      const match = options.find(option => '#' + option.id === window.location.hash)
      if (match) router.replace(lineHref(slug, match.id))
    }
    visitLegacyLink()
    window.addEventListener('hashchange', visitLegacyLink)
    return () => window.removeEventListener('hashchange', visitLegacyLink)
  }, [options, router, selected, slug])

  if (!options.length) return null
  const current = options.find(o => o.id === selected)
  const visible = options.length <= 6 ? options : options.slice(0, current && !options.slice(0,6).includes(current) ? 5 : 6)
  if (current && !visible.includes(current)) visible.push(current)
  const extra = options.filter(o => !visible.includes(o))
  function chip(option:Option) {
    const active = selected === option.id || (!selected && slug !== 'medicube' && option.id === 'all-products')
    return (
      <Link key={option.id} href={lineHref(slug, option.id)} prefetch={false}
        aria-current={active ? 'page' : undefined}
        className={'inline-flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold transition-colors hover:bg-[#373B8A] hover:text-white ' +
          (active ? 'bg-[#4348AE] text-white' : 'bg-white text-[#393D95]')}>
        {option.name} <span className="text-xs tabular-nums opacity-80">{option.count}</span>
      </Link>
    )
  }
  return (
    <nav aria-label="Добірки за лінійками" className="mt-5">
      <p className="mb-2 text-sm font-semibold">Добірки за лінійками</p>
      <div className="flex flex-wrap gap-2">{visible.map(chip)}</div>
      {extra.length > 0 && <details className="mt-2 group">
        <summary className="cursor-pointer py-2 text-sm font-semibold text-[#393D95]">
          <span className="group-open:hidden">Усі добірки ({options.length - 1})</span>
          <span className="hidden group-open:inline">Згорнути</span>
        </summary>
        <div className="mt-1 flex flex-wrap gap-2">{extra.map(chip)}</div>
      </details>}
      {selected && <a href="#all-products" className="mt-2 inline-block py-2 text-sm font-semibold text-[#393D95] underline underline-offset-4">До товарів ↓</a>}
    </nav>
  )
}
