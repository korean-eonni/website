import { strict as assert } from 'node:assert'
import test from 'node:test'
import { saleId, salePayload, issue, eligible } from '../src/lib/checkbox.ts'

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
