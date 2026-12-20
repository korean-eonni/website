import { sql } from '@vercel/postgres'
import nodemailer from 'nodemailer'
import { saleId } from './checkbox'

// One mailbox, one SMTP envelope recipient. Never accept RFC address lists.
export function recipient(value: string) {
  const email = value.trim()
  if (email.length > 254 || !/^[a-z0-9_+%.-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email) ||
      email.includes('..') || email.startsWith('.') || email.includes('.@') || email.split('@')[0].length > 64) return ''
  return email
}

export function mailbox() {
  const address = process.env.EONNI_MAIL_FROM?.trim() || ''
  return recipient(address) && address.endsWith('@eonni.com.ua') && process.env.EONNI_MAIL_PASSWORD?.trim() ? address : ''
}

export function smtp() {
  if (!mailbox()) throw Error('not configured')
  return nodemailer.createTransport({
    host: 'mail.adm.tools', port: 465, secure: true,
    auth: {user: mailbox(), pass: process.env.EONNI_MAIL_PASSWORD?.trim()},
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000,
    disableFileAccess: true, disableUrlAccess: true,
  })
}

export async function verifyMailbox() {
  return smtp().verify()
}

export async function mailState(id:string) {
  const {rows} = await sql`SELECT destination, state, attempts FROM receipt_mail WHERE order_id=${id}`
  return rows[0]
}

export async function deliverReceipt(id:string) {
  if (!mailbox()) return
  const {rows} = await sql`UPDATE receipt_mail m SET state='sending', attempts=m.attempts+1, next_try=now()+interval '3 minutes'
    FROM eonni_receipts r WHERE m.order_id=${id} AND m.order_id=r.order_id AND r.fiscal_code IS NOT NULL
      AND m.state='queued' AND m.next_try <= now() AND m.attempts < 6
    RETURNING m.destination, m.attempts, r.fiscal_code`
  if (!rows.length) return
  const to = recipient(rows[0].destination)
  const uuid = saleId(id)
  const link = 'https://api.checkbox.ua/api/v1/receipts/' + uuid + '/pdf'
  let sending = false
  try {
    if (!to) throw Error('recipient')
    const response = await fetch(link, {cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)})
    if (!response.ok) throw Error('pdf')
    const pdf = Buffer.from(await response.arrayBuffer())
    if (pdf.length > 5000000 || pdf.subarray(0,5).toString() !== '%PDF-') throw Error('pdf')
    const transport = smtp()
    sending = true
    const result = await transport.sendMail({
      from: {name:'eonni',address:mailbox()}, to:{name:'',address:to},
      messageId:'<receipt.'+uuid+'@eonni.com.ua>',
      subject:'Ваш фіскальний чек · eonni · '+id,
      text:['Дякуємо за замовлення в eonni!', '',
        'Фіскальний чек № '+rows[0].fiscal_code+' за замовленням '+id+' додаємо у PDF.',
        'Відкрити чек у Checkbox: '+link, '', 'Команда eonni', 'https://eonni.com.ua'].join('\n'),
      attachments:[{filename:'eonni-'+uuid+'.pdf',content:pdf,contentType:'application/pdf'}],
    })
    if (!result.accepted.length) throw Error('rejected')
    await sql`UPDATE receipt_mail SET state='sent',sent_at=now() WHERE order_id=${id}`
  } catch (error) {
    const e = error as {code?:string;responseCode?:number}
    // A lost acknowledgement after DATA must not trigger duplicate emails.
    const uncertain = sending && !e.responseCode && !['EAUTH','EDNS','ECONNECTION','EENVELOPE'].includes(e.code || '')
    const state = uncertain ? 'check' : rows[0].attempts >= 6 || !to || Number(e.responseCode)>=500 ? 'failed' : 'queued'
    await sql`UPDATE receipt_mail SET state=${state},next_try=now()+interval '5 minutes' * attempts
      WHERE order_id=${id} AND state='sending'`
  }
}

export async function retryMail() {
  if (!mailbox()) return
  await sql`UPDATE receipt_mail SET state='check' WHERE state='sending' AND next_try<now()`
  const {rows} = await sql`SELECT order_id FROM receipt_mail WHERE state='queued' AND next_try<=now()
    ORDER BY next_try LIMIT 4`
  await Promise.allSettled(rows.map(r=>deliverReceipt(r.order_id)))
}
