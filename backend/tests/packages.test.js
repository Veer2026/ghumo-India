import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { createSessionToken } from '../src/auth/session.js'
import { packageInputSchema, parsePackageFilters } from '../src/packages/validation.js'

process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.FRONTEND_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const samplePackage = {
  id: 'package-1', slug: 'ayodhya-essentials', title: 'Ayodhya Essentials', pricePerPerson: '12999.00',
  durationDays: 3, durationNights: 2, isActive: true,
  destination: { id: 'destination-1', name: 'Ayodhya Dham', slug: 'ayodhya-dham' },
  itinerary: [{ dayNumber: 1, title: 'Arrival', activities: ['Station pickup'] }],
}

function createPackagePrisma(role = 'CUSTOMER') {
  return {
    user: { async findUnique() { return { id: 'user-1', role, name: 'Test User' } } },
    destination: { async findMany() { return [{ id: 'destination-1', name: 'Ayodhya Dham', slug: 'ayodhya-dham' }] } },
    package: {
      async findMany(args) { this.lastArgs = args; return [samplePackage] },
      async findFirst(args) { this.lastDetailArgs = args; return args.where.slug === samplePackage.slug ? samplePackage : null },
      async create({ data, include }) { this.lastCreate = { data, include }; return { ...samplePackage, ...data } },
      async update({ where, data }) { this.lastUpdate = { where, data }; return { ...samplePackage, ...data } },
      async delete({ where }) { this.lastDelete = where },
    },
  }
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

test('package filters validate ranges and constrain supported filter fields', () => {
  assert.equal(parsePackageFilters({ destination: 'ayodhya-dham', minPrice: '10000', maxPrice: '20000', minDuration: '2' }).success, true)
  assert.equal(parsePackageFilters({ minPrice: '22000', maxPrice: '10000' }).success, false)
  assert.equal(parsePackageFilters({ unknown: 'injection' }).success, false)
})

test('package data requires one unique itinerary day per travel day and secure image URLs', () => {
  const base = {
    destinationId: 'destination-1', slug: 'my-ayodhya-trip', title: 'My Ayodhya Trip', summary: 'A trip summary', description: 'A trip description',
    durationDays: 1, durationNights: 0, pricePerPerson: 1000, imageUrl: '/images/ayodhya.png', imageAlt: 'Temple at sunset',
    includedServices: ['Breakfast'], excludedServices: ['Travel to Ayodhya'],
    itinerary: [{ dayNumber: 1, title: 'Arrival', description: 'Arrive in the city.', activities: ['Check in'] }],
  }
  assert.equal(packageInputSchema.safeParse(base).success, true)
  assert.equal(packageInputSchema.safeParse({ ...base, imageUrl: 'http://unsafe.example/image.jpg' }).success, false)
  assert.equal(packageInputSchema.safeParse({ ...base, itinerary: [] }).success, false)
})

test('public package and destination APIs return data and apply filters', async (t) => {
  const prisma = createPackagePrisma()
  const baseUrl = await startApp(createApp({ prisma }), t)
  const health = await fetch(`${baseUrl}/api/health`)
  assert.equal(health.status, 200)
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(health.headers.get('x-frame-options'), 'DENY')
  const destinations = await fetch(`${baseUrl}/api/destinations`)
  assert.equal(destinations.status, 200)
  assert.equal((await destinations.json()).destinations[0].slug, 'ayodhya-dham')

  const listing = await fetch(`${baseUrl}/api/packages?destination=ayodhya-dham&minPrice=10000&maxDuration=4`)
  assert.equal(listing.status, 200)
  assert.equal((await listing.json()).packages[0].slug, 'ayodhya-essentials')
  assert.deepEqual(prisma.package.lastArgs.where, { isActive: true, destination: { is: { isActive: true, slug: 'ayodhya-dham' } }, pricePerPerson: { gte: 10000 }, durationDays: { lte: 4 } })

  const invalid = await fetch(`${baseUrl}/api/packages?minPrice=20000&maxPrice=10000`)
  assert.equal(invalid.status, 400)
  const injection = new URLSearchParams({ destination: "' OR 1=1 --" })
  const injectionResponse = await fetch(`${baseUrl}/api/packages?${injection}`)
  assert.equal(injectionResponse.status, 200)
  assert.equal(prisma.package.lastArgs.where.destination.is.slug, "' OR 1=1 --")
  const detail = await fetch(`${baseUrl}/api/packages/ayodhya-essentials`)
  assert.equal(detail.status, 200)
  assert.equal((await detail.json()).package.itinerary[0].dayNumber, 1)
})

test('package administration requires an authenticated Admin role', async (t) => {
  const prisma = createPackagePrisma('CUSTOMER')
  const baseUrl = await startApp(createApp({ prisma }), t)
  const blocked = await fetch(`${baseUrl}/api/admin/packages`, { headers: { cookie: `ghumo_session=${createSessionToken('user-1')}` } })
  assert.equal(blocked.status, 403)
  const unauthenticated = await fetch(`${baseUrl}/api/admin/packages`)
  assert.equal(unauthenticated.status, 401)
})

test('Admin can create, replace itinerary on update, and delete packages', async (t) => {
  const prisma = createPackagePrisma('ADMIN')
  const baseUrl = await startApp(createApp({ prisma }), t)
  const headers = { cookie: `ghumo_session=${createSessionToken('user-1')}`, origin: process.env.FRONTEND_URL, 'content-type': 'application/json' }
  const payload = {
    destinationId: 'destination-1', slug: 'my-ayodhya-trip', title: 'My Ayodhya Trip', summary: 'A trip summary', description: 'A trip description',
    durationDays: 1, durationNights: 0, pricePerPerson: 1000, currency: 'INR', imageUrl: '/images/ayodhya.png', imageAlt: 'Temple at sunset',
    includedServices: ['Breakfast'], excludedServices: ['Travel to Ayodhya'], isActive: true,
    itinerary: [{ dayNumber: 1, title: 'Arrival', description: 'Arrive in the city.', activities: ['Check in'] }],
  }
  const created = await fetch(`${baseUrl}/api/admin/packages`, { method: 'POST', headers, body: JSON.stringify(payload) })
  assert.equal(created.status, 201)
  assert.equal(prisma.package.lastCreate.data.itinerary.create.length, 1)
  const updated = await fetch(`${baseUrl}/api/admin/packages/package-1`, { method: 'PUT', headers, body: JSON.stringify(payload) })
  assert.equal(updated.status, 200)
  assert.deepEqual(prisma.package.lastUpdate.data.itinerary.deleteMany, {})
  const removed = await fetch(`${baseUrl}/api/admin/packages/package-1`, { method: 'DELETE', headers })
  assert.equal(removed.status, 204)
  assert.deepEqual(prisma.package.lastDelete, { id: 'package-1' })
})
