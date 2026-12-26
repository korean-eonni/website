'use client'
import { usePathname } from 'next/navigation'

import { useState, useEffect, useRef } from 'react'
import Magnetic from '@/components/ui/Magnetic'
import { MessageDialog } from '@/components/SiteMessageForm'
import { VIBER_URL, ViberIcon } from '@/components/ui/ViberContact'

// Distance to lift the FAB when the floating capsule is docked at the bottom of
// the viewport (mobile drag). Keeps the chat icon visible above the capsule.
const FAB_LIFT_PX = 132

const contactOptions = [
  {
    label: 'Telegram',
    href: 'https://t.me/Eonni_KC',
    color: '#229ED9',
    icon: (
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
        <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
      </svg>
    ),
  },
  {
    label: 'Viber',
    href: VIBER_URL,
    color: '#6555C8',
    icon: <ViberIcon />,
  },
]

export default function SupportFAB() {
  const path = usePathname()
  const [open, setOpen] = useState(false)
  const [writing, setWriting] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const [capsuleAtBottom, setCapsuleAtBottom] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Listen for capsule dock events fired by Header — when the user drags the
  // capsule to the bottom on mobile, lift the FAB above it so it stays tappable.
  useEffect(() => {
    const onDock = (e: Event) => {
      const detail = (e as CustomEvent<{ atBottom: boolean }>).detail
      setCapsuleAtBottom(!!detail?.atBottom)
    }
    document.addEventListener('capsule-dock', onDock)
    return () => document.removeEventListener('capsule-dock', onDock)
  }, [])

  if (path === '/checkout' || path.startsWith('/admin')) return null
  return (
    <>
    <div
      ref={ref}
      data-shop-support className="fixed right-6 z-[70] flex flex-col-reverse items-end gap-3 transition-[bottom] duration-500 ease-out"
      style={{ bottom: `calc(${capsuleAtBottom ? FAB_LIFT_PX : 24}px + var(--buy-height, 0px))` }}
    >
      {/* Main toggle button */}
      <Magnetic strength={12}>
        <button
          ref={toggle}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className={`w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${
            open
              ? 'bg-[#333] text-white rotate-45'
              : 'bg-[#4348AE] text-white hover:bg-[#373B8A] animate-pulse-slow'
          }`}
          aria-label="Підтримка"
        >
          {open ? (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M12 5v14M5 12h14" strokeLinecap="round"/>
            </svg>
          ) : (
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          )}
        </button>
      </Magnetic>

      {/* Contact options */}
      {open && (
        <div className="flex flex-col gap-2 mb-1">
          {contactOptions.map((opt, i) => (
            <a
              key={opt.label}
              href={opt.href}
              target={opt.href.startsWith('http') ? '_blank' : undefined}
              rel={opt.href.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="flex items-center gap-3 pl-4 pr-5 py-2.5 rounded-full bg-[#E2F9FF] shadow-md border border-[#E5E5E5] hover:shadow-lg transition-all duration-200 group"
              style={{ animationDelay: `${i * 60}ms` }}
              onClick={() => setOpen(false)}
            >
              <span
                className="w-9 h-9 rounded-full flex items-center justify-center text-white flex-shrink-0"
                style={{ backgroundColor: opt.color }}
              >
                {opt.icon}
              </span>
              <span className="text-[14px] font-medium text-black whitespace-nowrap group-hover:text-[#4348AE] transition-colors">
                {opt.label}
              </span>
            </a>
          ))}
          <button type="button" aria-haspopup="dialog" onClick={() => { setOpen(false); setWriting(true) }}
            className="flex items-center gap-3 pl-4 pr-5 py-2.5 rounded-full bg-[#E2F9FF] shadow-md border border-[#E5E5E5] hover:shadow-lg transition-all duration-200 group">
            <span className="w-9 h-9 rounded-full flex items-center justify-center bg-[#4348AE] text-white shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                <rect x="2" y="5" width="20" height="14" rx="3" /><path d="m3 7 9 6 9-6" />
              </svg>
            </span>
            <span className="text-[14px] font-medium text-black whitespace-nowrap group-hover:text-[#4348AE]">Написати на сайт</span>
          </button>
        </div>
      )}
    </div>
    {writing && <MessageDialog close={() => {
      setWriting(false)
      requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }))
    }} />}
    </>
  )
}
