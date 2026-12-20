import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ROSEMARY_SET_ID, cartDiscountLines, discountableSubtotal,
  memberDiscountForLines, memberPrice,
} from '../src/lib/memberDiscount.ts'
import { skinDiscount } from '../src/lib/skinTestPricing.ts'
import { qualifiesForVita } from '../src/lib/vitaGift.ts'

const set = { productId: '907da5d6-7d50-4ae7-97ea-18dc3a2706f8', price: 2999, quantity: 1 }
const mask = { productId: 'mask', price: 189, quantity: 1 }
const lip = { productId: 'lip', price: 259, quantity: 1 }

test('Rosemary is fixed price for one or more boxes, with no automatic gift for one box', () => {
  assert.equal(ROSEMARY_SET_ID, set.productId)
  assert.equal(memberPrice(set.price, set.productId), 2999)
  assert.equal(memberDiscountForLines([set]), 0)
  assert.equal(memberDiscountForLines([{...set, quantity: 2}]), 0)
  assert.equal(qualifiesForVita(2999, 3), false)
  assert.equal(memberPrice(2999, 'other-set'), 2699)
  assert.equal(memberPrice(1300, 'medicube-rosemary-pdrn-cooling-thickenin-95'), 1170)
})

test('cart and server agree on eligible savings in a mixed order', () => {
  const lines = [set, {...mask, quantity: 2}, lip]
  const cart = cartDiscountLines(lines.map(l => ({
    product_id: l.productId, quantity: l.quantity, product: {sale_price: l.price},
  })))
  assert.deepEqual(cart, lines)
  assert.equal(memberDiscountForLines([set, mask]), 19)
  assert.equal(memberDiscountForLines(cart), 2 * 19 + 26)
  assert.equal(memberPrice(lip.price, lip.productId), 233)
  assert.equal(qualifiesForVita(2999 + 189 - 19, 3), true)
})

test('full Skin Test promo leaves extra Rosemary boxes at their full set price', () => {
  const items = [mask, lip, {productId: 'cream', price: 500, quantity: 1}]
  const lines = [...items, {...set, quantity: 2}]
  assert.equal(discountableSubtotal(lines), 948)
  assert.equal(skinDiscount('SKINTEST10', items.map(i => i.productId),
    lines.map(i => ({id:i.productId, price:i.price})), discountableSubtotal(lines)), 95)
})
