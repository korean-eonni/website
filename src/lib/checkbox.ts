import { createHash } from 'node:crypto'
import type { Order, OrderItem } from './userStore'

export function checkboxEnabled() {
  return Boolean(process.env.CHECKBOX_ENABLED === 'true' && process.env.CHECKBOX_LICENSE_KEY &&
    process.env.CHECKBOX_PIN && process.env.CHECKBOX_FISCAL_NUMBER && process.env.CHECKBOX_TAX_CODE)
}

const labels: Record<string, string> = {
  platon: 'Інтернет еквайринг',
  bank_transfer: 'З поточного рахунку',
  cash_on_delivery: 'Переказ через ННПП',
  card: 'Картка',
}

export function eligible(order: Order) {
  return order.status !== 'cancelled' && order.payment_status === 'paid' && Object.hasOwn(labels, order.payment_method)
}

export function refundId(id:string) { return saleId('refund/' + id) }

// Stable UUID for the same sale even after a timeout or a worker restart.
export function saleId(orderId: string) {
  const bytes = createHash('sha256').update('eonni.com.ua/sale/' + orderId).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 15) | 0x40
  bytes[8] = (bytes[8] & 63) | 0x80
  return bytes.toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/, '$1-$2-$3-$4-$5')
}

function cents(amount: number) {
  const n = Math.round(amount * 100)
  if (!Number.isSafeInteger(n) || n <= 0 || Math.abs(amount * 100 - n) > 0.00001) throw Error('amount')
  return n
}

export function salePayload(order: Order, items: OrderItem[], tax: number) {
  const value = cents(order.total_amount)
  const goods = items.filter(i => !(Number(i.price) === 0 && i.product_name.startsWith('Подарунок — '))).map(i => {
    if (i.order_id !== order.id || !Number.isSafeInteger(i.quantity) || i.quantity <= 0 ||
        !i.product_name.trim() || !i.product_id) throw Error('line')
    return { good: { code: i.product_id, name: i.product_name, price: cents(i.price), tax: [tax] },
      quantity: i.quantity * 1000 }
  })
  const discount = goods.reduce((n, g) => n + g.good.price * (g.quantity / 1000), 0) - value
  if (!Number.isSafeInteger(discount) || discount < 0 || !Number.isInteger(tax) || tax <= 0 ||
      !Object.hasOwn(labels, order.payment_method)) throw Error('mismatch')
  return {
    id: saleId(order.id), goods, footer: 'Замовлення ' + order.id,
    discounts: discount ? [{ type: 'DISCOUNT', mode: 'VALUE', value: discount }] : [],
    payments: [{ type: 'CASHLESS', label: labels[order.payment_method], value }],
  }
}

// Resolve 23:50 Kyiv using the offset at the end of the local day, including DST transition days.
export function closingTime(now: Date) {
  const fmt = new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Kyiv', year:'numeric',
    month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  const parts = (d: Date) => Object.fromEntries(fmt.formatToParts(d).map(x=>[x.type,Number(x.value)]))
  const day = parts(now)
  const evening = Date.UTC(day.year,day.month-1,day.day,20,0)
  const local = parts(new Date(evening))
  return new Date(evening + ((23-local.hour)*60 + 50-local.minute)*60000)
}

async function checkboxSession() {
  const license = process.env.CHECKBOX_LICENSE_KEY
  const pin = process.env.CHECKBOX_PIN
  const register = process.env.CHECKBOX_FISCAL_NUMBER
  if (!license || !pin || !register) throw Error('configuration')
  const headers: Record<string, string> = {
    'Content-Type': 'application/json', 'X-Client-Name': 'eonni.com.ua',
    'X-Client-Version': '1.0', 'X-License-Key': license,
  }
  async function api(path: string, body?: object) {
    const res = await fetch('https://api.checkbox.ua/api/v1/' + path, {
      method: body ? 'POST' : 'GET', headers, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(5000), body: body ? JSON.stringify(body) : undefined,
    })
    if (res.status === 404 && path.startsWith('receipts/') && !body) return null
    if (!res.ok && path==='cash-registers/go-online') {
      const problem=await res.json().catch(()=>({}))
      return {failure:res.status,code:problem.code,message:problem.message?.slice(0,250)}
    }
    if (!res.ok) {
      // Only fixed operation names and status codes. Never log credentials or the API response.
      const operation = !body && path.startsWith('receipts/') ? 'receipts/lookup' : path
      throw Error(operation + ' HTTP ' + res.status)
    }
    return res.json()
  }
  const auth = await api('cashier/signinPinCode', { pin_code: pin })
  if (!auth.access_token) throw Error('login')
  headers.Authorization = 'Bearer ' + auth.access_token
  const info = await api('cash-registers/info')
  if (info.is_test !== false || String(info.fiscal_number) !== register) throw Error('register')
  return { api, info }
}

// Authenticated health check only. Never open a shift or create a receipt here.
export async function verifyCheckbox() {
  if (!checkboxEnabled()) return { enabled: false }
  const { api, info } = await checkboxSession()
  const [me,shift] = await Promise.all([api('cashier/me'),api('cashier/shift')])
  return {
    enabled: true,
    eonni: String(info.number) === '6' && /eonni/i.test(info.title || ''),
    cashier: Boolean(me.organization?.id && me.organization.id === info.organization_id &&
      !me.blocked && !me.is_test && Date.parse(me.certificate_end) > Date.now() && me.signature_type === 'DEPOSITSIGN'),
    documents:info.documents_state,emergency:info.emergency_details,
    autoShift: process.env.CHECKBOX_AUTO_SHIFT === 'true',
    online: info.offline_mode === false,
    shift: !shift && info.has_shift === false ? 'closed' :
      shift?.cash_register?.id === info.id && shift.status === 'OPENED' ? 'open' : 'check',
    tax: Number(process.env.CHECKBOX_TAX_CODE),
  }
}

export async function issue(order: Order, items: OrderItem[], retry: boolean, originalCode?: string) {
  const payload = salePayload(order, items, Number(process.env.CHECKBOX_TAX_CODE))
  const { api, info } = await checkboxSession()
  if (originalCode) {
    const original = await api('receipts/' + payload.id)
    if (original?.status !== 'DONE' || original.fiscal_code !== originalCode ||
        original.cash_register_id !== info.id || original.total_sum !== payload.payments[0].value) throw Error('verify')
    Object.assign(payload, {related_receipt_id:payload.id, id:refundId(order.id),
      goods: payload.goods.map(line=>({...line,is_return:true}))})
  }
  const path = 'receipts/' + payload.id
  let receipt = retry ? await api(path) : null
  if (!receipt) {
    const auto = process.env.CHECKBOX_AUTO_SHIFT === 'true'
    const close = closingTime(new Date())
    if (auto && Date.now() >= close.getTime()-30000) throw Error('day closing')
    let shift = await api('cashier/shift')
    if (auto && !shift && info.has_shift === false && info.offline_mode === false) {
      await api('shifts', { auto_close_at: close.toISOString() })
      for (let attempt=0; attempt<4; attempt++) {
        await new Promise(resolve=>setTimeout(resolve,750))
        shift = await api('cashier/shift')
        if (shift?.status === 'OPENED') break
      }
    }
    if (shift?.status !== 'OPENED' || shift.cash_register?.id !== info.id) throw Error('shift')
    if (auto && Date.now() >= close.getTime()-30000) throw Error('day closing')
    receipt = await api('receipts/sell', payload)
  }
  for (let i=0;i<6 && receipt?.status==='CREATED';i++) {
    await new Promise(resolve=>setTimeout(resolve,500))
    receipt=await api(path)
  }
  if (receipt?.id !== payload.id || receipt.status !== 'DONE' || !receipt.fiscal_code ||
      (originalCode ? Math.abs(receipt.total_sum) : receipt.total_sum) !== payload.payments[0].value || receipt.cash_register_id !== info.id) throw Error('verify')
  return String(receipt.fiscal_code)
}

// Authenticated reconciliation never opens a shift or submits a sale.
export async function auditCheckbox(orders:{id:string,total_amount:number}[]) {
  const {api,info}=await checkboxSession()
  const result=[]
  for (const o of orders) {
    const id=saleId(o.id)
    const r=await api('receipts/'+id)
    const matches=r?.id===id && r.cash_register_id===info.id && r.total_sum===cents(o.total_amount)
    result.push({order:o.id,matches,status:r?.status,code:matches?r.fiscal_code:null,
      sent:r?.is_sent_dps,offline:r?.is_created_offline,control:r?.control_number,
      transaction:r?.transaction?.status,serial:r?.serial,register:r?.cash_register_id===info.id,
      response:r?.transaction?.response_status,error:r?.transaction?.response_error_message?.slice(0,350)})
  }
  return {online:info.offline_mode===false,stayOffline:info.stay_offline,
    state:info.documents_state,emergency:info.emergency_details,result}
}

export async function syncEonni() {
  const {api,info}=await checkboxSession()
  if (String(info.number)!=='6' || !/eonni/i.test(info.title||'')) throw Error('register')
  if (info.offline_mode!==true) return {online:info.offline_mode===false}
  const result=await api('cash-registers/go-online',{})
  if (result?.failure) return result
  return {requested:true}
}
