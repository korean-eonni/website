import test from 'node:test'
import assert from 'node:assert/strict'
import { cartTheme, pickAddOn, shortTitle, isReviewedAddOn } from '../src/lib/cartSuggestions.ts'
import { previewAddOn, priceLabel } from '../src/lib/memberDiscount.ts'
import { skinDiscount } from '../src/lib/skinTestPricing.ts'
import { FREE_SHIPPING_THRESHOLD } from '../src/lib/shipping.ts'

const acne = 'Medicube, Red Foam Cleanser, Пінка проти акне'
const spots = 'Medicube, Kojic Acid Turmeric Pad, проти пігментації та постакне'
const hydration = 'Torriden, Dive-In Low Molecular Hyaluronic Acid Serum'
const red = { id:'red', price:189, title:'Medicube Red Centellaca Mask' }
const vita = { id:'vita', price:189, title:'Medicube Deep Vita C Ampoule Mask' }
const patch = { id:'patch', price:249, title:'Torriden Cellmazing Brightening Capsule Patch' }
const choices = [patch,vita,red]
const select = (names, gap=100, candidates=choices) => {
  const theme = cartTheme(names)
  return theme ? pickAddOn(candidates,theme.titles,names.map((name,i)=>({name,id:String(i)})),gap) : null
}

test('blemish care never falls back to brightening, even if nothing else fits', () => {
  for (const name of [acne, 'Medicube, Red Serum Plus', '100+100 педів Mediheal, Teatree Trouble Pad',
    'Medicube, S.O.S Invisible Patch', 'Medicube, Exosome Cica Calming Pad']) {
    assert.equal(select([name]),red)
    assert.equal(select([name,hydration]),red)
    assert.equal(select([name],190),null)
    assert.equal(select([name],100,[vita,patch]),null)
    assert.equal(select([name,spots]),null)
    assert.equal(select([spots,name]),null)
  }
  assert.equal(select([acne,'Medicube, Zero Pore Serum 2.0']),red)
})

test('specific tone care selects the lowest suitable price, without unrelated items or repeats', () => {
  assert.equal(select([spots]),vita)
  assert.equal(select([spots],190),patch)
  assert.equal(select([spots],250),null)
  assert.equal(select([spots],0),null)
  assert.equal(select([spots,'Medicube, Deep Vita C Ampoule Mask, 24 г']),patch)
  assert.equal(select([acne,'Medicube, Red Centellaca Mask, 25 г']),null)
  assert.equal(select([acne],1,[{...red,id:'0'}]),null)
  assert.equal(select([acne],1,[{...red,price:351}]),null)
})

test('no random offers for unknown, non-facial, conflicting or unsupported products', () => {
  for (const names of [[],['UNOVE, Deep Damage Repair Shampoo'],[acne,'Unknown'],
    ['Medicube, Red Acne Body Peeling Shot'],['Medicube, PDRN Collagen Gua Sha Neck Wrinkle Cream'],
    [spots,'Medicube, Triple Collagen Cream'],['Medicube, AGE-R Booster Pro X2']]) {
    assert.equal(cartTheme(names),null)
  }
  assert.ok(isReviewedAddOn(shortTitle('Medicube, Red Centellaca Mask, 25 г')))
  assert.equal(isReviewedAddOn('Medicube Red Centellaca Mask mini'),false)
  assert.equal(isReviewedAddOn('Medicube Red Centellaca Mask Set'),false)
})

const row = (price,eligible=true,id='serum') => ({price,eligible,productId:id,quantity:1})
const mask = row(189,true,'mask')
const preview = (basket,canClaim=true,guest=false,skin=0,nextSkin=0) =>
  previewAddOn(basket,mask,canClaim,guest,skin,nextSkin,FREE_SHIPPING_THRESHOLD)

test('offer uses first-order eligibility, separate guest price and free shipping before discounts', () => {
  assert.equal(preview([row(1310)]),null)
  assert.deepEqual(preview([row(1320)],true,true),
    {tier:5,shipping:false,total:1434,difference:114,guestTotal:1509,excluded:false})
  assert.equal(preview([row(1320)],false),null)
  assert.equal(preview([row(1320,false)]).total,1500)
  assert.equal(preview([row(2311)],false).total,2500)
  assert.equal(preview([row(2311)],false).shipping,true)
  assert.equal(preview([row(2311)]).tier,10)
  assert.equal(preview([row(2311)]).total,2250)
  assert.equal(preview([row(2500)]),null)
})

test('full Skin Test discount suppresses redundant tier and still counts toward free delivery', () => {
  const routine = ['a','b','c'].map(id=>({id,price:800,eligible:true}))
  const ids = routine.map(i=>i.id)
  const before = skinDiscount('SKINTEST10',ids,routine,2400)
  const after = skinDiscount('SKINTEST10',ids,[...routine,{id:'mask',price:189,eligible:true}],2589)
  const result = preview(ids.map(id=>row(800,true,id)),true,false,before,after)
  assert.equal(result.tier,0)
  assert.equal(result.total,2330)
  assert.equal(result.shipping,true)
  assert.equal(preview([row(1320)],true,true,132,151),null)
})

test('public labels distinguish a markdown from a fixed price without disclosing cost', () => {
  assert.equal(priceLabel({sale_price:900,original_price:1000}),'Акційна ціна')
  assert.equal(priceLabel({sale_price:1000,original_price:1000}),'Спеціальна ціна')
  assert.equal(priceLabel({sale_price:1000,original_price:null}),'Спеціальна ціна')
})
