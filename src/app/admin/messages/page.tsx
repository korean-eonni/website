import { redirect } from 'next/navigation'
import { isAuthed } from '@/lib/adminAuth'
import MessageInbox from '@/components/admin/MessageInbox'

export const dynamic = 'force-dynamic'

export default function MessagesPage() {
  if (!isAuthed()) redirect('/admin')
  return (
    <main className="min-h-screen bg-[#F8F7FB] px-4 py-8 text-black">
      <div className="max-w-[900px] mx-auto">
        <nav className="flex gap-6 mb-5 text-[#4348AE]">
          <a href="/admin">← Адмінпанель</a>
          <a href="/admin/orders">Замовлення</a>
        </nav>
        <MessageInbox />
      </div>
    </main>
  )
}
