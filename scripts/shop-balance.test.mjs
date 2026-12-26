import { strict as assert } from 'node:assert'
import test from 'node:test'
import { shopBalance } from '../src/lib/shopBalance.ts'

const period = { key: 'week', dates: '', paid: 2, revenue: 1278, costs: 700, missing: 0, tagged: 0 }

test('total website contribution after media costs does not depend on attribution', () => {
  assert.deepEqual(shopBalance(period, 245.65, 1538.06, 200), {
    margin: 578, perOrder: 289, spend: 1783.71, afterAds: -1205.71, balance: -1405.71,
  })
})
test('missing costs are not zeros and no sales still leave ad expenses', () => {
  const partial = shopBalance({ ...period, missing: 1 }, 12, 0, 0)
  assert.equal(partial.margin, null)
  assert.equal(partial.balance, null)
  assert.equal(shopBalance(period, 0, null, 0).afterAds, null)
  assert.equal(shopBalance(period, 0, 0, null).balance, null)
  assert.equal(shopBalance({ ...period, paid: 0, revenue: 0, costs: 0 }, 15, 0, 0).afterAds, -15)
  assert.equal(shopBalance({ ...period, paid: 0, revenue: 0, costs: 0 }, 0, 0, 0).perOrder, null)
})
