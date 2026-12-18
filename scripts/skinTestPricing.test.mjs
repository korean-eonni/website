import assert from 'node:assert/strict'
import test from 'node:test'
import { skinTestPricing } from '../src/lib/skinTestPricing.ts'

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
