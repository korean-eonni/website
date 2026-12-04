import { isGiftIdea } from '@/lib/winterDecor'

/** Позначка «Ідея подарунка» внизу ліворуч на фото товару (набори). */
export default function GiftIdeaTag({ name, className = '' }: { name: string | null | undefined; className?: string }) {
  if (!isGiftIdea(name)) return null
  return (
    <span
      className={`absolute bottom-2 left-2 sm:bottom-3 sm:left-3 z-[4] flex items-center gap-1 sm:gap-1.5 bg-white rounded-full pl-1.5 pr-2 sm:pr-2.5 py-[3px] sm:py-1 text-[10px] sm:text-[11.5px] font-semibold text-[#4348AE] whitespace-nowrap shadow-[0_4px_12px_-4px_rgba(67,72,174,0.5),inset_0_0_0_1px_#E4DEFA] pointer-events-none ${className}`}
    >
      <svg className="w-[13px] h-[13px] sm:w-[15px] sm:h-[15px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        <rect x="3.5" y="9" width="17" height="11.5" rx="2" />
        <path d="M2.5 9h19v-3h-19zM12 6v14.5M12 6C10 2 6 2.5 6.5 5S12 6 12 6zm0 0c2-4 6-3.5 5.5-1S12 6 12 6z" />
      </svg>
      Ідея подарунка
    </span>
  )
}
