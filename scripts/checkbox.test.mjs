import { strict as assert } from 'node:assert'
import test from 'node:test'
import { saleId, salePayload, issue, eligible, closingTime } from '../src/lib/checkbox.ts'

const order = { id: 'ORD-DEMO', created_at: '2025-01-01', status: 'delivered', total_amount: 89.99, payment_status: 'pending', payment_method: 'bank_transfer' }
const item = { product_id: 'X', product_name: 'Крем', quantity: 2, price: 50, order_id: order.id }
test('old orders, all checkout methods, discount, gift and kopecks', () => {
  for (const payment_method of ['bank_transfer','cash_on_delivery','platon']) {
    const o = { ...order, payment_method, payment_status: 'paid' }
    assert(eligible(o))
    const body = salePayload(o, [item, { ...item, price: 0, product_name: 'Подарунок — тест' }], 8)
    assert.equal(body.goods.length, 1)
    assert.equal(body.goods[0].quantity, 2000)
    assert.equal(body.payments[0].value, 8999)
    assert.equal(body.discounts[0].value, 1001)
    assert.equal(body.id, saleId(order.id))
    assert.deepEqual(body.goods[0].good.tax, [8])
  }
  assert(!eligible({ ...order, status: 'cancelled' }))
  assert(!eligible({ ...order, payment_status: 'refunded' }))
  assert(!eligible({ ...order, payment_status: 'failed' }))
  assert.throws(() => salePayload(order, [], 8))
  assert.throws(() => salePayload(order, [item], NaN))
})
test('mock API: lost response, duplicate prevention, wrong register and closed shift', async t => {
  Object.assign(process.env, { CHECKBOX_PIN: 'mock', CHECKBOX_LICENSE_KEY: 'mock', CHECKBOX_TAX_CODE: '8', CHECKBOX_FISCAL_NUMBER: 'test' })
  let sales = 0, shift = 'OPENED', fiscal = 'test'
  const receipt = { id: saleId(order.id), status: 'DONE', fiscal_code: 'mock-code', total_sum: 8999, cash_register_id: 'reg' }
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('signinPinCode')) return Response.json({access_token:'mock'})
    if (url.endsWith('/info')) return Response.json({id:'reg', is_test:false, fiscal_number:fiscal})
    if (url.endsWith('/shift')) return Response.json({status:shift, cash_register:{id:'reg'}})
    if (url.endsWith('/sell')) { sales++; throw Error('timeout') }
    assert(url.endsWith(receipt.id))
    return Response.json(receipt)
  })
  await assert.rejects(issue(order, [item], false), /timeout/)
  assert.equal(await issue(order, [item], true), 'mock-code')
  shift = 'CLOSED'
  await assert.rejects(issue(order, [item], false), /shift/)
  fiscal = 'other'
  await assert.rejects(issue(order, [item], false), /register/)
  assert.equal(sales, 1)
})

test('Kyiv close stays 23:50 on both clock change days, including before sunrise', () => {
  assert.equal(closingTime(new Date('2026-03-28T23:05:00Z')).toISOString(),'2026-03-29T20:50:00.000Z')
  assert.equal(closingTime(new Date('2026-10-24T22:05:00Z')).toISOString(),'2026-10-25T21:50:00.000Z')
})
test('auto shift only opens for the correct register with a pending sale and schedules closure', async t => {
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-17T12:00:00Z')})
  Object.assign(process.env, { CHECKBOX_AUTO_SHIFT:'true',CHECKBOX_PIN:'mock',CHECKBOX_LICENSE_KEY:'mock',CHECKBOX_TAX_CODE:'8',CHECKBOX_FISCAL_NUMBER:'test' })
  let opens=0, sales=0
  t.mock.method(globalThis,'fetch', async (url,opts)=>{
    if(url.endsWith('signinPinCode'))return Response.json({access_token:'mock'})
    if(url.endsWith('/info'))return Response.json({id:'reg',is_test:false,fiscal_number:'test',has_shift:false,offline_mode:false})
    if(url.endsWith('/shift'))return Response.json(opens?{status:'OPENED',cash_register:{id:'reg'}}:null)
    if(url.endsWith('/shifts')){
      assert.equal(JSON.parse(opts.body).auto_close_at,'2026-12-17T21:50:00.000Z')
      opens++
      return Response.json({status:'OPENING'})
    }
    assert(url.endsWith('/sell'))
    sales++
    return Response.json({id:saleId(order.id),status:'DONE',fiscal_code:'test-code',total_sum:8999,cash_register_id:'reg'})
  })
  assert.equal(await issue(order,[item],false),'test-code')
  t.mock.timers.setTime(Date.parse('2026-12-17T21:55:00Z'))
  await assert.rejects(issue(order,[item],false),/day closing/)
  assert.equal(opens,1)
  assert.equal(sales,1)
  delete process.env.CHECKBOX_AUTO_SHIFT
})

test('paid without TTN, unpaid bank transfer, linked full refund and idempotent retry', async t => {
  for(const payment_method of ['bank_transfer','card','cash_on_delivery','platon']){
    assert(!eligible({...order,payment_method}))
    assert(eligible({...order,payment_method,payment_status:'paid'}))
  }
  Object.assign(process.env,{CHECKBOX_PIN:'mock',CHECKBOX_LICENSE_KEY:'mock',CHECKBOX_TAX_CODE:'8',CHECKBOX_FISCAL_NUMBER:'test',CHECKBOX_AUTO_SHIFT:'false'})
  let refund, sales=0
  const original={id:saleId(order.id),status:'DONE',fiscal_code:'sale',total_sum:8999,cash_register_id:'reg'}
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    if(url.endsWith('signinPinCode'))return Response.json({access_token:'mock'})
    if(url.endsWith('/info'))return Response.json({id:'reg',is_test:false,fiscal_number:'test'})
    if(url.endsWith('/shift'))return Response.json({status:'OPENED',cash_register:{id:'reg'}})
    if(url.endsWith(original.id))return Response.json(original)
    if(url.endsWith('/sell')){
      const body=JSON.parse(opts.body)
      assert.equal(body.related_receipt_id,original.id)
      assert.notEqual(body.id,original.id)
      assert(body.goods.every(g=>g.is_return))
      assert.equal(body.payments[0].value,8999)
      refund={...original,id:body.id,fiscal_code:'return',total_sum:-8999}
      sales++
      return Response.json(refund)
    }
    assert(url.endsWith(refund.id))
    return Response.json(refund)
  })
  await assert.rejects(issue(order,[item],false,'wrong'),/verify/)
  assert.equal(await issue(order,[item],false,'sale'),'return')
  assert.equal(await issue(order,[item],true,'sale'),'return')
  assert.equal(sales,1)
})
