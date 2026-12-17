import { strict as assert } from 'node:assert'
import test from 'node:test'
import { events, parcel } from '../src/lib/npEvents.ts'

test('tracking: reservation, first scan, arrival, returns, amount and money transfer',()=>{
  const status = (StatusCode,RedeliverySum='120')=>events({StatusCode,RedeliverySum},120)
  for (const code of [1,2,3,102,103,999]) assert(!status(code).accepted)
  for (const code of [4,5,6,7,8,41]) {
    assert(status(code).accepted)
    assert(!status(code).received)
    assert(!status(code).collected)
  }
  assert(status(9).received)
  assert(!status(9).collected)
  assert(!status(10,'10').collected)
  assert(!status(11,'').collected)
  assert(status(10).collected)
  assert(status(11).collected)
})
test('package validation',()=>{
  assert(!parcel(0,10,10,10,false))
  assert(!parcel(1,41,60,30,true))
  assert(!parcel(21,20,40,15,true))
  assert.equal(parcel(1,20,30,10,true).volumetricVolume,'0.006')
})
