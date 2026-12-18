import { strict as assert } from 'node:assert'
import test from 'node:test'
import { sameAmount, settledPayment } from '../src/lib/platonSettlement.ts'
import { separatePrice, BOX_ITEMS } from '../src/lib/giftSets.ts'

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

test('Box compares all paid components only, including price changes', () => {
  const id = Object.keys(BOX_ITEMS)[0]
  const parts = BOX_ITEMS[id].map(id => ({id,sale_price:100}))
  assert.equal(separatePrice(id,parts),400)
  parts[0].sale_price = 50
  assert.equal(separatePrice(id,parts),350)
  assert.equal(separatePrice(id,parts.slice(1)),0)
  assert.equal(separatePrice('other',parts),0)
})
