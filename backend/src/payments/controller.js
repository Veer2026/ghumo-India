import { createHmac, timingSafeEqual } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { PaymentConfigurationError, RazorpayRequestError } from './razorpay.js'
import { createOrderSchema, failedPaymentSchema, paymentValidationErrors, verifyPaymentSchema } from './validation.js'

const publicBookingSelect = {
  id: true, reference: true, totalAmount: true, currency: true, status: true, paymentStatus: true,
}

function badInput(response, error, message = 'Please check the payment details.') {
  return response.status(400).json({ error: message, fields: paymentValidationErrors(error) })
}

function safeCompareHex(expected, received) {
  if (typeof received !== 'string' || !/^[a-f0-9]{64}$/i.test(received)) return false
  const left = Buffer.from(expected, 'hex')
  const right = Buffer.from(received, 'hex')
  return left.length === right.length && timingSafeEqual(left, right)
}

function apiError(response, error) {
  if (error instanceof PaymentConfigurationError) return response.status(503).json({ error: 'Test-mode payment keys are not configured on the server.' })
  if (error instanceof RazorpayRequestError) return response.status(502).json({ error: 'Razorpay could not complete this request. You can safely retry.' })
  return null
}

function amountInSubunits(amount) {
  return Number(new Prisma.Decimal(amount).mul(100).toDecimalPlaces(0).toFixed(0))
}

function expectedGatewayAmount(payment) {
  return amountInSubunits(payment.amount)
}

function matchesPayment(payment, gatewayPayment) {
  return gatewayPayment
    && gatewayPayment.order_id === payment.providerOrderId
    && Number(gatewayPayment.amount) === expectedGatewayAmount(payment)
    && gatewayPayment.currency === payment.currency
}

async function updateCaptured(tx, payment, gatewayPayment) {
  await tx.payment.update({
    where: { id: payment.id },
    data: { status: 'CAPTURED', providerPaymentId: gatewayPayment.id, failureCode: null, capturedAt: new Date() },
  })
  await tx.booking.updateMany({ where: { id: payment.bookingId, paymentStatus: { not: 'PAID' } }, data: { paymentStatus: 'PAID' } })
}

async function updateFailed(tx, payment, gatewayPayment) {
  if (payment.status === 'CAPTURED') return
  await tx.payment.updateMany({
    where: { id: payment.id, status: { in: ['CREATED', 'AUTHORIZED', 'FAILED'] } },
    data: { status: 'FAILED', providerPaymentId: gatewayPayment.id, failureCode: gatewayPayment.error_code || gatewayPayment.error_reason || 'PAYMENT_FAILED' },
  })
  const activeAttempts = await tx.payment.count({ where: { bookingId: payment.bookingId, id: { not: payment.id }, status: { in: ['CREATED', 'AUTHORIZED'] } } })
  if (activeAttempts === 0) {
    await tx.booking.updateMany({ where: { id: payment.bookingId, paymentStatus: 'PENDING' }, data: { paymentStatus: 'FAILED' } })
  }
}

async function updateAuthorized(tx, payment, gatewayPayment) {
  if (payment.status === 'CAPTURED' || payment.status === 'FAILED') return
  await tx.payment.update({ where: { id: payment.id }, data: { status: 'AUTHORIZED', providerPaymentId: gatewayPayment.id } })
}

async function failOrderAttempt(prisma, paymentId) {
  await prisma.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: paymentId }, data: { status: 'FAILED', failureCode: 'ORDER_CREATE_FAILED' } })
    const payment = await tx.payment.findUnique({ where: { id: paymentId }, select: { bookingId: true } })
    const activeAttempts = await tx.payment.count({ where: { bookingId: payment.bookingId, id: { not: paymentId }, status: { in: ['CREATED', 'AUTHORIZED'] } } })
    if (activeAttempts === 0) await tx.booking.updateMany({ where: { id: payment.bookingId, paymentStatus: 'PENDING' }, data: { paymentStatus: 'FAILED' } })
  })
}

export async function createPaymentOrder(request, response, next) {
  const parsed = createOrderSchema.safeParse(request.body)
  if (!parsed.success) return badInput(response, parsed.error)
  const prisma = request.app.locals.prisma
  const razorpay = request.app.locals.razorpay

  let keyId
  try { keyId = razorpay.publicKeyId() } catch (error) { return apiError(response, error) ?? next(error) }

  try {
    const booking = await prisma.booking.findFirst({
      where: { reference: parsed.data.bookingReference, userId: request.user.id },
      select: { id: true, reference: true, packageTitle: true, status: true, paymentStatus: true, totalAmount: true, currency: true },
    })
    if (!booking) return response.status(404).json({ error: 'Booking not found.' })
    if (booking.status !== 'CONFIRMED') return response.status(409).json({ error: 'Payment is available only for confirmed bookings.' })
    if (booking.paymentStatus === 'PAID') return response.status(409).json({ error: 'This booking is already paid.' })

    const claim = await prisma.$transaction(async (tx) => {
      const claimed = await tx.booking.updateMany({
        where: { id: booking.id, paymentStatus: { in: ['UNPAID', 'FAILED'] } },
        data: { paymentStatus: 'PENDING' },
      })
      if (claimed.count === 0) {
        const existing = await tx.payment.findFirst({
          where: { bookingId: booking.id, status: { in: ['CREATED', 'AUTHORIZED'] } },
          orderBy: { createdAt: 'desc' },
        })
        return existing?.providerOrderId ? { existing } : { initializing: true }
      }
      const attempt = await tx.payment.create({
        data: { bookingId: booking.id, amount: booking.totalAmount, currency: booking.currency, status: 'CREATED' },
      })
      return { attempt }
    })

    if (claim.initializing) return response.status(409).json({ error: 'A payment order is being prepared. Please retry in a few seconds.' })
    if (claim.existing) {
      return response.json({
        orderId: claim.existing.providerOrderId, keyId, amount: amountInSubunits(claim.existing.amount), currency: claim.existing.currency,
        bookingReference: booking.reference, description: booking.packageTitle,
        customer: { name: request.user.name, email: request.user.email, contact: request.user.phone || undefined },
      })
    }

    const attempt = claim.attempt
    try {
      const gatewayOrder = await razorpay.createOrder({
        amount: amountInSubunits(attempt.amount),
        currency: attempt.currency,
        receipt: attempt.id,
        notes: { bookingReference: booking.reference, paymentAttemptId: attempt.id },
      })
      if (typeof gatewayOrder.id !== 'string' || !gatewayOrder.id.startsWith('order_') || gatewayOrder.amount !== amountInSubunits(attempt.amount) || gatewayOrder.currency !== attempt.currency) {
        throw new RazorpayRequestError(502)
      }
      const updated = await prisma.payment.update({ where: { id: attempt.id }, data: { providerOrderId: gatewayOrder.id } })
      return response.status(201).json({
        orderId: updated.providerOrderId, keyId, amount: amountInSubunits(updated.amount), currency: updated.currency,
        bookingReference: booking.reference, description: booking.packageTitle,
        customer: { name: request.user.name, email: request.user.email, contact: request.user.phone || undefined },
      })
    } catch (error) {
      await failOrderAttempt(prisma, attempt.id)
      return apiError(response, error) ?? next(error)
    }
  } catch (error) { return next(error) }
}

async function findOwnedPayment(prisma, orderId, userId) {
  return prisma.payment.findFirst({
    where: { providerOrderId: orderId, booking: { userId } },
    include: { booking: { select: publicBookingSelect } },
  })
}

async function markVerifiedPayment(prisma, payment, gatewayPayment) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.payment.findUnique({ where: { id: payment.id } })
    if (gatewayPayment.status === 'captured' && gatewayPayment.captured === true) await updateCaptured(tx, current, gatewayPayment)
    else if (gatewayPayment.status === 'failed') await updateFailed(tx, current, gatewayPayment)
    else if (gatewayPayment.status === 'authorized') await updateAuthorized(tx, current, gatewayPayment)
    const booking = await tx.booking.findUnique({ where: { id: payment.bookingId }, select: publicBookingSelect })
    const updatedPayment = await tx.payment.findUnique({ where: { id: payment.id }, select: { id: true, providerOrderId: true, providerPaymentId: true, amount: true, currency: true, status: true, failureCode: true, capturedAt: true, createdAt: true } })
    return { booking, payment: updatedPayment }
  })
}

export async function verifyPayment(request, response, next) {
  const parsed = verifyPaymentSchema.safeParse(request.body)
  if (!parsed.success) return badInput(response, parsed.error, 'Payment verification details are invalid.')
  try {
    request.app.locals.razorpay.publicKeyId()
    const fields = parsed.data
    const payment = await findOwnedPayment(request.app.locals.prisma, fields.razorpay_order_id, request.user.id)
    if (!payment) return response.status(404).json({ error: 'Payment order not found for this account.' })
    const expectedSignature = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
      .update(`${payment.providerOrderId}|${fields.razorpay_payment_id}`).digest('hex')
    if (!safeCompareHex(expectedSignature, fields.razorpay_signature)) return response.status(400).json({ error: 'Payment signature could not be verified.' })

    const gatewayPayment = await request.app.locals.razorpay.fetchPayment(fields.razorpay_payment_id)
    if (!matchesPayment(payment, gatewayPayment) || gatewayPayment.id !== fields.razorpay_payment_id) {
      return response.status(400).json({ error: 'Payment details do not match this booking.' })
    }
    const result = await markVerifiedPayment(request.app.locals.prisma, payment, gatewayPayment)
    if (gatewayPayment.status === 'failed') return response.status(402).json({ ...result, error: 'Razorpay reported that this payment failed. You can retry.' })
    if (result.payment.status !== 'CAPTURED') return response.status(202).json({ ...result, message: 'Payment is awaiting capture verification.' })
    return response.json({ ...result, message: 'Payment captured and verified.' })
  } catch (error) { return apiError(response, error) ?? next(error) }
}

export async function reconcileFailedPayment(request, response, next) {
  const parsed = failedPaymentSchema.safeParse(request.body)
  if (!parsed.success) return badInput(response, parsed.error, 'Payment retry details are invalid.')
  try {
    request.app.locals.razorpay.publicKeyId()
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId } = parsed.data
    const payment = await findOwnedPayment(request.app.locals.prisma, orderId, request.user.id)
    if (!payment) return response.status(404).json({ error: 'Payment order not found for this account.' })
    const gatewayPayment = await request.app.locals.razorpay.fetchPayment(paymentId)
    if (!matchesPayment(payment, gatewayPayment) || gatewayPayment.id !== paymentId) return response.status(400).json({ error: 'Payment details do not match this booking.' })
    const result = await markVerifiedPayment(request.app.locals.prisma, payment, gatewayPayment)
    if (gatewayPayment.status === 'failed') return response.json({ ...result, message: 'Payment failure verified. You can retry.' })
    if (result.payment.status === 'CAPTURED') return response.json({ ...result, message: 'Payment captured and verified.' })
    return response.status(202).json({ ...result, message: 'Payment status is still pending with Razorpay.' })
  } catch (error) { return apiError(response, error) ?? next(error) }
}

function webhookSignatureValid(rawBody, receivedSignature) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret || !Buffer.isBuffer(rawBody) || typeof receivedSignature !== 'string' || !/^[a-f0-9]{64}$/i.test(receivedSignature)) return false
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
  return safeCompareHex(expected, receivedSignature)
}

export async function receiveWebhook(request, response, next) {
  try { request.app.locals.razorpay.publicKeyId() } catch (error) { return apiError(response, error) ?? next(error) }
  if (!webhookSignatureValid(request.rawBody, request.get('X-Razorpay-Signature'))) return response.status(401).json({ error: 'Webhook signature is invalid.' })
  const eventId = request.get('X-Razorpay-Event-Id')
  if (!eventId || eventId.length > 120) return response.status(400).json({ error: 'Webhook event identifier is missing or invalid.' })
  const eventType = request.body?.event
  const paymentEvents = ['payment.authorized', 'payment.captured', 'payment.failed']
  const refundEvents = ['refund.processed', 'refund.failed']
  if (![...paymentEvents, ...refundEvents].includes(eventType)) return response.status(204).end()
  const gatewayPayment = request.body?.payload?.payment?.entity
  const gatewayRefund = request.body?.payload?.refund?.entity
  if (paymentEvents.includes(eventType) && (!gatewayPayment?.id || !gatewayPayment?.order_id)) return response.status(400).json({ error: 'Webhook payment details are incomplete.' })
  if (refundEvents.includes(eventType) && (!gatewayRefund?.id || !gatewayRefund?.payment_id || !Number.isInteger(gatewayRefund?.amount) || gatewayRefund.amount <= 0)) return response.status(400).json({ error: 'Webhook refund details are incomplete.' })

  try {
    const prisma = request.app.locals.prisma
    if (refundEvents.includes(eventType)) {
      const payment = await prisma.payment.findUnique({ where: { providerPaymentId: gatewayRefund.payment_id } })
      if (!payment || payment.status !== 'CAPTURED') return response.status(503).json({ error: 'Captured payment is not ready for refund event processing. Retry delivery.' })
      const refundStatus = gatewayRefund.status === 'processed' ? 'PROCESSED' : gatewayRefund.status === 'failed' ? 'FAILED' : 'PENDING'
      await prisma.$transaction(async (tx) => {
        const duplicate = await tx.paymentWebhookEvent.findUnique({ where: { eventId } })
        if (duplicate) return
        await tx.paymentWebhookEvent.create({ data: { eventId, eventType } })
        await tx.refund.upsert({
          where: { providerRefundId: gatewayRefund.id },
          create: { paymentId: payment.id, providerRefundId: gatewayRefund.id, amount: new Prisma.Decimal(gatewayRefund.amount).div(100).toDecimalPlaces(2), currency: payment.currency, status: refundStatus, reason: gatewayRefund.notes?.reason || `Razorpay refund ${refundStatus.toLowerCase()}` },
          update: { status: refundStatus },
        })
      })
      return response.status(204).end()
    }
    const payment = await prisma.payment.findUnique({ where: { providerOrderId: gatewayPayment.order_id } })
    if (!payment) return response.status(503).json({ error: 'Payment order is not ready for webhook processing. Retry delivery.' })
    if (!matchesPayment(payment, gatewayPayment)) return response.status(400).json({ error: 'Webhook payment does not match its stored order.' })

    await prisma.$transaction(async (tx) => {
      const duplicate = await tx.paymentWebhookEvent.findUnique({ where: { eventId } })
      if (duplicate) return
      await tx.paymentWebhookEvent.create({ data: { eventId, eventType } })
      const current = await tx.payment.findUnique({ where: { id: payment.id } })
      if (eventType === 'payment.captured' && gatewayPayment.status === 'captured' && gatewayPayment.captured === true) await updateCaptured(tx, current, gatewayPayment)
      else if (eventType === 'payment.failed' && gatewayPayment.status === 'failed') await updateFailed(tx, current, gatewayPayment)
      else if (eventType === 'payment.authorized' && gatewayPayment.status === 'authorized') await updateAuthorized(tx, current, gatewayPayment)
    })
    return response.status(204).end()
  } catch (error) {
    if (error.code === 'P2002' && error.meta?.target?.includes?.('eventId')) return response.status(204).end()
    return next(error)
  }
}
