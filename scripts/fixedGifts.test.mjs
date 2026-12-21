import test from 'node:test'
import assert from 'node:assert/strict'
import { GIFT_SET_IDS, setParts, fixedGiftIds, portionSets, separateTotal, giftSetSavings } from '../src/lib/giftSets.ts'
import { qualifiesForDiscount } from '../src/lib/memberDiscount.ts'

test('All five fixed-price sets are exempt from extra discounts', () => {
  assert.equal(fixedGiftIds.size, 5)
  for (const id of fixedGiftIds) {
    assert(GIFT_SET_IDS.has(id))
    assert.equal(qualifiesForDiscount({id, sale_price:899,cost_price:200}),false)
  }
  assert.equal(portionSets.size, 3)
  for (const id of portionSets.keys()) {
    assert.equal(setParts(id),undefined)
    assert.equal(giftSetSavings({id,sale_price:899,original_price:926}),0)
  }
})
test('Only available standalone products contribute to a comparison', () => {
  for(const [id,sale_price,benefit] of [['eonni-gift-kiss-and-glow',599,38],['eonni-gift-five-days-of-beauty',799,146]]){
    const items=setParts(id).map(key=>({id:key,sale_price:key.startsWith('torriden')?259:189,is_active:1,stock_quantity:2}))
    const savings=()=>giftSetSavings({id,sale_price,original_price:null,separate_total:separateTotal(id,items)})
    assert.equal(savings(),benefit)
    items[0].sale_price-=15
    assert.equal(savings(),benefit-15)
    items[0].stock_quantity=0
    assert.equal(savings(),0)
    assert.equal(separateTotal(id,items.slice(1)),undefined)
  }
})
