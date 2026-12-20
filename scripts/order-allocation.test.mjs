import test from 'node:test'
import assert from 'node:assert/strict'
import { orderDiscounts, allocateLineDiscounts, discountableSubtotal } from '../src/lib/memberDiscount.ts'
import { skinDiscount } from '../src/lib/skinTestPricing.ts'
import { computeOrderMoney } from '../src/lib/orderProfit.ts'
import { validVisit } from '../src/lib/visitMetrics.ts'

const line = (productId, price, quantity = 1, eligible = true) => ({ productId, price, quantity, eligible })
const sum = xs => xs.reduce((a, b) => a + b, 0)
function prices(lines, first = true, code = '', ids = []) {
  const savings = skinDiscount(code, ids, lines.map(l => ({ ...l, id:l.productId })), discountableSubtotal(lines))
  const result = orderDiscounts(lines, first, savings)
  const amounts = allocateLineDiscounts(lines, result, code, ids)
  assert.equal(Math.round(sum(amounts) * 100), Math.round(result.discount * 100))
  return amounts
}
test('first order uses rounded eligible units and leaves sale and fixed prices alone', () => {
  assert.deepEqual(prices([line('serum',1750),line('mask',189)]), [87,9])
  assert.deepEqual(prices([line('sale',1750,1,false),line('mask',189)]), [0,9])
  assert.deepEqual(prices([line('serum',1750),line('mask',189,1,false)]), [87,0])
  assert.deepEqual(prices([line('serum',1750),line('mask',189,4)]), [175,76])
  assert.deepEqual(prices([line('mask',189)],false), [0])
})
test('skin test 5 applies once per recommended product including split lines', () => {
  const lines = [line('a',110,3),line('a',110),line('b',90),line('c',400,1,false),line('x',1800)]
  assert.deepEqual(prices(lines,false,'SKINTEST5',['a','b','c']),[5.5,0,4.5,0,0])
  assert.deepEqual(prices(lines,true,'SKINTEST5',['a','b','c']),[33,11,9,0,180])
})
test('skin test 10 allocates only eligible spend and reconciles fractional shares', () => {
  for (let i=1; i<=200; i++) {
    const lines=[line('a',i+189,2),line('b',333),line('c',799,1,false),line('d',297)]
    const amounts=prices(lines,true,'SKINTEST10',['a','b','c'])
    assert.equal(amounts[2],0)
    assert.equal(amounts[3]>0,true)
  }
})
test('profit uses line discounts, includes gifts and deducts the box once', () => {
  const items = [{price:1750,quantity:1,discount_total:87,cost_price:1000},
    {price:189,quantity:2,discount_total:0,cost_price:120},{price:0,quantity:1,cost_price:15}]
  const order = {total_amount:2041,parcel_box:'small'}
  const result = computeOrderMoney(order,items,{small:100})
  assert.equal(result.estimatedAllocation,false)
  assert.deepEqual(result.lines.map(l => l.profit),[663,138,-15])
  assert.equal(result.profit,686)
  items[0].discount_total=null
  assert.equal(computeOrderMoney(order,items,{small:100}).estimatedAllocation,true)
})
test('visit identifiers accept only an opaque v4 UUID', () => {
  assert.equal(validVisit('bad'),null)
  const v = 'f731ac0e-48e1-46b7-96f6-18482b07fc4e'
  assert.equal(validVisit(v),v)
})
