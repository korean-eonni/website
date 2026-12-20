import { strict as assert } from 'node:assert'
import test from 'node:test'
import { allowance, moneyInput } from '../src/lib/adMargin.ts'
import { memberPrice } from '../src/lib/memberDiscount.ts'
import { hasFreeShipping } from '../src/lib/shipping.ts'
import { qualifiesForVita } from '../src/lib/vitaGift.ts'
import { feedId } from '../src/lib/feedId.ts'
import { canRecommend, isMiniature } from '../src/lib/miniatures.ts'

const example = { firstPrice:900, cost:540, giftCost:0, freeShipping:false }

test('missing cost or missing inputs never produce a suggested allowance', () => {
  for (const cost of [null,undefined,NaN,-1,'']) assert.equal(allowance({...example,cost},1,1,1).limit,null)
  assert.equal(allowance({...example,giftCost:null},1,1,1).margin,null)
  assert.equal(allowance(example,null,1,1).limit,null)
  assert.equal(allowance(example,1,1,null).limit,null)
  assert.equal(allowance({...example,freeShipping:true},1,null,1).limit,null)
  for (const t of ['',' ','-5','0.123','2e3']) assert.equal(moneyInput(t),null)
  assert.equal(moneyInput('0'),0)
  assert.equal(moneyInput('20,45'),20.45)
})

test('zero cost counts for margin, miniatures have no advertising allowance', () => {
  const free = {...example,cost:0}
  assert.deepEqual(allowance(free,40,0,100),{margin:800,limit:660})
  assert.deepEqual(allowance({...free,miniature:true},40,0,100),{margin:800,limit:null})
})

test('exclude minis from suggestions without matching small full-size products', () => {
  for (const id of ['medicube-pdrn-pink-hyaluronic-moisturizi-92','medicube-zero-pore-one-day-cream-крем-дл-94']) {
    assert.equal(canRecommend({id,name:'renamed cream'}),false)
  }
  for (const name of ['Cream MINI, 10 ml','Крем міні, 15 г','Мініатюра крему','Travel Size Serum']) {
    assert.equal(isMiniature({id:'test',name}),true)
  }
  for (const name of ['Minimalist Eye Cream 10 ml','Medicube, PDRN Pink Hyaluronic Moisturizing Cream','UNOVE, Mist, 200 мл + мініатюра']) {
    assert.equal(canRecommend({id:'test',name}),true)
  }
})

test('delivery uses price before discounts, gift eligibility uses order total', () => {
  const price = 2500
  assert.equal(hasFreeShipping(price),true)
  assert.equal(qualifiesForVita(memberPrice(price,10),3),false)
  assert.deepEqual(allowance({...example,firstPrice:memberPrice(price,10), freeShipping:true},50,100,200),
    {margin:1610,limit:1260})
  assert.deepEqual(allowance(example,25.25,null,100.5),{margin:260,limit:134.25})
})

test('automatic gifts and first-order discount can exceed the full margin', () => {
  assert.equal(qualifiesForVita(3000,2),true)
  assert.equal(qualifiesForVita(3000,1),false)
  assert.deepEqual(allowance({...example, firstPrice:memberPrice(4000,10),cost:3500,giftCost:300,freeShipping:true},0,100,0),
    {margin:-300,limit:-400})
})

test('Merchant ID stays stable, ASCII and short', () => {
  assert.equal(feedId('SKU-100'),'SKU-100')
  const id = feedId('medicube-товар-довгий'.repeat(6))
  assert.match(id,/^[!-~]{1,50}$/)
  assert.equal(id,feedId('medicube-товар-довгий'.repeat(6)))
})

test('charge packaging once and show the balance before ad inputs are known', () => {
  assert.deepEqual(allowance(example,null,null,null),{margin:260,limit:null})
  assert.deepEqual(allowance(example,0,null,0),{margin:260,limit:260})
  assert.deepEqual(allowance(example,0,null,0,0),{margin:360,limit:360})
  assert.deepEqual(allowance(example,10,null,15,80.45),{margin:279.55,limit:254.55})
  assert.deepEqual(allowance({...example,cost:820},0,null,0),{margin:-20,limit:-20})
  for (const amount of [null, -1, NaN]) {
    assert.deepEqual(allowance(example,0,0,0,amount),{margin:null,limit:null})
  }
})
