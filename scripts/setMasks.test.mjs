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
const shared = {}
const recipes = JSON.parse(readFileSync(new URL('../src/lib/boxRecipes.json',import.meta.url),'utf8'))
const sharedCode = readFileSync(new URL('../src/lib/sharedStock.ts',import.meta.url),'utf8')
new Function('exports','require',ts.transpile(sharedCode,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}))(shared,
  id=>id==='./boxRecipes.json'?{__esModule:true,default:recipes}:id==='./setMasks'?masks:{})
test('All 18 current sets have recipes, with their actual masks',()=>{
  assert.equal(Object.keys(recipes).length,18)
  for(const [key,parts] of Object.entries(recipes)){
    for(const mask of defaultMasks(key)) assert.equal(parts[mask],1,key)
  }
})
test('Single items, multiple sets and mask replacements draw from the same stock',()=>{
  const lip='torriden-solid-in-ceramide-lip-essence-е-123'
  const cart=[box,'eonni-gift-dreamy-evening','eonni-gift-five-nights',lip].map(product_id=>({product_id,quantity:1}))
  const stocks=Array.from(shared.neededStock(cart).keys(),id=>({id,is_active:1,stock_quantity:id===lip?4:30,pack_size:1,open_units:0,coming_soon:0}))
  assert.equal(shared.shortage(cart,stocks),null)
  assert.equal(shared.shortage([{product_id:box,quantity:4}],stocks),null)
  assert.match(shared.shortage([...cart,cart[0]],stocks),/Torriden/)
  const parts=shared.boxParts(box,[red,base[1]])
  assert.equal(parts[red],1)
  assert.equal(parts[base[0]],undefined)
  assert.equal(parts[lip],1)
})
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
