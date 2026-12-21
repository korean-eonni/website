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
    assert(setParts(id).some(key=>key.startsWith('cj-wellcare-')))
    assert.equal(giftSetSavings({id,sale_price:899,original_price:926}),0)
  }
})

test('Valuing portions uses only the included units and rounds the total to kopecks', () => {
  for (const [key, sale_price, value, benefit] of [
    ['dreamy-evening',829,884.5,55.5],['five-nights',1389,1441.5,52.5],['daily-balance',839,890.33,51.33],
  ]) {
    const id='eonni-gift-'+key
    const items=setParts(id).map(part=>({
      id:part,stock_quantity:1,is_active:1,
      sale_price:part.startsWith('cj-')?950:part.startsWith('lactofit-')?1589:
        part.startsWith('torriden-')?259:part.includes('deep-peptide')?199:189,
    }))
    const separate_total=separateTotal(id,items)
    assert.equal(separate_total,value)
    assert.equal(giftSetSavings({id,separate_total,sale_price,original_price:null}),benefit)
    assert.equal(giftSetSavings({id,separate_total,sale_price:value+10,original_price:null}),0)
    items.find(item=>item.id.startsWith('cj-')).coming_soon=1
    assert.equal(separateTotal(id,items),undefined)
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
