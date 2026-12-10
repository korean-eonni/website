'use client'
import { useState } from 'react'

export default function CopyAll({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setDone(true)
          setTimeout(() => setDone(false), 2000)
        } catch { /* ignore */ }
      }}
      className="h-10 px-4 inline-flex items-center rounded-lg bg-[#4348AE] text-white uppercase text-[14px] hover:bg-[#373B8A] transition-colors"
    >
      {done ? 'Скопійовано' : label}
    </button>
  )
}
