import Link from 'next/link'
import { guides } from '@/data/brandGuides'

export function OfficialLinks({ slug }: { slug: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 text-sm leading-relaxed">
      <span className="text-[#535363]">Офіційні джерела</span>
      {guides[slug].sources.map(([label, url]) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="text-[#393D95] underline underline-offset-4 hover:text-black">
          {label} <span aria-hidden>↗</span>
        </a>
      ))}
    </div>
  )
}

export function GuideDetails({ slug }: { slug: string }) {
  const guide = guides[slug]
  return (
    <details className="group rounded-2xl bg-white/90 text-[#222237]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
        Про бренд і засоби <span aria-hidden className="text-xl leading-none text-[#4348AE] group-open:rotate-45">+</span>
      </summary>
      <div className="px-4 pb-5 sm:px-6">
        <div className={'grid gap-5 border-t border-black/10 py-5 ' + (guide.notes.length === 3 ? 'lg:grid-cols-3' : 'md:grid-cols-2')}>
          {guide.notes.map(([title, copy]) => (
            <div key={title}><h2 className="text-lg font-semibold">{title}</h2>
              <p className="mt-2 leading-relaxed text-[#454557]">{copy}</p>
            </div>
          ))}
        </div>
        <OfficialLinks slug={slug} />
        <div className="mt-5 flex flex-wrap gap-4 border-t border-black/10 pt-4 text-sm font-semibold text-[#393D95]">
          <Link href="/authenticity">Як перевірити походження →</Link>
          {['medicube','mediheal','torriden','unove','vt-cosmetics','skinfood'].includes(slug) &&
            <Link href="/care-guide">Порівняти засоби →</Link>}
        </div>
      </div>
    </details>
  )
}

export function BrandSchema({ slug, name, line }: { slug: string; name: string; line?:{ id:string; name:string } }) {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://eonni.com.ua').trim().replace(/\/$/, '')
  const brandUrl = base + '/brands/' + slug
  const url = line ? brandUrl + '?series=' + line.id : brandUrl
  const data = {
    '@context': 'https://schema.org', '@type': 'CollectionPage', url,
    name: name + (line ? ' ' + line.name : '') + ' | eonni', inLanguage: 'uk-UA', description: guides[slug].lead,
    about: { '@type': 'Brand', '@id': brandUrl + '#brand', name },
    citation: guides[slug].sources.map(([, href]) => href),
    breadcrumb: { '@type': 'BreadcrumbList', itemListElement: ['Головна', 'Бренди', name, ...(line ? [line.name] : [])].map((label, i) => ({
      '@type': 'ListItem', position: i+1, name: label, item: [base + '/', base + '/brands', brandUrl, url][i],
    })) },
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
}
