import test from 'node:test'
import assert from 'node:assert/strict'
import { GIFT_SET_IDS, serumAndPadsId, vitaSubtotal } from '../src/lib/giftSets.ts'
import { qualifiesForVita } from '../src/lib/vitaGift.ts'
import { ROSEMARY_SET_ID } from '../src/lib/memberDiscount.ts'

const rosemary = { productId: ROSEMARY_SET_ID, price: 3059, quantity: 1 }
const regular = { productId: 'toner', price: 1500, quantity: 2 }
test('No Deep Vita C on any shop set, including the serum duo and multiple boxes', () => {
  for (const productId of [...GIFT_SET_IDS, serumAndPadsId]) {
    assert.equal(vitaSubtotal(6118,[{ ...rosemary, productId, quantity: 2 }]),0)
  }
  assert.equal(vitaSubtotal(3059,[rosemary]),0)
  assert.equal(vitaSubtotal(3248,[rosemary,{...regular, price: 189, quantity: 1}]),189)
})
test('Only paid non-set merchandise after discounts reaches the free gift threshold', () => {
  const lines = [rosemary,regular]
  assert.equal(qualifiesForVita(vitaSubtotal(6059,lines),2),true)
  assert.equal(qualifiesForVita(vitaSubtotal(6058.99,lines),2),false)
  assert.equal(qualifiesForVita(vitaSubtotal(5759,lines),3),false)
  assert.equal(qualifiesForVita(vitaSubtotal(6059,lines),2,1),false)
  assert.equal(vitaSubtotal(3000,[regular]),3000)
  assert.equal(vitaSubtotal(5959,[{...rosemary, discountTotal:100},regular]),3000)
})
