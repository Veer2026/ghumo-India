import assert from 'node:assert/strict'
import test from 'node:test'
import { bookingPrefill, packageApiFilters, tripSearchParams } from '../src/lib/tripSearch.js'

test('homepage search carries date and traveller count to package selection', () => {
  const params = tripSearchParams({ date: '2027-01-18', travellers: 4 })
  assert.deepEqual(Object.fromEntries(params), { destination: 'ayodhya-dham', travelDate: '2027-01-18', travellers: '4' })
})

test('only supported package filters are sent to the packages API', () => {
  assert.deepEqual(packageApiFilters(new URLSearchParams('destination=ayodhya-dham&travelDate=2027-01-18&travellers=4&minPrice=10000')), {
    destination: 'ayodhya-dham', minPrice: '10000',
  })
})

test('booking prefill clamps traveller count and rejects malformed calendar dates', () => {
  assert.deepEqual(bookingPrefill(new URLSearchParams('travelDate=2027-02-29&travellers=99')), { travelDate: '', travellerCount: 20 })
  assert.deepEqual(bookingPrefill(new URLSearchParams('travelDate=2028-02-29&travellers=2')), { travelDate: '2028-02-29', travellerCount: 2 })
  assert.deepEqual(bookingPrefill(new URLSearchParams('travellers=nope')), { travelDate: '', travellerCount: 1 })
})
