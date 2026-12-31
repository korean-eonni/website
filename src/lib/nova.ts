import { sql } from '@vercel/postgres'
import { getOrderItems, type Order } from './userStore'
import { hasFreeShipping } from './shipping'
import { checkboxEnabled } from './checkbox'
import { events, parcel, type Tracking } from './npEvents'

export class NovaProblem extends Error {}
const senderCity = 'dee91f56-d5ed-11e3-95eb-0050568046cd'
const warehouse = '9098cc3b-c62b-11e8-ad0d-005056b24375'
const phone = (s: string) => '38' + String(s).replace(/\D/g,'').slice(-10)
const valid = (s: string) => /^\d{14}$/.test(s)
type Row = Record<string, string>
async function call(modelName: string, calledMethod: string, methodProperties: object): Promise<Row[]> {
  const apiKey = process.env.EONNI_NP_KEY?.trim()
  if (!apiKey) throw new NovaProblem('Ключ Нової пошти не налаштовано')
  const request = () => fetch('https://api.novaposhta.ua/v2.0/json/', {
    method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8500),
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ apiKey, modelName, calledMethod, methodProperties }),
  })
  // Only retry lookups. A timed-out write may already have succeeded.
  const res = await request().catch(error => {
    if (calledMethod === 'save') throw error
    return request()
  })
  if (!res.ok) throw Error('transport')
  const data = await res.json()
  if (data.success !== true || !Array.isArray(data.data)) {
    const message = String(data.errors?.[0] || 'Перевірте реквізити').replace(/[a-f0-9]{32}/gi,'…').slice(0,140)
    throw new NovaProblem('Нова пошта · ' + message)
  }
  return data.data
}

async function sender() {
  const data = JSON.parse(process.env.EONNI_NP_SENDER?.trim() || '{}')
  const { Sender, ContactSender, SendersPhone } = data
  if (!/^\d{12}$/.test(SendersPhone) || Sender?.length !== 36 || ContactSender?.length !== 36) {
    throw new NovaProblem('Перевірте контакт відправника')
  }
  return { Sender, ContactSender, SendersPhone, CitySender:senderCity, SenderAddress:warehouse }
}

export async function verifySender() {
  const from = await sender()
  const [contacts, points] = await Promise.all([
    call('Counterparty','getCounterpartyContactPersons',{Ref:from.Sender}),
    call('Address','getWarehouses',{CityRef:senderCity,WarehouseId:'1'}),
  ])
  return {
    contact: contacts.some(c => c.Ref === from.ContactSender && phone(c.Phones) === from.SendersPhone),
    lyutizh: points.some(p => p.Ref === warehouse && String(p.Number) === '1'),
  }
}

async function destination(o: Order) {
  const stored = JSON.parse(o.np_destination || '{}')
  const label = o.shipping_warehouse || ''
  const number = label.match(/№\s*(\d+)/)?.[1]
  if (!o.shipping_city) throw new NovaProblem('Відсутнє місто отримувача')
  const results = await call('Address','searchSettlements',{CityName:o.shipping_city,Limit:20})
  const addresses = (results[0]?.Addresses as unknown as Row[]) || []
  const matches = addresses.filter(a => a.Present === o.shipping_city && (!stored.city || a.DeliveryCity === stored.city))
  if (matches.length !== 1) throw new NovaProblem('Не вдалося однозначно підтвердити місто в НП')
  const city = matches[0].DeliveryCity
  if (!label && o.shipping_address) {
    const parts = o.shipping_address.match(/^(.+), буд\. ([^,]+)(?:, кв\. (.+))?$/)
    if (!parts) throw new NovaProblem('Звірте адресу одержувача')
    const norm = (s:string) => s.toLowerCase().replace(/[.’ʼ']/g,'').replace(/\s+/g,' ').trim()
    const name = parts[1].replace(/^(вул\.?|вулиця|просп\.?|пров\.?|бульв\.?)\s+/i,'')
    const street = (await call('Address','getStreet',{CityRef:city, FindByString:name})).filter(s=>
      [s.Description,s.StreetsType+' '+s.Description,'вулиця '+s.Description].some(v=>norm(v)===norm(parts[1]) &&
        (!v.startsWith('вулиця ') || norm(s.StreetsType)==='вул')))
    if (street.length !== 1 || !street[0].Ref) throw new NovaProblem('Неоднозначна вулиця. Оформіть ТТН в НП і прив’яжіть її тут.')
    return {city, locker:false, point:'', door:{StreetRef:street[0].Ref, BuildingNumber:parts[2].trim(), Flat:parts[3]?.trim() || ''}}
  }
  if (!number) throw new NovaProblem('Не визначено відділення')
  const points = await call('Address','getWarehouses',{CityRef:city,WarehouseId:number})
  const locker = /поштомат/i.test(label)
  const pts = points.filter(w => w.CityRef === city && String(w.Number) === number && w.WarehouseStatus === 'Working'
    && (w.CategoryOfWarehouse === 'Postomat') === locker && (!stored.point || stored.point === w.Ref))
  if (pts.length !== 1) throw new NovaProblem('НП не підтвердила відділення або поштомат. Звірте адресу.')
  return { city, point: pts[0].Ref, locker }
}

async function makeDocument(o: Order, f: FormData) {
  const cod = o.payment_method === 'cash_on_delivery' && o.payment_status === 'pending'
  if (o.payment_status !== 'paid' && !cod) throw new NovaProblem('Спочатку підтвердьте оплату')
  const [from, to, items] = await Promise.all([sender(), destination(o), getOrderItems(o.id)])
  const seat = parcel(Number(f.get('kg')), Number(f.get('w')), Number(f.get('l')), Number(f.get('h')), to.locker)
  if (!seat) throw new NovaProblem('Перевірте вагу й габарити посилки')
  const total = Number(o.total_amount)
  if (!(total > 0) || !items.length || (cod && !Number.isInteger(total))) throw new NovaProblem('Звірте суму замовлення')
  const free = hasFreeShipping(items.reduce((n,i)=>n + i.price*i.quantity,0))
  const person = (await call('Counterparty','save',{FirstName:o.first_name.trim(), LastName:o.last_name.trim(),
    MiddleName:'',Phone:phone(o.phone),CounterpartyType:'PrivatePerson',CounterpartyProperty:'Recipient'}))[0]
  const contact = (person?.ContactPerson as unknown as {data:Row[]})?.data?.[0]?.Ref
  if (!person?.Ref || !contact) throw new NovaProblem('Не вдалося підтвердити отримувача')
  const address = to.door ? (await call('Address','save',{CounterpartyRef:person.Ref,...to.door}))[0]?.Ref : to.point
  if (!address) throw new NovaProblem('Адресу не підтверджено')
  return { ...from, CityRecipient:to.city, RecipientAddress:address, Recipient:person.Ref,
    ContactRecipient:contact, RecipientsPhone:phone(o.phone), ServiceType:to.door?'WarehouseDoors':'WarehouseWarehouse',
    DateTime:new Intl.DateTimeFormat('uk-UA',{timeZone:'Europe/Kyiv',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date()),
    CargoType:'Parcel', Weight:seat.weight, SeatsAmount:'1', OptionsSeat:[seat], Description:'Косметика',
    Cost:String(Math.ceil(total)), PayerType:free?'Sender':'Recipient', PaymentMethod:'Cash',
    InfoRegClientBarcodes:o.id,
    ...(cod ? {BackwardDeliveryData:[{PayerType:'Recipient',CargoType:'Money',RedeliveryString:String(total)}]} : {}) }
}

export async function track(list: string[]) {
  const { SendersPhone } = await sender()
  const rows = await call('TrackingDocument','getStatusDocuments',{ Documents:list.map(DocumentNumber=>({DocumentNumber,Phone:SendersPhone})) })
  return rows as unknown as Tracking[]
}

export async function attach(o: Order, f: FormData) {
  if (o.shipping_method !== 'nova_poshta' || o.tracking_number || ['delivered','cancelled'].includes(o.status)
      || ['failed','refunded'].includes(o.payment_status)) throw new NovaProblem('Замовлення недоступне для відправлення')
  const manual = f.get('action') === 'attach'
  let number = String(f.get('ttn') || '').trim()
  if (manual) {
    if (!valid(number)) throw new NovaProblem('Потрібно 14 цифр ТТН')
    const from = await sender()
    const t = (await call('TrackingDocument','getStatusDocuments',{Documents:[{DocumentNumber:number,Phone:from.SendersPhone}]}))[0]
    if (t?.Number !== number || !t.PhoneRecipient || phone(t.PhoneRecipient) !== phone(o.phone) ||
        !t.PhoneSender || phone(t.PhoneSender) !== from.SendersPhone || ![1,4,5,6,7,8,41,101].includes(Number(t.StatusCode)))
      throw new NovaProblem('Не підтверджено відправника, одержувача або активний статус ТТН')
  }
  const lock = await sql`INSERT INTO np_shipments(order_id,state)
    SELECT id,'creating' FROM orders WHERE id=${o.id} AND tracking_number IS NULL
    AND status=${o.status} AND payment_status=${o.payment_status}
    ON CONFLICT(order_id) DO NOTHING RETURNING order_id`
  if (!lock.rows.length) {
    if (!manual) throw new NovaProblem('ТТН вже створюється або потребує звірки в НП')
    const recovered = await sql`UPDATE np_shipments SET state='creating',started=now()
      WHERE order_id=${o.id} AND ttn IS NULL AND started < now()-interval '2 minutes' RETURNING order_id`
    if (!recovered.rows.length) throw new NovaProblem('Зачекайте завершення попереднього запиту')
  }
  let submitted = false
  try {
    if (!manual) {
      const doc = await makeDocument(o,f)
      submitted = true
      const row = (await call('InternetDocument','save',doc))[0]
      number = String(row?.IntDocNumber || '')
      if (!valid(number)) throw Error('unknown')
    }
    await sql`WITH saved AS (UPDATE np_shipments SET ttn=${number},state='active'
      WHERE order_id=${o.id} RETURNING order_id)
      UPDATE orders SET tracking_number=${number},np_status='ТТН прив’язано' WHERE id IN (SELECT order_id FROM saved)`
  } catch (e) {
    if (!submitted || e instanceof NovaProblem) {
      await sql`DELETE FROM np_shipments WHERE order_id=${o.id} AND ttn IS NULL`
      throw e
    }
    throw new NovaProblem('Звірте ТТН у кабінеті НП. Повторне створення заблоковано. Прив’яжіть наявну ТТН.')
  }
}

export async function refreshShipments(orderId?: string) {
  const {rows} = await sql`SELECT o.id,o.total_amount,o.tracking_number FROM np_shipments n JOIN orders o ON o.id=n.order_id
    WHERE n.ttn=o.tracking_number AND NOT n.stopped AND o.status <> 'cancelled'
      AND (${orderId ?? null}::text IS NULL OR o.id=${orderId ?? null})
    ORDER BY n.checked_at ASC NULLS FIRST LIMIT 30`
  if (!rows.length) return 0
  const data = await track(rows.map(r=>r.tracking_number))
  for (const o of rows) {
    const t = data.find(x=>x.Number === o.tracking_number)
    if (!t?.Status || !Number(t.StatusCode)) {
      await sql`UPDATE np_shipments SET checked_at=now() WHERE order_id=${o.id} AND ttn=${o.tracking_number}`
      continue
    }
    const {accepted, received, collected, returned} = events(t,Number(o.total_amount))
    // Record only the first observed event. A stale tracking response cannot
    // undo delivery or enqueue an old sale when fiscalization is enabled later.
    await sql`WITH prev AS (
      SELECT n.*, o.payment_method, o.payment_status FROM np_shipments n JOIN orders o ON o.id=n.order_id
      WHERE n.order_id=${o.id} AND n.ttn=${t.Number} AND NOT n.stopped AND o.status <> 'cancelled'
      FOR UPDATE OF n,o
    ), changed AS (
      UPDATE np_shipments n SET checked_at=now(),
        accepted_at=CASE WHEN ${accepted} THEN coalesce(n.accepted_at,now()) ELSE n.accepted_at END,
        collected_at=CASE WHEN ${collected} THEN coalesce(n.collected_at,now()) ELSE n.collected_at END,
        stopped=${returned} OR (${received} AND (p.payment_method <> 'cash_on_delivery' OR ${collected}))
      FROM prev p WHERE p.order_id=n.order_id
      RETURNING n.order_id,p.payment_status,p.payment_method,p.accepted_at AS was_sent,p.collected_at AS was_paid
    ), queued AS (
      INSERT INTO eonni_receipts(order_id) SELECT order_id FROM changed WHERE ${checkboxEnabled()}
        AND payment_status NOT IN ('failed','refunded') AND (
          (payment_status='paid' AND payment_method IN ('bank_transfer','card') AND ${accepted} AND was_sent IS NULL)
          OR (payment_method='cash_on_delivery' AND ${collected} AND was_paid IS NULL))
      ON CONFLICT DO NOTHING
    )
    UPDATE orders o SET np_status=${t.Status.slice(0,350)} ||
        CASE WHEN ${received && !collected} AND o.payment_method='cash_on_delivery'
          THEN ' · Звірте післяплату та суму' ELSE '' END,
      status=CASE WHEN ${received} THEN 'delivered' WHEN ${accepted} AND o.status <> 'delivered' THEN 'shipped' ELSE o.status END,
      delivered_at=CASE WHEN ${received} THEN coalesce(o.delivered_at,${new Date().toISOString()}) ELSE o.delivered_at END,
      payment_confirmed_at=CASE WHEN ${collected} AND o.payment_method='cash_on_delivery' AND o.payment_status='pending'
        THEN coalesce(o.payment_confirmed_at, to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) ELSE o.payment_confirmed_at END,
      payment_status=CASE WHEN ${collected} AND o.payment_method='cash_on_delivery' AND o.payment_status='pending'
        THEN 'paid' ELSE o.payment_status END
      FROM changed c WHERE o.id=c.order_id`
  }
  return rows.length
}
