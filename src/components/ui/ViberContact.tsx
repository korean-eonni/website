// Use the public business ID so the owner's phone number stays out of the site.
export const VIBER_URL = 'https://connect.viber.com/uk/business/286fe67c-0156-11f2-b77e-4a0300785d1b'

export function ViberIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6.5 18.5C3 17.5 2 15.3 2 10.7 2 4.4 4.3 2 12 2s10 2.4 10 8.7-2.3 8.6-10 8.6h-1.5l-4 3.2z" />
      <path d="M12.6 5.4a5.8 5.8 0 0 1 5.8 5.8m-5.8-3a3 3 0 0 1 3 3" />
      <path fill="currentColor" stroke="none" d="M7.2 6.1c.5-.4 1.1-.4 1.5.1l1.7 2.1c.4.5.3 1-.1 1.4l-.8.7a7.5 7.5 0 0 0 3.5 3.5l.7-.8c.4-.4.9-.5 1.4-.1l2 1.5c.6.5.6 1.1.1 1.7-1 1.1-2.2 1.4-3.8.7a14.6 14.6 0 0 1-7-7c-.7-1.5-.4-2.8.8-3.8Z" />
    </svg>
  )
}

export function ViberContact({ className }: { className: string }) {
  return (
    <a href={VIBER_URL} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-2 transition-colors ${className}`}>
      <ViberIcon />
      Написати у Viber
    </a>
  )
}
