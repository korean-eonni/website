import { sql } from '@vercel/postgres'
import { isAuthed } from '@/lib/adminAuth'
import { redirect } from 'next/navigation'
import { deliverReceipt,mailState,recipient } from '@/lib/receiptMail'
import { ensureUserSchema } from '@/lib/userStore'

async function send(id:string, form:FormData) {
  'use server'
  if (!isAuthed()) redirect('/admin')
  await ensureUserSchema()
  const address = recipient(String(form.get('destination')||''))
  if (!address || !form.has('confirm')) redirect('/admin/orders/'+encodeURIComponent(id)+'?mail=invalid')
  await sql`INSERT INTO receipt_contacts(order_id,destination)
    SELECT o.id,${address} FROM orders o WHERE o.id=${id} AND coalesce(o.email,'')=''
    AND NOT EXISTS(SELECT 1 FROM receipt_mail WHERE order_id=o.id)
    ON CONFLICT (order_id) DO UPDATE SET destination=excluded.destination`
  const updated = await sql`UPDATE receipt_mail SET destination=${address},state='queued',next_try=now(),attempts=0
    WHERE order_id=${id} AND state IN ('missing','failed','check') RETURNING order_id`
  if (updated.rows.length) await deliverReceipt(id)
  redirect('/admin/orders/'+encodeURIComponent(id))
}

export default async function ReceiptMail({id,email,invalid}:{id:string;email:string;invalid:boolean}) {
  const row = await mailState(id)
  const extra = !row && !email ? (await sql`SELECT destination FROM receipt_contacts WHERE order_id=${id}`).rows[0]?.destination : ''
  const labels:Record<string,string>={sent:'Лист прийнято SMTP',queued:'Лист у черзі',sending:'Надсилається',
    missing:'Немає адреси для чека',check:'Перевірте, чи лист уже надійшов',failed:'Не вдалося надіслати'}
  return <div className="text-[13px] py-2 break-words">
    <a className="text-[#4348AE] underline" href="/admin/mail">Пошта</a> · {row ? labels[row.state] : 'Чек ще не видано'}
    <p>{row?.destination || email || extra || 'Email не вказано'}</p>
    {!row && !email && <form action={send.bind(null,id)} className="space-y-2 mt-2">
      {invalid && <p role="alert">Перевірте адресу.</p>}
      <input type="email" aria-label="Email для чека" name="destination" defaultValue={extra || ''} required
        className="w-full rounded-lg border p-2" placeholder="Email для чека"/>
      <label className="block"><input type="checkbox" name="confirm" required/> Адресу покупця перевірено</label>
      <button className="text-[#4348AE] font-semibold">Зберегти email для чека</button>
    </form>}
    {row && ['missing','failed','check'].includes(row.state) && <form action={send.bind(null,id)} className="space-y-2 mt-2">
      {invalid && <p role="alert">Перевірте email та підтвердіть адресу.</p>}
      <input aria-label="Email для чека" name="destination" type="email" required defaultValue={row.destination || email}
        className="w-full rounded-lg p-2 border" placeholder="Email для чека"/>
      <label className="block"><input name="confirm" type="checkbox" required/> Адресу покупця перевірено, лист ще не отримано</label>
      <button className="text-[#4348AE] font-semibold">Надіслати наявний чек</button>
    </form>}
  </div>
}
