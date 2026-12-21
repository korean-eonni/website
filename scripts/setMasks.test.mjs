import {test} from 'node:test'
import assert from 'node:assert/strict'
import ts from 'typescript'
import {readFileSync} from 'node:fs'
import * as gifts from '../src/lib/giftSets.ts'

const masks = {}
const code = readFileSync(new URL('../src/lib/setMasks.ts',import.meta.url),'utf8')
new Function('exports','require',ts.transpile(code,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}))(masks,()=>gifts)
const {defaultMasks,maskPlan,availableOptions} = masks
const box = 'eonni-gift-kiss-and-glow'
const base = defaultMasks(box)
const [red] = defaultMasks('eonni-gift-red-clear-skin')
test('Only boxes containing masks have slots, including free masks',()=>{
  assert.equal([...gifts.GIFT_SET_IDS].filter(k=>defaultMasks(k).length).length,15)
  assert.equal(defaultMasks('eonni-gift-five-nights').length,5)
  assert.equal(defaultMasks('eonni-gift-five-days-of-beauty').length,5)
  assert.equal(base.length,2)
  assert.equal(defaultMasks('907da5d6-7d50-4ae7-97ea-18dc3a2706f8').length,0)
})
test('No extra slots, unknown masks or swaps on individual products',()=>{
  for(const choices of [[red],[...base,red],[red,box],[red,42]]) assert.equal(maskPlan(box,choices),null)
  assert.equal(maskPlan(base[0],[red]),null)
  assert.equal(maskPlan(box,defaultMasks('eonni-gift-daily-balance')),null)
})
test('Reserve only net additional units from the single-product shelf',()=>{
  assert.deepEqual(maskPlan(box,base.slice().reverse()).reserve,[])
  assert.deepEqual(maskPlan(box,[base[0],base[0]]).reserve,[base[0]])
  assert.deepEqual(maskPlan(box,[red,red]).reserve,[red,red])
  const row={product_id:box,quantity:2}
  const choices=[{id:red,stock:3}]
  assert.equal(availableOptions(choices,[],row,base,0).length,1)
  assert.equal(availableOptions(choices,[],row,[red,base[1]],1).length,0)
  assert.equal(availableOptions(choices,[{product_id:red,quantity:2}],row,base,0).length,0)
})
