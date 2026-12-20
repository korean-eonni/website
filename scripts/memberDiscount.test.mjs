import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ROSEMARY_SET_ID, cartDiscountLines, discountableSubtotal, firstOrderRate,
  memberPrice, orderDiscounts, qualifiesForDiscount, MIN_REMAINDER,
} from '../src/lib/memberDiscount.ts'
import { skinTestPricing, skinDiscount } from '../src/lib/skinTestPricing.ts'
import { qualifiesForVita } from '../src/lib/vitaGift.ts'

const line = (price, quantity = 1, eligible = true) => ({ productId: 'item', price, quantity, eligible })

test('first order thresholds are inclusive, uncapped, and never given to guests or repeat buyers', () => {
  for (const [price,rate,savings] of [[1499,0,0],[1500,5,75],[2499,5,125],[2500,10,250],[5000,10,500],[27000,10,2700]]) {
    assert.equal(firstOrderRate(price),rate)
    assert.equal(orderDiscounts([line(price)],true,0).discount,savings)
    assert.equal(orderDiscounts([line(price)],false,0).discount,0)
    assert.equal(memberPrice(price,rate),price-savings)
  }
})

test('same exclusions for both tiers, free supplier goods allowed, missing cost rejected', () => {
  const p = {id:'product',sale_price:1000,cost_price:900-MIN_REMAINDER}
  assert.equal(qualifiesForDiscount(p),true)
  assert.equal(qualifiesForDiscount({...p, cost_price:800}),true)
  assert.equal(qualifiesForDiscount({...p, cost_price:851}),false)
  for (const patch of [{id:ROSEMARY_SET_ID},{cost_price:p.cost_price+0.01},{cost_price:null},
    {cost_price:NaN},{cost_price:-1},{original_price:1100},{discount_amount:20}]) {
    assert.equal(qualifiesForDiscount({...p,...patch}),false)
  }
  assert.equal(qualifiesForDiscount({...p,cost_price:0}),true)
})

test('all items count toward threshold, only marked lines get rounded per-unit discounts', () => {
  const lines = cartDiscountLines([
    {product_id:'sale',quantity:1,product:{sale_price:1900,discount_eligible:false}},
    {product_id:'regular',quantity:2,product:{sale_price:305,discount_eligible:true}},
  ])
  assert.equal(discountableSubtotal(lines),610)
  assert.equal(orderDiscounts(lines,true,0).discount,60)
  assert.equal(orderDiscounts([line(3000,1,false)],true,0).discount,0)
})

test('best discount only, guest offer reflects incremental savings', () => {
  const lines = [line(2000)]
  for (const [skin,memberDiscount,promoDiscount] of [[50,100,0],[100,0,100],[200,0,200]]) {
    const result = orderDiscounts(lines,true,skin)
    assert.equal(result.memberDiscount,memberDiscount)
    assert.equal(result.promoDiscount,promoDiscount)
    assert.equal(result.discount,Math.max(100,skin))
    assert.equal(orderDiscounts(lines,false,skin).firstOrderSavings,Math.max(100-skin,0))
    assert.equal(orderDiscounts(lines,false,skin).discount,skin)
  }
})

test('Skin Test keeps excluded prices intact and totals match checkout', () => {
  const routine = [{id:'a',price:1000,eligible:false},{id:'b',price:300,eligible:true},{id:'c',price:700,eligible:true}]
  for (const code of ['SKINTEST5','SKINTEST10']) {
    const r = skinTestPricing(routine,code)
    assert.equal(r.prices[0],1000)
    assert.equal(r.prices.reduce((a,b)=>a+b,0),r.total)
    assert.equal(r.discount,code==='SKINTEST5'?50:100)
    assert.equal(r.discount,skinDiscount(code,['a','b','c'],routine,1000))
    assert.equal(skinTestPricing(routine.map(p=>({...p,eligible:false})),code).discount,0)
  }
})

test('Vita gift threshold uses amount actually payable after the winning discount', () => {
  for (const [price,expected] of [[3000,false],[3332,false],[3333,true]]) {
    const net = price-orderDiscounts([line(price)],true,100).discount
    assert.equal(qualifiesForVita(net,2),expected)
    assert.equal(qualifiesForVita(net,1),false)
  }
})
