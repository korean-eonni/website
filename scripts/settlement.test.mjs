import { strict as assert } from 'node:assert'
import test from 'node:test'
import { sameAmount, settledPayment } from '../src/lib/platonSettlement.ts'
import { giftSetSavings } from '../src/lib/giftSets.ts'

test('Settlement requires a matching successful transaction and exact amount', () => {
  const good = {order_id:'ORD-ABC : 99',amount:'220.00',status:'SETTLED'}
  const check = (row, result='SUCCESS') => settledPayment({result,orders:[{...good,...row}]}, 'ORD-ABC',220)
  assert(check({}))
  assert(!check({order_id:'ORD-ABC2'}))
  assert(!check({currency:'USD'}))
  assert(!check({amount:'219.99'}))
  assert(!check({status:'PENDING',description:'SALE'}))
  assert(!check({}, 'ERROR'))
  assert(!sameAmount(undefined,220))
  assert(!sameAmount('220.001',220))
  assert(!settledPayment({result:'SUCCESS',orders:[good,{...good,status:'REFUNDED'}]}, 'ORD-ABC',220))
})

test('Each box saves the difference between its crossed-out price and selling price', () => {
  const cases = [
    ['7200c410-6a8f-4031-8700-fe1e6ec5cff2',4438,3994,444],
    ['15dc6bd3-d891-4d63-b042-d58a9ef0c16a',4617,4155,462],
    ['fc8dea72-1b64-42fb-8151-47dd71d0c890',4579,4121,458],
    ['2fe3463d-4ee4-4c28-8945-a7e5239828af',5064,4558,506],
    ['f23f0ef0-d677-462c-b87e-ccc504c7dfdb',2270,2043,227],
    ['907da5d6-7d50-4ae7-97ea-18dc3a2706f8',3380,2999,381],
  ]
  for (const [id,original_price,sale_price,saving] of cases) {
    assert.equal(giftSetSavings({id,original_price,sale_price}),saving)
  }
})

test('No box savings if prices are absent, equal, invalid or not discounted', () => {
  const id = '7200c410-6a8f-4031-8700-fe1e6ec5cff2'
  for (const [original_price,sale_price] of [[null,1],[10,null],[10,0],[10,10],[10,11],[Infinity,5]]) {
    assert.equal(giftSetSavings({id,original_price,sale_price}),0)
  }
  assert.equal(giftSetSavings({id:'other',original_price:100,sale_price:90}),0)
  assert.equal(giftSetSavings({id,original_price:100,sale_price:89.95}),10.05)
})
