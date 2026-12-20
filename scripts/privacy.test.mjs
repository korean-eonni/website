import test from 'node:test'
import assert from 'node:assert/strict'
import {receipt, requestChoices, lifetime, browserChoices, currentVisit} from '../src/lib/visitMetrics.ts'

test('default denies, and consent receipt must be current and from this notice version', () => {
  const now = Date.now()
  for (const raw of ['', 'eonni_privacy=v0.11.'+now,'eonni_privacy=v1.11.'+(now-lifetime*1000),
    'eonni_privacy=v1.11.'+(now+3600000),'eonni_privacy=v1.11.invalid','fake_eonni_privacy=v1.11.'+now]) {
    assert.equal(receipt(raw,now),null)
    assert.deepEqual(requestChoices(new Headers({cookie:raw})),{analytics:false,ads:false})
  }
  assert.equal(browserChoices(),null)
  assert.equal(currentVisit(),null)
})
test('analytics and ad preferences are independent, privacy signals override previous grants',() => {
  for(const bits of ['00','10','01','11']) {
    const time=Date.now()
    const cookie='a=1; eonni_privacy=v1.'+bits+'.'+time+'; b=foo'
    assert.deepEqual(requestChoices(new Headers({cookie})),{analytics:bits[0]==='1',ads:bits[1]==='1',time})
    for(const name of ['sec-gpc','dnt']) assert.deepEqual(requestChoices(new Headers({cookie,[name]:'1'})),{analytics:false,ads:false})
  }
})
