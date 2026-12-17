import { sql } from '@vercel/postgres'
import { redirect } from 'next/navigation'
import { isAuthed } from '@/lib/adminAuth'
import { ensureUserSchema } from '@/lib/userStore'
import { mailbox, verifyMailbox } from '@/lib/receiptMail'
import { checkboxEnabled } from '@/lib/checkbox'

export const dynamic = 'force-dynamic'

async function verify() {
  'use server'
  if (!isAuthed()) redirect('/admin')
  const ok = await verifyMailbox().catch(()=>false)
  redirect('/admin/mail?test='+(ok?'ok':'error'))
}

export default async function AdminMail({searchParams}:{searchParams:{test?:string}}) {
  if (!isAuthed()) redirect('/admin')
  await ensureUserSchema()
  const {rows} = await sql`SELECT order_id,destination,state,sent_at FROM receipt_mail
    ORDER BY coalesce(sent_at,next_try) DESC LIMIT 100`
  const states:Record<string,string> = {sent:'Прийнято SMTP',queued:'У черзі',sending:'Надсилається',
    missing:'Немає адреси',check:'Звірте відправлення',failed:'Помилка'}
  return <main className="min-h-screen bg-[#F8F7FB] px-4 py-10">
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex gap-5 text-[#4348AE] text-sm"><a href="/admin">← Адмінка</a><a href="/admin/orders">Замовлення</a></div>
      <h1 className="text-3xl font-semibold">Пошта магазину</h1>
      <section className="rounded-2xl bg-white border p-6 space-y-3">
        <p className="text-xl font-semibold">{mailbox() || 'Скриньку не налаштовано'}</p>
        <p className="text-sm text-gray-600">mail.adm.tools · SMTP 465 · TLS</p>
        <div className="flex flex-wrap gap-4 items-center">
          <form action={verify}><button disabled={!mailbox()} className="rounded-xl px-4 py-3 bg-[#4348AE] text-white disabled:opacity-40">Перевірити з’єднання</button></form>
          <a target="_blank" rel="noreferrer" href="https://webmail.online/auth/?lang=uk" className="text-[#4348AE] underline">Відкрити вебпошту ↗</a>
        </div>
        {searchParams.test && <p role="status">{searchParams.test==='ok'?'SMTP підтвердив вхід. Тестовий лист не надсилався.':'З’єднання не підтверджено. Перевірте налаштування SMTP.'}</p>}
      </section>
      <section className="rounded-2xl bg-white border p-6 space-y-3">
        <h2 className="font-semibold text-xl">Фіскальні чеки</h2>
        {!checkboxEnabled() && <p className="rounded-xl p-3 bg-amber-50 text-amber-900">Автоматичну видачу чеків у Checkbox вимкнено.</p>}
        <p className="text-sm text-gray-600">Після фіскалізації покупець отримує PDF і посилання на чек за адресою із замовлення. Статус «Прийнято SMTP» означає, що сервер прийняв лист для відправлення.</p>
        {!rows.length && <p className="py-5 text-gray-500">Відправлень ще немає.</p>}
        {rows.map(r=><a href={'/admin/orders/'+encodeURIComponent(r.order_id)} key={r.order_id}
          className="flex flex-wrap gap-3 justify-between py-3 border-t text-sm">
          <span className="text-[#4348AE] font-semibold">{r.order_id}</span>
          <span className="break-all">{r.destination || '—'}</span><span>{states[r.state]}</span>
          {r.sent_at && <span>{new Date(r.sent_at).toLocaleString('uk-UA',{timeZone:'Europe/Kyiv'})}</span>}
        </a>)}
      </section>
    </div>
  </main>
}
