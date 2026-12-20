// node --test scripts/paid-conversions.test.mjs
import { strict as assert } from 'node:assert'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

// No network, credentials, browser storage or production database.
function load(file, deps, globals) {
  const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8')
  const js = ts.transpileModule(source, { compilerOptions:{
    module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, jsx:ts.JsxEmit.ReactJSX,
  } }).outputText
  const out = {}
  const run = new Function('exports', 'require', ...Object.keys(globals), js)
  run(out, key => deps[key], ...Object.values(globals))
  return out
}

const env = {
  VERCEL_ENV:'production', ADS_PAID_IMPORT:'on', ADS_CUSTOMER_ID:'1234567890',
  ADS_UPLOAD_ACTION_ID:'2345', ADS_OAUTH_CLIENT_ID:'id', ADS_OAUTH_CLIENT_SECRET:'secret',
  ADS_OAUTH_REFRESH_TOKEN:'refresh', META_PAID_IMPORT:'on', META_CAPI_TOKEN:'token',
}
const stamp = Date.now()
const at = new Date(stamp - 86400000).toISOString()
const order = {
  id:'ORD-ABC-123', payment_status:'paid', status:'delivered', total_amount:'922.55',
  email:'private@example.test', phone:'private', payment_method:'cash_on_delivery',
  payment_confirmed_at:new Date(stamp - 1000).toISOString(),
  ad_attribution:JSON.stringify({ clicked_at:at, params:{ gclid:'test-click' } }),
  visit_source:JSON.stringify({ at, params:{ fbclid:'test-facebook' } }),
}
const headers = new Headers({'user-agent':'unit-test'})
function fixture(config = {}, fetch = () => { throw Error('unexpected network') }) {
  const deps = Object.fromEntries(['adAttribution','visitSource','metaPixel'].map(
    key => ['./' + key, load('lib/' + key + '.ts', {}, {})]))
  return load('lib/paidConversions.ts', deps, { process:{env:{...env, ...config}}, fetch })
}

test('ownership requires explicit production configuration, fresh clicks and no opt-out signal', () => {
  for (const cfg of [{VERCEL_ENV:'preview'}, {ADS_PAID_IMPORT:'', META_PAID_IMPORT:''},
    {ADS_OAUTH_REFRESH_TOKEN:'', META_CAPI_TOKEN:''}]) {
    assert.deepEqual(fixture(cfg).purchaseRoutes(order,headers), [])
  }
  const {purchaseRoutes} = fixture()
  assert.deepEqual(purchaseRoutes(order,new Headers({'sec-gpc':'1','user-agent':'test'})), [])
  assert.deepEqual(purchaseRoutes(order,headers,stamp + 31 * 86400000), [])
  assert.deepEqual(purchaseRoutes({},headers), [])
  assert.deepEqual(purchaseRoutes(order,new Headers()).map(r => r.channel), ['google'])
  assert.deepEqual(purchaseRoutes(order,headers).map(r => r.channel), ['google','meta'])
})

test('cash on delivery uses confirmed time, actual amount, stable ID, no contacts or raw source', () => {
  const {purchaseRoutes,payload} = fixture()
  const [google,meta] = purchaseRoutes(order,headers)
  const g = payload(google,order)
  const m = payload(meta,order)
  assert.deepEqual(g.events[0], { eventTimestamp:order.payment_confirmed_at, eventSource:'WEB',
    transactionId:order.id, conversionValue:922.55, currency:'UAH', adIdentifiers:{gclid:'test-click'} })
  assert.equal(g.destinations[0].productDestinationId,'2345')
  assert.equal(m.data[0].event_id,order.id)
  assert.equal(m.data[0].event_time,Math.floor(Date.parse(order.payment_confirmed_at)/1000))
  assert.equal(m.data[0].user_data.fbc,'fb.1.'+Date.parse(at)+'.test-facebook')
  assert.doesNotMatch(JSON.stringify([g,m]),/private|landing_url|referrer/)
  for (const change of [{payment_status:'pending'}, {payment_status:'refunded'}, {status:'cancelled'},
    {payment_status:'failed'}, {total_amount:0}, {payment_confirmed_at:null}]) {
    for (const r of [google,meta]) assert.equal(payload(r,{...order,...change}),null)
  }
  assert.equal(payload(meta,order,stamp + 7 * 86400000),null)
})

test('only explicit acknowledgments count, transient errors retry, ambiguous results need review', async () => {
  const stub = async url => url.includes('oauth2') ? Response.json({access_token:'mock'})
    : Response.json(url.includes('googleapis') ? {requestId:'ok'} : {events_received:1})
  const {deliver,purchaseRoutes} = fixture({},stub)
  const [google,meta] = purchaseRoutes(order,headers)
  for (const r of [google,meta]) assert.equal(await deliver(r,order),'accepted')
  for (const [status,outcome] of [[200,'review'],[403,'review'],[429,'retry'],[503,'retry']]) {
    assert.equal(await fixture({},async () => Response.json({}, {status})).deliver(meta,order),outcome)
  }
  assert.equal(await fixture().deliver(meta,order),'review')
  assert.equal(await fixture({ADS_UPLOAD_ACTION_ID:'998'},stub).deliver(google,order),'review')
})

test('browser retains payment notifications, independently suppresses server-owned channels', async () => {
  for (const [ads,atCheckout] of [[false,true],[true,false],[true,true]]) for (const serverChannels of [[],['google'],['meta'],['google','meta']]) {
    const storage = new Map([['eonni:await:' + order.id, String(Date.now())]])
    if (atCheckout) storage.set('eonni:ads-order:' + order.id,'1')
    const events = []
    const source = readFileSync(new URL('../src/components/analytics/PurchaseTracker.tsx', import.meta.url),'utf8')
    const js = ts.transpileModule(source + '\nexport { check }', {compilerOptions:{
      module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022,
    }}).outputText
    const out = {}
    const run = new Function('exports','require','fetch','localStorage','window',js)
    run(out, () => ({browserChoices:() => ({ads}),metaTrack:() => events.push('meta')}), async () =>
      Response.json({order,items:[],serverChannels}), {
      getItem:k => storage.get(k), setItem:(k,v) => storage.set(k,v), removeItem:k => storage.delete(k),
    }, {dispatchEvent:e => events.push(e.type), gtag:() => events.push('google')})
    await out.check(order.id)
    await out.check(order.id)
    assert.deepEqual(events,['eonni:paid', ...['google','meta'].filter(c => ads && atCheckout && !serverChannels.includes(c))])
    assert.equal(storage.has('eonni:await:' + order.id),false)
  }
})
