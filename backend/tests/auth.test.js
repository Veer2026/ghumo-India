import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import test from 'node:test'
import bcrypt from 'bcryptjs'
import { createApp } from '../src/app.js'
import { assertAuthConfiguration, SESSION_COOKIE, sessionCookieOptions } from '../src/auth/session.js'

process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.FRONTEND_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

function createMemoryPrisma() {
  const users = []
  return {
    users,
    user: {
      async findFirst({ where }) {
        return users.find((user) => where.OR.some((condition) => Object.entries(condition).every(([key, value]) => user[key] === value))) ?? null
      },
      async findUnique({ where }) {
        return users.find((user) => Object.entries(where).every(([key, value]) => user[key] === value)) ?? null
      },
      async create({ data }) {
        if (users.some((user) => user.email === data.email || user.phone === data.phone)) {
          const error = new Error('Unique constraint failed')
          error.code = 'P2002'
          error.meta = { target: users.some((user) => user.phone === data.phone) ? ['phone'] : ['email'] }
          throw error
        }
        const user = { id: `user-${users.length + 1}`, createdAt: new Date(), ...data }
        users.push(user)
        return { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, createdAt: user.createdAt }
      },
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

function requestOptions(body, extraHeaders = {}) {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: process.env.FRONTEND_URL, ...extraHeaders },
    body: JSON.stringify(body),
  }
}

test('registration validates fields and never stores or returns a plain-text password', async (t) => {
  const prisma = createMemoryPrisma()
  const baseUrl = await startApp(createApp({ prisma }), t)
  const invalid = await fetch(`${baseUrl}/api/auth/register`, requestOptions({ name: 'A', email: 'bad', mobile: '123', password: 'short' }))
  assert.equal(invalid.status, 400)
  assert.ok((await invalid.json()).fields.password)
  assert.equal(prisma.users.length, 0)

  const response = await fetch(`${baseUrl}/api/auth/register`, requestOptions({
    name: '  Asha Sharma  ', email: 'ASHA@example.com', mobile: '98765 43210', password: 'a-secure-passphrase-48',
  }))
  assert.equal(response.status, 201)
  const result = await response.json()
  assert.equal(result.user.email, 'asha@example.com')
  assert.equal(result.user.mobile, '+919876543210')
  assert.equal(result.user.role, 'CUSTOMER')
  assert.equal('passwordHash' in result.user, false)
  assert.equal(prisma.users.length, 1)
  assert.notEqual(prisma.users[0].passwordHash, 'a-secure-passphrase-48')
  assert.equal(await bcrypt.compare('a-secure-passphrase-48', prisma.users[0].passwordHash), true)
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)
  assert.match(response.headers.get('set-cookie'), /SameSite=Lax/i)
})

test('registration rejects duplicate email and mobile and disallows public role assignment', async (t) => {
  const prisma = createMemoryPrisma()
  const baseUrl = await startApp(createApp({ prisma }), t)
  const first = await fetch(`${baseUrl}/api/auth/register`, requestOptions({ name: 'Asha Sharma', email: 'asha@example.com', mobile: '9876543210', password: 'a-secure-passphrase-48' }))
  assert.equal(first.status, 201)

  const duplicateEmail = await fetch(`${baseUrl}/api/auth/register`, requestOptions({ name: 'Asha Sharma', email: 'ASHA@example.com', mobile: '9876543211', password: 'a-secure-passphrase-48' }))
  assert.equal(duplicateEmail.status, 409)
  assert.equal((await duplicateEmail.json()).fields.email, 'This email is already registered.')

  const duplicateMobile = await fetch(`${baseUrl}/api/auth/register`, requestOptions({ name: 'Asha Sharma', email: 'other@example.com', mobile: '9876543210', password: 'a-secure-passphrase-48' }))
  assert.equal(duplicateMobile.status, 409)

  const roleEscalation = await fetch(`${baseUrl}/api/auth/register`, requestOptions({ name: 'Malicious User', email: 'admin@example.com', mobile: '9876543212', password: 'a-secure-passphrase-48', role: 'ADMIN' }))
  assert.equal(roleEscalation.status, 400)
  assert.equal(prisma.users.length, 1)
})

test('login uses a generic credential error and issues an HttpOnly session cookie on success', async (t) => {
  const prisma = createMemoryPrisma()
  const baseUrl = await startApp(createApp({ prisma }), t)
  await fetch(`${baseUrl}/api/auth/register`, requestOptions({ name: 'Asha Sharma', email: 'asha@example.com', mobile: '9876543210', password: 'a-secure-passphrase-48' }))

  const wrongPassword = await fetch(`${baseUrl}/api/auth/login`, requestOptions({ email: 'asha@example.com', password: 'wrong-password' }))
  const unknownEmail = await fetch(`${baseUrl}/api/auth/login`, requestOptions({ email: 'unknown@example.com', password: 'wrong-password' }))
  assert.equal(wrongPassword.status, 401)
  assert.deepEqual(await wrongPassword.json(), await unknownEmail.json())

  const response = await fetch(`${baseUrl}/api/auth/login`, requestOptions({ email: 'ASHA@example.com', password: 'a-secure-passphrase-48' }))
  assert.equal(response.status, 200)
  assert.match(response.headers.get('set-cookie'), new RegExp(`^${SESSION_COOKIE}=`))
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)
  assert.equal('token' in await response.json(), false)

  prisma.users[0].isActive = false
  const disabled = await fetch(`${baseUrl}/api/auth/login`, requestOptions({ email: 'asha@example.com', password: 'a-secure-passphrase-48' }))
  assert.equal(disabled.status, 401)
  assert.equal(disabled.headers.get('set-cookie'), null)
})

test('protected profile route requires a valid cookie and returns only safe user fields', async (t) => {
  const prisma = createMemoryPrisma()
  const baseUrl = await startApp(createApp({ prisma }), t)
  const registered = await fetch(`${baseUrl}/api/auth/register`, requestOptions({ name: 'Asha Sharma', email: 'asha@example.com', mobile: '9876543210', password: 'a-secure-passphrase-48' }))
  const cookie = registered.headers.get('set-cookie').split(';')[0]

  const anonymous = await fetch(`${baseUrl}/api/auth/me`)
  assert.equal(anonymous.status, 401)
  const profile = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } })
  assert.equal(profile.status, 200)
  const data = await profile.json()
  assert.equal(data.user.email, 'asha@example.com')
  assert.equal('passwordHash' in data.user, false)
})

test('trusted-origin check rejects cross-site state changes', async (t) => {
  const baseUrl = await startApp(createApp({ prisma: createMemoryPrisma() }), t)
  const response = await fetch(`${baseUrl}/api/auth/register`, requestOptions({
    name: 'Asha Sharma', email: 'asha@example.com', mobile: '9876543210', password: 'a-secure-passphrase-48',
  }, { origin: 'https://attacker.example' }))
  assert.equal(response.status, 403)
  const missingOrigin = await fetch(`${baseUrl}/api/auth/register`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Asha Sharma', email: 'asha@example.com', mobile: '9876543210', password: 'a-secure-passphrase-48' }) })
  assert.equal(missingOrigin.status, 403)
})

test('role middleware checks the current database role, not a role supplied by the client', async (t) => {
  const prisma = createMemoryPrisma()
  const baseUrl = await startApp(createApp({ prisma }), t)
  const registration = await fetch(`${baseUrl}/api/auth/register`, requestOptions({ name: 'Asha Sharma', email: 'asha@example.com', mobile: '9876543210', password: 'a-secure-passphrase-48' }))
  const user = prisma.users[0]
  const cookie = registration.headers.get('set-cookie').split(';')[0]
  assert.equal((await fetch(`${baseUrl}/api/auth/admin`, { headers: { cookie } })).status, 403)
  assert.equal((await fetch(`${baseUrl}/api/auth/staff`, { headers: { cookie } })).status, 403)

  user.role = 'STAFF'
  const staff = await fetch(`${baseUrl}/api/auth/staff`, { headers: { cookie } })
  assert.equal(staff.status, 200)
  assert.equal((await staff.json()).user.role, 'STAFF')
  user.role = 'ADMIN'
  const elevated = await fetch(`${baseUrl}/api/auth/admin`, { headers: { cookie } })
  assert.equal(elevated.status, 200)
  assert.equal((await elevated.json()).user.role, 'ADMIN')
  assert.equal(registration.status, 201)
})

test('production auth configuration rejects the example secret and marks cookies Secure', () => {
  const original = {
    databaseUrl: process.env.DATABASE_URL,
    frontendUrl: process.env.FRONTEND_URL,
    jwtSecret: process.env.JWT_SECRET,
    nodeEnv: process.env.NODE_ENV,
    databaseSsl: process.env.DATABASE_SSL,
  }
  process.env.DATABASE_URL = 'mysql://test:test@127.0.0.1:3306/ghumo_india'
  process.env.FRONTEND_URL = 'https://travel.example'
  process.env.JWT_SECRET = randomBytes(48).toString('hex')
  process.env.NODE_ENV = 'production'
  delete process.env.DATABASE_SSL

  assert.doesNotThrow(assertAuthConfiguration)
  assert.equal(sessionCookieOptions().httpOnly, true)
  assert.equal(sessionCookieOptions().secure, true)

  process.env.JWT_SECRET = 'replace-with-a-known-example-secret-that-is-long-enough'
  assert.throws(assertAuthConfiguration, /Replace the example JWT_SECRET/)
  process.env.JWT_SECRET = randomBytes(48).toString('hex')
  process.env.DATABASE_URL = 'mysql://test:test@db.example.com:3306/ghumo_india'
  assert.throws(assertAuthConfiguration, /DATABASE_SSL=true/)
  process.env.DATABASE_SSL = 'true'
  assert.doesNotThrow(assertAuthConfiguration)

  for (const [key, value] of Object.entries({
    DATABASE_URL: original.databaseUrl,
    FRONTEND_URL: original.frontendUrl,
    JWT_SECRET: original.jwtSecret,
    NODE_ENV: original.nodeEnv,
    DATABASE_SSL: original.databaseSsl,
  })) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

test('logout clears the session cookie', async (t) => {
  const baseUrl = await startApp(createApp({ prisma: createMemoryPrisma() }), t)
  const response = await fetch(`${baseUrl}/api/auth/logout`, requestOptions({}))
  assert.equal(response.status, 204)
  assert.match(response.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i)
})
