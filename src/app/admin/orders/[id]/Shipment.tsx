import { redirect } from 'next/navigation'
import { isAuthed } from '@/lib/adminAuth'
import { getOrderById, type Order } from '@/lib/userStore'
import { attach, refreshShipments, NovaProblem } from '@/lib/nova'
import { processSale } from '@/lib/checkboxQueue'
import { hasFreeShipping } from '@/lib/shipping'

async function submit(id: string, f: FormData) {
  'use server'
  if (!isAuthed()) return
  const o = await getOrderById(id)
  if (!o) return
  let error = ''
  try {
    if (f.get('action') === 'refresh') {
      await refreshShipments(id)
      await processSale(id).catch(()=>console.error('Checkbox pending',id))
    } else if (['create','attach'].includes(String(f.get('action')))) {
      await attach(o,f)
    }
  } catch (e) {
    error = e instanceof NovaProblem ? e.message : 'Немає відповіді. Звірте накладні в кабінеті НП перед повтором.'
  }
  redirect('/admin/orders/'+encodeURIComponent(id)+(error?'?np='+encodeURIComponent(error):'')+'#shipment')
}

export default function Shipment({o, subtotal, error}:{o:Order; subtotal:number; error?:string}) {
  const action = submit.bind(null,o.id)
  const cod = o.payment_method === 'cash_on_delivery' && o.payment_status === 'pending'
  const button = 'rounded-lg bg-[#4348AE] text-white px-4 py-2 font-semibold disabled:opacity-50'
  const input = 'w-full border border-[#DDD] rounded-lg px-2 py-2 bg-white mt-1'
  if (o.shipping_method !== 'nova_poshta') return null
  return <section id="shipment" className="mt-4 p-4 rounded-xl bg-[#F6F6FC] text-[13px] leading-5 space-y-3">
    <h3 className="font-semibold text-[15px]">Нова пошта</h3>
    {error && <p role="alert" className="text-red-800">{error.slice(0,220)}</p>}
    {o.tracking_number ? <>
      <a className="text-[#4348AE] underline font-semibold" target="_blank" rel="noreferrer"
        href={'https://tracking.novaposhta.ua/#/uk/'+o.tracking_number}>ТТН {o.tracking_number} ↗</a>
      <p>{o.np_status}</p>
      <form action={action}><button name="action" value="refresh" className={button}>Оновити статус</button></form>
    </> : ['cancelled','delivered'].includes(o.status) ? <p>Немає прив’язаної ТТН</p> : <>
      <p>Відправка · Лютіж, відділення №1<br/>вул. Визволителів, 64а</p>
      <p>Доставка за рахунок {hasFreeShipping(subtotal) ? 'магазину' : 'одержувача'} · 1 місце<br/>
      Оголошена вартість {Math.ceil(o.total_amount)} ₴<br/>
      {cod ? 'Післяплата '+o.total_amount+' ₴ · комісія одержувача' : 'Без післяплати'}</p>
      {!cod && o.payment_status !== 'paid' ? <p>Для створення ТТН підтвердьте оплату.</p> :
      <details><summary className="cursor-pointer font-semibold text-[#4348AE]">Нова ТТН · ввести габарити</summary>
        <form action={action} className="space-y-3 mt-3">
          <div className="grid grid-cols-2 gap-2">{[['kg','Вага, кг'],['l','Довжина, см'],['w','Ширина, см'],['h','Висота, см']].map(([name,label])=>
            <label key={name}>{label}<input name={name} type="number" required min={name==='kg'?0.01:1} step={name==='kg'?0.01:1} className={input}/></label>)}</div>
          <label className="block"><input required type="checkbox"/> Перевірено адресу, одержувача та суму</label>
          <button name="action" value="create" className={button}>Створити ТТН у Новій пошті</button>
        </form></details>}
      <details><summary className="cursor-pointer text-[#4348AE] font-semibold">Прив’язати наявну ТТН</summary>
        <form action={action} className="space-y-2"><input className={input} name="ttn" required pattern="[0-9]{14}" placeholder="14 цифр" inputMode="numeric"/>
          <button name="action" value="attach" className={button}>Перевірити й прив’язати</button>
        </form></details>
    </>}
  </section>
}
