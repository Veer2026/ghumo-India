import { randomBytes } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { bookingValidationErrors, parseBookingRequest, parseBookingStatus } from './validation.js'

const bookingSelect = {
  id: true,
  reference: true,
  packageTitle: true,
  travelDate: true,
  travellerCount: true,
  hotelPreference: true,
  hotelNotes: true,
  arrivalMode: true,
  arrivalLocation: true,
  arrivalReference: true,
  arrivalAt: true,
  pickupRequested: true,
  pickupDetails: true,
  dropoffRequested: true,
  dropoffDetails: true,
  pricePerPerson: true,
  totalAmount: true,
  currency: true,
  status: true,
  paymentStatus: true,
  createdAt: true,
  updatedAt: true,
  package: { select: { id: true, slug: true, title: true, destination: { select: { name: true } } } },
  travellers: { select: { id: true, fullName: true, age: true }, orderBy: { createdAt: 'asc' } },
}

function newBookingReference() {
  return `GHI-${randomBytes(7).toString('hex').toUpperCase()}`
}

function sendValidationError(response, error) {
  return response.status(400).json({ error: 'Please check your booking details.', fields: bookingValidationErrors(error) })
}

async function findIdempotentBooking(prisma, key, userId) {
  const existing = await prisma.booking.findUnique({ where: { idempotencyKey: key }, select: { ...bookingSelect, userId: true } })
  if (!existing) return null
  if (existing.userId !== userId) return { conflict: true }
  const { userId: _userId, ...booking } = existing
  return { booking }
}

export async function createBooking(request, response, next) {
  const parsed = parseBookingRequest(request.body, request.get('Idempotency-Key'))
  if (!parsed.success) return sendValidationError(response, parsed.error)
  const { idempotencyKey, body } = parsed.data
  const prisma = request.app.locals.prisma

  try {
    const existing = await findIdempotentBooking(prisma, idempotencyKey, request.user.id)
    if (existing?.conflict) return response.status(409).json({ error: 'This booking request key has already been used.' })
    if (existing?.booking) return response.status(200).json({ booking: existing.booking })

    const packageItem = await prisma.package.findFirst({
      where: { id: body.packageId, isActive: true, destination: { is: { isActive: true } } },
      select: { id: true, title: true, pricePerPerson: true, currency: true },
    })
    if (!packageItem) return response.status(404).json({ error: 'This travel package is not available.' })

    const pricePerPerson = new Prisma.Decimal(packageItem.pricePerPerson)
    const totalAmount = pricePerPerson.mul(body.travellerCount).toDecimalPlaces(2)
    const data = {
      reference: newBookingReference(),
      idempotencyKey,
      userId: request.user.id,
      packageId: packageItem.id,
      packageTitle: packageItem.title,
      travelDate: new Date(`${body.travelDate}T00:00:00.000Z`),
      travellerCount: body.travellerCount,
      hotelPreference: body.hotelPreference,
      hotelNotes: body.hotelNotes || null,
      arrivalMode: body.arrivalMode,
      arrivalLocation: body.arrivalLocation,
      arrivalReference: body.arrivalReference || null,
      arrivalAt: body.arrivalAt ? new Date(body.arrivalAt) : null,
      pickupRequested: body.pickupRequested,
      pickupDetails: body.pickupRequested ? body.pickupDetails : null,
      dropoffRequested: body.dropoffRequested,
      dropoffDetails: body.dropoffRequested ? body.dropoffDetails : null,
      pricePerPerson,
      totalAmount,
      currency: packageItem.currency,
      status: 'CONFIRMED',
      paymentStatus: 'UNPAID',
      travellers: { create: body.travellers },
    }

    try {
      const booking = await prisma.booking.create({ data, select: bookingSelect })
      return response.status(201).json({ booking })
    } catch (error) {
      if (error.code === 'P2002') {
        const retry = await findIdempotentBooking(prisma, idempotencyKey, request.user.id)
        if (retry?.booking) return response.status(200).json({ booking: retry.booking })
        if (retry?.conflict) return response.status(409).json({ error: 'This booking request key has already been used.' })
      }
      return next(error)
    }
  } catch (error) {
    return next(error)
  }
}

export async function listCustomerBookings(request, response, next) {
  try {
    const bookings = await request.app.locals.prisma.booking.findMany({
      where: { userId: request.user.id },
      orderBy: { createdAt: 'desc' },
      select: bookingSelect,
    })
    return response.json({ bookings })
  } catch (error) { return next(error) }
}

export async function getCustomerBooking(request, response, next) {
  try {
    const booking = await request.app.locals.prisma.booking.findFirst({
      where: { reference: request.params.reference, userId: request.user.id },
      select: bookingSelect,
    })
    if (!booking) return response.status(404).json({ error: 'Booking not found.' })
    return response.json({ booking })
  } catch (error) { return next(error) }
}

export async function listAdminBookings(request, response, next) {
  const page = Number(request.query.page ?? 1)
  const pageSize = Number(request.query.pageSize ?? 10)
  const search = String(request.query.search ?? '').trim().slice(0, 120)
  const validStatuses = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED']
  const validPaymentStatuses = ['UNPAID', 'PENDING', 'PAID', 'FAILED']
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return response.status(400).json({ error: 'Invalid pagination values.' })
  const where = {
    ...(validStatuses.includes(request.query.status) ? { status: request.query.status } : {}),
    ...(validPaymentStatuses.includes(request.query.paymentStatus) ? { paymentStatus: request.query.paymentStatus } : {}),
    ...(search ? { OR: [{ reference: { contains: search } }, { packageTitle: { contains: search } }, { user: { name: { contains: search } } }, { user: { email: { contains: search } } }] } : {}),
  }
  try {
    const [bookings, total] = await Promise.all([
      request.app.locals.prisma.booking.findMany({ where, orderBy: [{ travelDate: 'asc' }, { createdAt: 'desc' }], skip: (page - 1) * pageSize, take: pageSize, select: { ...bookingSelect, user: { select: { name: true, email: true } } } }),
      request.app.locals.prisma.booking.count({ where }),
    ])
    return response.json({ bookings, pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } })
  } catch (error) { return next(error) }
}

const allowedStatusTransitions = {
  PENDING: new Set(['CONFIRMED', 'CANCELLED']),
  CONFIRMED: new Set(['CANCELLED', 'COMPLETED']),
  CANCELLED: new Set(),
  COMPLETED: new Set(),
}

export async function updateBookingStatus(request, response, next) {
  const parsed = parseBookingStatus(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Choose a valid booking status.', fields: bookingValidationErrors(parsed.error) })
  try {
    const prisma = request.app.locals.prisma
    const current = await prisma.booking.findFirst({ where: { reference: request.params.reference }, select: { id: true, status: true } })
    if (!current) return response.status(404).json({ error: 'Booking not found.' })
    const nextStatus = parsed.data.status
    if (current.status !== nextStatus && !allowedStatusTransitions[current.status]?.has(nextStatus)) {
      return response.status(409).json({ error: `A ${current.status.toLowerCase()} booking cannot move to ${nextStatus.toLowerCase()}.` })
    }
    if (current.status !== nextStatus) {
      const result = await prisma.booking.updateMany({ where: { id: current.id, status: current.status }, data: { status: nextStatus } })
      if (result.count !== 1) return response.status(409).json({ error: 'Booking status changed. Reload the booking and try again.' })
    }
    const booking = await prisma.booking.findFirst({ where: { id: current.id }, select: bookingSelect })
    return response.json({ booking })
  } catch (error) { return next(error) }
}
