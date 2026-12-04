import assert from 'node:assert/strict'
import { createHmac, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import { createApp } from '../src/app.js'
import { createSessionToken } from '../src/auth/session.js'

process.env.JWT_SECRET = randomBytes(48).toString('hex')
process.env.FRONTEND_URL = 'http://localhost:5173'
process.env.NODE_ENV = 'test'
process.env.RAZORPAY_MODE = 'test'
process.env.RAZORPAY_KEY_ID = 'rzp_test_public_key'
process.env.RAZORPAY_KEY_SECRET = 'razorpay_test_secret'
process.env.RAZORPAY_WEBHOOK_SECRET = 'razorpay_test_webhook_secret'

function makeTestState() {
  const state = {
    booking: {
      id: 'booking-1', reference: 'GHI-REFERENCE1', userId: 'customer-1', packageTitle: 'Ayodhya Essentials',
      status: 'CONFIRMED', paymentStatus: 'UNPAID', totalAmount: '12999.00', currency: 'INR',
    },
    payments: [],
    webhookEvents: [],
    refunds: [],
  }
  const prisma = {
    state,
    $transaction: async (callback) => callback(prisma),
    user: { async findUnique({ where }) { return { id: where.id, name: 'Asha Sharma', email: 'asha@example.com', phone: '+919876543210', role: 'CUSTOMER' } } },
    booking: {
      async findFirst({ where }) { return where.reference === state.booking.reference && (!where.userId || where.userId === state.booking.userId) ? { ...state.booking } : null },
      async updateMany({ where, data }) {
        const eligible = (!where.paymentStatus || (typeof where.paymentStatus === 'string'
          ? state.booking.paymentStatus === where.paymentStatus
          : where.paymentStatus.in?.includes(state.booking.paymentStatus) || (where.paymentStatus.not && state.booking.paymentStatus !== where.paymentStatus.not)))
        if (where.id !== state.booking.id || !eligible) return { count: 0 }
        Object.assign(state.booking, data)
        return { count: 1 }
      },
      async findUnique() { return { ...state.booking } },
    },
    payment: {
      async create({ data }) {
        const payment = { id: `attempt-${state.payments.length + 1}`, provider: 'RAZORPAY', providerOrderId: null, providerPaymentId: null, ...data, createdAt: new Date(), capturedAt: null }
        state.payments.push(payment)
        return payment
      },
      async findFirst({ where }) {
        if (where.providerOrderId) {
          const payment = state.payments.find((item) => item.providerOrderId === where.providerOrderId)
          return payment && state.booking.userId === where.booking.userId ? { ...payment, booking: { ...state.booking } } : null
        }
        return state.payments.filter((item) => item.bookingId === where.bookingId && where.status.in.includes(item.status)).sort((a, b) => b.createdAt - a.createdAt)[0] ?? null
      },
      async findUnique({ where }) { return state.payments.find((item) => item.id === where.id || item.providerOrderId === where.providerOrderId || item.providerPaymentId === where.providerPaymentId) ?? null },
      async update({ where, data }) {
        const payment = state.payments.find((item) => item.id === where.id)
        if (!payment) throw new Error('Payment record not found')
        Object.assign(payment, data)
        return payment
      },
      async updateMany({ where, data }) {
        const payment = state.payments.find((item) => item.id === where.id && where.status.in.includes(item.status))
        if (!payment) return { count: 0 }
        Object.assign(payment, data)
        return { count: 1 }
      },
      async count({ where }) { return state.payments.filter((item) => item.bookingId === where.bookingId && item.id !== where.id.not && where.status.in.includes(item.status)).length },
    },
    paymentWebhookEvent: {
      async findUnique({ where }) { return state.webhookEvents.find((item) => item.eventId === where.eventId) ?? null },
      async create({ data }) { state.webhookEvents.push(data); return data },
    },
    refund: {
      async upsert({ where, create, update }) {
        const existing = state.refunds.find((item) => item.providerRefundId === where.providerRefundId)
        if (existing) Object.assign(existing, update)
        else state.refunds.push(create)
        return existing ?? create
      },
    },
  }
  return prisma
}

function makeGateway() {
  const calls = { orderRequests: [], payments: new Map(), nextOrder: 1 }
  return {
    calls,
    publicKeyId() { return process.env.RAZORPAY_KEY_ID },
    async createOrder(data) {
      calls.orderRequests.push(data)
      return { id: `order_test_${calls.nextOrder++}`, amount: data.amount, currency: data.currency, receipt: data.receipt }
    },
    async fetchPayment(paymentId) { return calls.payments.get(paymentId) ?? null },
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

const customerHeaders = () => ({ cookie: `ghumo_session=${createSessionToken('customer-1')}`, origin: process.env.FRONTEND_URL, 'content-type': 'application/json' })
const sign = (message, secret) => createHmac('sha256', secret).update(message).digest('hex')

async function createOrder(baseUrl) {
  return fetch(`${baseUrl}/api/payments/orders`, {
    method: 'POST', headers: customerHeaders(), body: JSON.stringify({ bookingReference: 'GHI-REFERENCE1' }),
  })
}

test('payment order is created server-side in minor currency units and is idempotently reused', async (t) => {
  const prisma = makeTestState()
  const gateway = makeGateway()
  const baseUrl = await startApp(createApp({ prisma, razorpay: gateway }), t)
  const first = await createOrder(baseUrl)
  assert.equal(first.status, 201)
  const order = await first.json()
  assert.equal(order.amount, 1299900)
  assert.equal(order.keyId, 'rzp_test_public_key')
  assert.equal('keySecret' in order, false)
  assert.equal('RAZORPAY_KEY_SECRET' in order, false)
  assert.equal(gateway.calls.orderRequests[0].amount, 1299900)
  assert.equal(prisma.state.booking.paymentStatus, 'PENDING')
  assert.equal(prisma.state.payments[0].status, 'CREATED')

  const retry = await createOrder(baseUrl)
  assert.equal(retry.status, 200)
  assert.equal((await retry.json()).orderId, order.orderId)
  assert.equal(gateway.calls.orderRequests.length, 1)
})

test('checkout callback signature and captured status are both required to mark a booking paid', async (t) => {
  const prisma = makeTestState()
  const gateway = makeGateway()
  const baseUrl = await startApp(createApp({ prisma, razorpay: gateway }), t)
  const orderResponse = await createOrder(baseUrl)
  const { orderId } = await orderResponse.json()
  const callback = { razorpay_order_id: orderId, razorpay_payment_id: 'pay_test_123', razorpay_signature: sign(`${orderId}|pay_test_123`, process.env.RAZORPAY_KEY_SECRET) }
  gateway.calls.payments.set('pay_test_123', { id: 'pay_test_123', order_id: orderId, amount: 1299900, currency: 'INR', status: 'captured', captured: true })

  const invalid = await fetch(`${baseUrl}/api/payments/verify`, { method: 'POST', headers: customerHeaders(), body: JSON.stringify({ ...callback, razorpay_signature: '0'.repeat(64) }) })
  assert.equal(invalid.status, 400)
  assert.equal(prisma.state.booking.paymentStatus, 'PENDING')

  const verified = await fetch(`${baseUrl}/api/payments/verify`, { method: 'POST', headers: customerHeaders(), body: JSON.stringify(callback) })
  assert.equal(verified.status, 200)
  const result = await verified.json()
  assert.equal(result.booking.paymentStatus, 'PAID')
  assert.equal(result.payment.status, 'CAPTURED')
  assert.equal(result.payment.providerPaymentId, 'pay_test_123')
  assert.equal(prisma.state.booking.paymentStatus, 'PAID')
})

test('a valid Checkout signature without a captured gateway payment never marks paid', async (t) => {
  const prisma = makeTestState()
  const gateway = makeGateway()
  const baseUrl = await startApp(createApp({ prisma, razorpay: gateway }), t)
  const { orderId } = await (await createOrder(baseUrl)).json()
  gateway.calls.payments.set('pay_test_auth', { id: 'pay_test_auth', order_id: orderId, amount: 1299900, currency: 'INR', status: 'authorized', captured: false })
  const callback = { razorpay_order_id: orderId, razorpay_payment_id: 'pay_test_auth', razorpay_signature: sign(`${orderId}|pay_test_auth`, process.env.RAZORPAY_KEY_SECRET) }
  const response = await fetch(`${baseUrl}/api/payments/verify`, { method: 'POST', headers: customerHeaders(), body: JSON.stringify(callback) })
  assert.equal(response.status, 202)
  assert.equal((await response.json()).booking.paymentStatus, 'PENDING')
  assert.equal(prisma.state.booking.paymentStatus, 'PENDING')
})

test('verified webhooks use the raw body, reject forged signatures, and deduplicate delivery IDs', async (t) => {
  const prisma = makeTestState()
  const gateway = makeGateway()
  const baseUrl = await startApp(createApp({ prisma, razorpay: gateway }), t)
  const { orderId } = await (await createOrder(baseUrl)).json()
  const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_webhook_1', order_id: orderId, amount: 1299900, currency: 'INR', status: 'captured', captured: true } } } })
  const headers = { 'content-type': 'application/json', 'X-Razorpay-Event-Id': 'evt_test_1', 'X-Razorpay-Signature': sign(body, process.env.RAZORPAY_WEBHOOK_SECRET) }

  const forged = await fetch(`${baseUrl}/api/payments/webhook`, { method: 'POST', headers: { ...headers, 'X-Razorpay-Signature': '0'.repeat(64) }, body })
  assert.equal(forged.status, 401)
  assert.equal(prisma.state.booking.paymentStatus, 'PENDING')

  const accepted = await fetch(`${baseUrl}/api/payments/webhook`, { method: 'POST', headers, body })
  assert.equal(accepted.status, 204)
  assert.equal(prisma.state.booking.paymentStatus, 'PAID')
  const duplicate = await fetch(`${baseUrl}/api/payments/webhook`, { method: 'POST', headers, body })
  assert.equal(duplicate.status, 204)
  assert.equal(prisma.state.webhookEvents.length, 1)
})

test('verified Razorpay refund webhooks sync refund status for the Admin dashboard', async (t) => {
  const prisma = makeTestState()
  const baseUrl = await startApp(createApp({ prisma, razorpay: makeGateway() }), t)
  prisma.state.payments.push({ id: 'attempt-refund', bookingId: 'booking-1', providerOrderId: 'order_paid', providerPaymentId: 'pay_paid', amount: '12999.00', currency: 'INR', status: 'CAPTURED' })
  const body = JSON.stringify({ event: 'refund.processed', payload: { refund: { entity: { id: 'rfnd_test_1', payment_id: 'pay_paid', amount: 250000, status: 'processed', notes: { reason: 'Customer request' } } } } })
  const headers = { 'content-type': 'application/json', 'X-Razorpay-Event-Id': 'evt_refund_1', 'X-Razorpay-Signature': sign(body, process.env.RAZORPAY_WEBHOOK_SECRET) }
  const response = await fetch(`${baseUrl}/api/payments/webhook`, { method: 'POST', headers, body })
  assert.equal(response.status, 204)
  assert.equal(prisma.state.refunds.length, 1)
  assert.equal(prisma.state.refunds[0].providerRefundId, 'rfnd_test_1')
  assert.equal(prisma.state.refunds[0].amount.toFixed(2), '2500.00')
  assert.equal(prisma.state.refunds[0].status, 'PROCESSED')
})

test('server-verified failures allow a new payment-order retry without marking the booking paid', async (t) => {
  const prisma = makeTestState()
  const gateway = makeGateway()
  const baseUrl = await startApp(createApp({ prisma, razorpay: gateway }), t)
  const order = await (await createOrder(baseUrl)).json()
  gateway.calls.payments.set('pay_test_failed', { id: 'pay_test_failed', order_id: order.orderId, amount: 1299900, currency: 'INR', status: 'failed', captured: false, error_code: 'PAYMENT_FAILED' })
  const failed = await fetch(`${baseUrl}/api/payments/failure`, {
    method: 'POST', headers: customerHeaders(), body: JSON.stringify({ razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_test_failed' }),
  })
  assert.equal(failed.status, 200)
  assert.equal((await failed.json()).booking.paymentStatus, 'FAILED')
  assert.equal(prisma.state.booking.paymentStatus, 'FAILED')

  const retryResponse = await createOrder(baseUrl)
  assert.equal(retryResponse.status, 201)
  const retry = await retryResponse.json()
  assert.notEqual(retry.orderId, order.orderId)
  assert.equal(prisma.state.payments.length, 2)
  assert.equal(prisma.state.booking.paymentStatus, 'PENDING')
})

test('payment endpoints require a signed-in Customer and payment status cannot be supplied by the browser', async (t) => {
  const prisma = makeTestState()
  const gateway = makeGateway()
  const baseUrl = await startApp(createApp({ prisma, razorpay: gateway }), t)
  const unauthenticated = await fetch(`${baseUrl}/api/payments/orders`, { method: 'POST', headers: { 'content-type': 'application/json', origin: process.env.FRONTEND_URL }, body: JSON.stringify({ bookingReference: 'GHI-REFERENCE1' }) })
  assert.equal(unauthenticated.status, 401)
  const statusManipulation = await fetch(`${baseUrl}/api/bookings`, { method: 'POST', headers: customerHeaders(), body: JSON.stringify({ paymentStatus: 'PAID' }) })
  assert.equal(statusManipulation.status, 400)
  assert.equal(prisma.state.booking.paymentStatus, 'UNPAID')
})
