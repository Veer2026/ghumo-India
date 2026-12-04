import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app.js'
import { createSessionToken } from '../src/auth/session.js'

process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.FRONTEND_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

function createPrisma(role = 'ADMIN') {
  return {
    user: {
      async findUnique() { return { id: 'admin-1', role, name: 'Admin User', isActive: true } },
      async count({ where }) { this.lastCount = where; return 23 },
      async findMany(args) { this.lastQuery = args; return [{ id: 'customer-1', name: 'Asha', email: 'asha@example.test', isActive: true, _count: { bookings: 2 } }] },
      async create({ data }) { this.created = data; return { id: 'staff-1', name: data.name, email: data.email, phone: data.phone, isActive: data.isActive, createdAt: new Date() } },
    },
    booking: {
      async count({ where } = {}) { this.lastWhere = where; return where?.status === 'PENDING' ? 3 : 41 },
      async findMany(args) { this.lastQuery = args; return [{ reference: 'GHI-TEST', totalAmount: '1200.00', currency: 'INR', user: { name: 'Asha', email: 'asha@example.test' } }] },
    },
    payment: {
      async aggregate() { return { _sum: { amount: '24000.00' }, _count: 5 } },
      async findMany() { return [] },
      async count() { return 5 },
    },
  }
}

async function startApp(app, t) {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => { server.closeAllConnections(); await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())) })
  return `http://127.0.0.1:${server.address().port}`
}

test('admin overview is role-protected and reports only captured payment revenue', async (t) => {
  const prisma = createPrisma('ADMIN')
  const baseUrl = await startApp(createApp({ prisma }), t)
  const denied = await fetch(`${baseUrl}/api/admin/overview`)
  assert.equal(denied.status, 401)
  const headers = { cookie: `ghumo_session=${createSessionToken('admin-1')}` }
  const response = await fetch(`${baseUrl}/api/admin/overview`, { headers })
  assert.equal(response.status, 200)
  const { overview } = await response.json()
  assert.equal(overview.totalBookings, 41)
  assert.equal(overview.totalCustomers, 23)
  assert.equal(overview.pendingBookings, 3)
  assert.equal(overview.verifiedRevenue, '24000.00')
})

test('customer role cannot access admin APIs and customer listing supports search and pagination', async (t) => {
  const prisma = createPrisma('CUSTOMER')
  const baseUrl = await startApp(createApp({ prisma }), t)
  const customerCookie = `ghumo_session=${createSessionToken('admin-1')}`
  const forbidden = await fetch(`${baseUrl}/api/admin/customers`, { headers: { cookie: customerCookie } })
  assert.equal(forbidden.status, 403)

  prisma.user.findUnique = async () => ({ id: 'admin-1', role: 'ADMIN', name: 'Admin User', isActive: true })
  const response = await fetch(`${baseUrl}/api/admin/customers?page=2&pageSize=5&search=asha&status=active`, { headers: { cookie: customerCookie } })
  assert.equal(response.status, 200)
  const result = await response.json()
  assert.equal(result.customers[0].name, 'Asha')
  assert.equal(result.pagination.page, 2)
  assert.equal(result.pagination.pageSize, 5)
  assert.equal(result.pagination.total, 23)
  assert.deepEqual(prisma.user.lastQuery.where.OR, [{ name: { contains: 'asha' } }, { email: { contains: 'asha' } }, { phone: { contains: 'asha' } }])
})

test('admin creates staff with a bcrypt hash and the public enquiry endpoint validates and stores messages', async (t) => {
  const prisma = createPrisma('ADMIN')
  prisma.contactEnquiry = { async create({ data }) { this.created = data; return { id: 'enquiry-1', status: 'NEW', createdAt: new Date() } } }
  const baseUrl = await startApp(createApp({ prisma }), t)
  const adminHeaders = { cookie: `ghumo_session=${createSessionToken('admin-1')}`, origin: process.env.FRONTEND_URL, 'content-type': 'application/json' }
  const staffPassword = 'temporary phrase with twelve chars'
  const staffResponse = await fetch(`${baseUrl}/api/admin/staff`, { method: 'POST', headers: adminHeaders, body: JSON.stringify({ name: 'Trip Coordinator', email: 'staff@example.test', phone: '+919876543210', password: staffPassword }) })
  assert.equal(staffResponse.status, 201)
  const staff = await staffResponse.json()
  assert.equal(staff.staff.passwordHash, undefined)
  assert.equal(prisma.user.created.role, 'STAFF')
  assert.notEqual(prisma.user.created.passwordHash, staffPassword)
  assert.equal(await bcrypt.compare(staffPassword, prisma.user.created.passwordHash), true)

  const invalid = await fetch(`${baseUrl}/api/enquiries`, { method: 'POST', headers: { origin: process.env.FRONTEND_URL, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'X', email: 'bad', subject: '', message: 'no' }) })
  assert.equal(invalid.status, 400)
  const enquiryResponse = await fetch(`${baseUrl}/api/enquiries`, { method: 'POST', headers: { origin: process.env.FRONTEND_URL, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Asha Sharma', email: 'asha@example.test', phone: '+919876543210', subject: 'Ayodhya package question', message: 'Please share details about the Ayodhya family travel package.' }) })
  assert.equal(enquiryResponse.status, 201)
  assert.equal(prisma.contactEnquiry.created.email, 'asha@example.test')
})
