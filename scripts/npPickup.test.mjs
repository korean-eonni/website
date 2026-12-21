import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pickupPage } from '../src/lib/npPickup.ts'

function point(n, category = 'Branch', street = 'Велика, 11') {
  return { Number: n, Ref: 'ref' + n, Description: '№' + n + ' ' + street, CategoryOfWarehouse: category }
}

function mockCarrier(t, fn) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (_, init) => {
    const args = JSON.parse(init.body)
    assert.equal(args.calledMethod, 'getWarehouses')
    assert.ok(init.signal)
    calls.push(args.methodProperties)
    return fn(args.methodProperties, calls.length)
  })
  return calls
}
const result = (data, totalCount = data.length) => Response.json({ success: true, data, info: { totalCount } })

test('large city only requests one page, deduplicates, caches and isolates cities and kinds', async t => {
  const calls = mockCarrier(t, ({ CategoryOfWarehouse, Page }) => result([
    point(900, 'Fulfillment'), point(Page), point(999, 'DropOff'), point(1001, 'Postomat')
  ], CategoryOfWarehouse === 'Warehouse' ? 158 : 7400))
  const first = () => pickupPage('test-a', 'branch', '', 1)
  const [a, b] = await Promise.all([first(), first()])
  assert.deepEqual(a, b)
  assert.equal(a.hasMore, true)
  assert.deepEqual(a.warehouses.map(w => w.Number), ['1', '999'])
  await first()
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0], { CityRef: 'test-a', CategoryOfWarehouse: 'Warehouse', Page: 1, Limit: 100 })
  assert.equal((await pickupPage('test-a', 'branch', '', 2)).hasMore, false)
  const locker = await pickupPage('test-a', 'postomat', '', 1)
  assert.deepEqual(locker.warehouses.map(w => w.Number), ['1001'])
  await pickupPage('test-b', 'branch', '', 1)
  assert.equal(calls.length, 4)
  assert.equal(calls[2].CategoryOfWarehouse, 'Postomat')
  assert.equal(calls[3].CityRef, 'test-b')
})

test('number lookup is independent of first page and does not match house numbers', async t => {
  const calls = mockCarrier(t, () => result([point(1), point(543), point(5432)]))
  const r = await pickupPage('test-n', 'branch', '№ 543', 1)
  assert.equal(calls[0].FindByString, '№543')
  assert.deepEqual(r.warehouses.map(w => w.Number), ['543', '5432'])
})

test('street name, apostrophe and house number work together', async t => {
  const calls = mockCarrier(t, () => result([point(1, 'Branch', "Лук’янівська, 17"), point(2)]))
  const r = await pickupPage('test-st', 'branch', "Лук'янівська 17", 1)
  assert.equal(calls[0].FindByString, 'янівська')
  assert.deepEqual(r.warehouses.map(w => w.Number), ['1'])
})

test('one automatic retry on transient error but no retries on a genuine empty result', async t => {
  const calls = mockCarrier(t, (_, n) => n === 1 ? new Response(null, { status: 503 }) : result([]))
  const r = await pickupPage('test-r', 'branch', '', 1)
  assert.deepEqual(r, { warehouses: [], hasMore: false })
  assert.equal(calls.length, 2)
})

test('failed later page cannot invalidate earlier results or poison retry', async t => {
  const calls = mockCarrier(t, ({ Page }, n) => n >= 2 && n <= 4
    ? Response.json({ success: false }) : result([point(Page)], 150))
  const first = await pickupPage('test-recover', 'branch', '', 1)
  await assert.rejects(pickupPage('test-recover', 'branch', '', 2))
  assert.equal(calls.length, 4)
  assert.deepEqual(await pickupPage('test-recover', 'branch', '', 1), first)
  assert.equal((await pickupPage('test-recover', 'branch', '', 2)).warehouses[0].Number, '2')
  assert.equal(calls.length, 5)
})
