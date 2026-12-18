import assert from 'node:assert/strict'
import test from 'node:test'
import { basicProof, validBasicProof } from '../src/lib/skinTestProof.ts'
import { skinPlans, skinDiscount, skinTestPricing } from '../src/lib/skinTestPricing.ts'

const routine = prices => prices.map((price, i) => ({ id: String(i), price }))

test('Skin Test: only a complete routine with at least three distinct products qualifies', () => {
  for (const items of [[], routine([389]), routine([389, 640]), routine([389, 640, null]),
    [...routine([389, 640]), ...routine([389])]]) {
    const result = skinTestPricing(items)
    assert.equal(result.discount, 0)
    assert.equal(result.total, result.subtotal)
  }
})

test('Skin Test: sum of card prices matches the checkout discount, including rounding', () => {
  for (const prices of [[100, 200, 300], [389, 389, 389], [105, 105, 105],
    [599, 925, 729, 1199, 1599], [712.5, 1000, 389.99], [101.1, 101.1, 101.1]]) {
    const result = skinTestPricing(routine(prices))
    const subtotal = prices.reduce((a, b) => a + b, 0)
    assert.equal(result.discount, Math.round(subtotal * 0.1))
    assert.equal(Math.round(result.prices.reduce((a, b) => a + b, 0) * 100), Math.round(result.total * 100))
    assert(result.prices.every((p, i) => Math.abs(p - prices[i] * 0.9) < 1))
  }
})

test('Basic routine: correct items, single unit each, no extra products or duplicates', () => {
  const slots = ['cleanser', 'toner', 'serum', 'cream', 'spf']
  const items = routine([1878, 1150, 1750, 1430, 1949]).map((p,i) => ({...p, slotKey: slots[i]}))
  const [start, basic, full] = skinPlans(items)
  const ids = basic.map(p => p.id)
  assert.deepEqual(ids, ['0','3','4'])
  assert.equal(skinTestPricing(start, null).discount, 0)
  const offer = skinTestPricing(basic, 'SKINTEST5')
  assert.equal(offer.subtotal, 5257)
  assert.equal(offer.discount, 263)
  assert.equal(offer.total, 4994)
  assert.equal(offer.prices.reduce((a,b) => a + b), offer.total)
  assert.equal(skinDiscount('SKINTEST5', ids, [...items, items[0]], 10035), 263)
  assert.equal(skinDiscount('SKINTEST5', ids, items.slice(1), 6279), 0)
  assert.equal(skinDiscount('SKINTEST5', ['0','0','4'], items, 8157), 0)
  assert.equal(skinDiscount('SKINTEST5', full.map(p=>p.id), items, 8157), 0)
  assert.equal(skinDiscount('SKINTEST5', ['0'], items, 8157), 0)
  assert.equal(skinDiscount('SKINTEST5', ['0','1','2'], routine([500, 500, 510]), 1510), 76)
  assert.equal(skinDiscount('SKINTEST10', full.map(p=>p.id), items, 8157), 816)
  assert.equal(skinDiscount('SKINTEST10', full.map(p=>p.id), basic, 5257), 0)
})

test('Basic offer must match the server recommendation, independent of cart order', () => {
  const saved = process.env.ADMIN_SECRET
  try {
    process.env.ADMIN_SECRET = 'local-test-only'
    const ids = ['cream', 'cleanser', 'spf']
    const proof = basicProof(ids)
    assert(validBasicProof([...ids].reverse(), proof))
    assert(!validBasicProof(ids.slice(1), proof))
    assert(!validBasicProof(['cream', 'toner', 'spf'], proof))
    assert(!validBasicProof(ids, null))
    assert(!validBasicProof(ids, 'a'.repeat(64)))
    assert(!basicProof(['cream', 'cream', 'spf']))
    delete process.env.ADMIN_SECRET
    assert(!validBasicProof(ids, proof))
  } finally {
    if (saved === undefined) delete process.env.ADMIN_SECRET
    else process.env.ADMIN_SECRET = saved
  }
})
