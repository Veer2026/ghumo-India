import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { createSessionToken } from '../src/auth/session.js'
import { bookingInputSchema, parseBookingRequest } from '../src/bookings/validation.js'

process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.FRONTEND_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const futureDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
const idempotencyKey = '01010101-0101-4101-8101-010101010101'

function selectBooking(item, select) {
  return Object.fromEntries(Object.entries(select).flatMap(([key, selection]) => {
    if (selection === true) return [[key, item[key]]]
    if (!selection || !item[key]) return []
    if (key === 'travellers') return [[key, item.travellers.map(({ id, fullName, age }) => ({ id, fullName, age }))]]
    if (key === 'package') return [[key, item.package]]
    return []
  }))
}

function validBooking() {
  return {
    packageId: 'package-1', travelDate: futureDate, travellerCount: 2,
    travellers: [{ fullName: 'Asha Sharma', age: 32 }, { fullName: 'Rohan Sharma', age: 35 }],
    hotelPreference: 'STANDARD', hotelNotes: '', arrivalMode: 'RAILWAY_STATION', arrivalLocation: 'Ayodhya Cantt', arrivalReference: '12345',
    arrivalAt: null, pickupRequested: true, pickupDetails: 'Ayodhya Cantt main gate', dropoffRequested: false, dropoffDetails: '',
  }
}

function createBookingPrisma(role = 'CUSTOMER') {
  const bookings = []
  const prisma = {
    bookings,
    user: { async findUnique({ where }) { return { id: where.id, role, name: 'Asha Sharma' } } },
    package: {
      async findFirst() { return { id: 'package-1', title: 'Ayodhya Essentials', pricePerPerson: '12999.00', currency: 'INR' } },
    },
    booking: {
      async findUnique({ where, select }) {
        const item = bookings.find((booking) => booking.idempotencyKey === where.idempotencyKey)
        return item ? selectBooking(item, select) : null
      },
      async create({ data, select }) {
        const item = {
          id: `booking-${bookings.length + 1}`,
          ...data,
          userId: data.userId,
          package: { id: data.packageId, slug: 'ayodhya-essentials', title: data.packageTitle, destination: { name: 'Ayodhya Dham' } },
          travellers: data.travellers.create.map((traveller, index) => ({ id: `traveller-${index + 1}`, ...traveller })),
          createdAt: new Date(), updatedAt: new Date(),
        }
        bookings.push(item)
        return selectBooking(item, select)
      },
      async findMany({ where, select }) { return bookings.filter((item) => !where?.userId || item.userId === where.userId).reverse().map((item) => selectBooking(item, select)) },
      async findFirst({ where, select }) {
        const item = bookings.find((booking) => (!where.reference || booking.reference === where.reference) && (!where.id || booking.id === where.id) && (!where.userId || booking.userId === where.userId))
        return item ? selectBooking(item, select) : null
      },
      async updateMany({ where, data }) {
        const item = bookings.find((booking) => booking.id === where.id && booking.status === where.status)
        if (!item) return { count: 0 }
        Object.assign(item, data)
        return { count: 1 }
      },
    },
  }
  return prisma
}

async function startApp(app, t) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    server.closeAllConnections()
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  })
  return `http://127.0.0.1:${server.address().port}`
}

function bookingRequestOptions(method, body, idempotency = idempotencyKey) {
  return {
    method,
    headers: {
      'content-type': 'application/json',
      origin: process.env.FRONTEND_URL,
      cookie: `ghumo_session=${createSessionToken('customer-1')}`,
      ...(idempotency ? { 'Idempotency-Key': idempotency } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  }
}

test('booking validation rejects past/impossible dates, missing travellers, and incomplete transfer requests', () => {
  const pastDate = new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10)
  assert.equal(bookingInputSchema.safeParse(validBooking()).success, true)
  assert.equal(bookingInputSchema.safeParse({ ...validBooking(), travelDate: pastDate }).success, false)
  assert.equal(bookingInputSchema.safeParse({ ...validBooking(), travelDate: '2026-02-30' }).success, false)
  assert.equal(bookingInputSchema.safeParse({ ...validBooking(), travellers: [{ fullName: '', age: 30 }] }).success, false)
  assert.equal(bookingInputSchema.safeParse({ ...validBooking(), pickupDetails: '' }).success, false)
  assert.equal(parseBookingRequest(validBooking(), undefined).success, false)
})

test('customer booking endpoints require authentication and Customer role', async (t) => {
  const baseUrl = await startApp(createApp({ prisma: createBookingPrisma() }), t)
  const unauthenticated = await fetch(`${baseUrl}/api/bookings`)
  assert.equal(unauthenticated.status, 401)
  const adminUrl = await startApp(createApp({ prisma: createBookingPrisma('ADMIN') }), t)
  const wrongRole = await fetch(`${adminUrl}/api/bookings`, { headers: { cookie: `ghumo_session=${createSessionToken('customer-1')}` } })
  assert.equal(wrongRole.status, 403)
})

test('a confirmed booking snapshots server pricing, travellers and remains unpaid', async (t) => {
  const prisma = createBookingPrisma()
  const baseUrl = await startApp(createApp({ prisma }), t)
  const response = await fetch(`${baseUrl}/api/bookings`, bookingRequestOptions('POST', validBooking()))
  assert.equal(response.status, 201)
  const { booking } = await response.json()
  assert.match(booking.reference, /^GHI-[A-F0-9]{14}$/)
  assert.equal(booking.totalAmount.toString(), '25998')
  assert.equal(booking.pricePerPerson.toString(), '12999')
  assert.equal(booking.status, 'CONFIRMED')
  assert.equal(booking.paymentStatus, 'UNPAID')
  assert.equal(booking.travellers.length, 2)
  assert.equal(prisma.bookings.length, 1)
})

test('booking requests are idempotent and history is scoped to the signed-in customer', async (t) => {
  const prisma = createBookingPrisma()
  const baseUrl = await startApp(createApp({ prisma }), t)
  const first = await fetch(`${baseUrl}/api/bookings`, bookingRequestOptions('POST', validBooking()))
  const firstBooking = (await first.json()).booking
  const duplicate = await fetch(`${baseUrl}/api/bookings`, bookingRequestOptions('POST', validBooking()))
  assert.equal(duplicate.status, 200)
  assert.equal((await duplicate.json()).booking.reference, firstBooking.reference)
  assert.equal(prisma.bookings.length, 1)

  const history = await fetch(`${baseUrl}/api/bookings`, { headers: { cookie: `ghumo_session=${createSessionToken('customer-1')}` } })
  assert.equal((await history.json()).bookings.length, 1)
  const detail = await fetch(`${baseUrl}/api/bookings/${firstBooking.reference}`, { headers: { cookie: `ghumo_session=${createSessionToken('customer-1')}` } })
  assert.equal(detail.status, 200)
  assert.equal((await detail.json()).booking.paymentStatus, 'UNPAID')
  const hidden = await fetch(`${baseUrl}/api/bookings/${firstBooking.reference}`, { headers: { cookie: `ghumo_session=${createSessionToken('someone-else')}` } })
  assert.equal(hidden.status, 404)
})

test('only Admin can update allowed trip statuses, and status updates never change payment state', async (t) => {
  const prisma = createBookingPrisma()
  prisma.bookings.push({
    id: 'booking-status', userId: 'customer-1', reference: 'GHI-0123456789ABCD', idempotencyKey: '02010101-0101-4101-8101-010101010101',
    packageId: 'package-1', packageTitle: 'Ayodhya Essentials', travelDate: new Date(`${futureDate}T00:00:00Z`), travellerCount: 1,
    hotelPreference: 'STANDARD', arrivalMode: 'RAILWAY_STATION', arrivalLocation: 'Ayodhya Cantt', arrivalAt: null,
    pickupRequested: false, dropoffRequested: false, pricePerPerson: '12999', totalAmount: '12999', currency: 'INR',
    status: 'CONFIRMED', paymentStatus: 'UNPAID', travellers: [],
    package: { id: 'package-1', slug: 'ayodhya-essentials', title: 'Ayodhya Essentials', destination: { name: 'Ayodhya Dham' } },
    createdAt: new Date(), updatedAt: new Date(),
  })
  const customerUrl = await startApp(createApp({ prisma }), t)
  const customerPatch = await fetch(`${customerUrl}/api/admin/bookings/GHI-0123456789ABCD/status`, bookingRequestOptions('PATCH', { status: 'COMPLETED' }))
  assert.equal(customerPatch.status, 403)

  prisma.user.findUnique = async ({ where }) => ({ id: where.id, role: 'ADMIN', name: 'Admin' })
  const adminUrl = await startApp(createApp({ prisma }), t)
  const headers = { cookie: `ghumo_session=${createSessionToken('admin-1')}`, origin: process.env.FRONTEND_URL, 'content-type': 'application/json' }
  const completed = await fetch(`${adminUrl}/api/admin/bookings/GHI-0123456789ABCD/status`, { method: 'PATCH', headers, body: JSON.stringify({ status: 'COMPLETED' }) })
  assert.equal(completed.status, 200)
  const updatedBooking = (await completed.json()).booking
  assert.equal(updatedBooking.status, 'COMPLETED')
  assert.equal(updatedBooking.paymentStatus, 'UNPAID')
  const invalidTransition = await fetch(`${adminUrl}/api/admin/bookings/GHI-0123456789ABCD/status`, { method: 'PATCH', headers, body: JSON.stringify({ status: 'CANCELLED' }) })
  assert.equal(invalidTransition.status, 409)
  const paymentAttempt = await fetch(`${adminUrl}/api/admin/bookings/GHI-0123456789ABCD/status`, { method: 'PATCH', headers, body: JSON.stringify({ status: 'PAID' }) })
  assert.equal(paymentAttempt.status, 400)
  assert.equal(prisma.bookings[0].paymentStatus, 'UNPAID')
})
