import { Prisma } from '@prisma/client'
import { parsePackageBody, parsePackageFilters } from './validation.js'

const itineraryOrder = { orderBy: { dayNumber: 'asc' } }
const packageIncludes = {
  destination: { select: { id: true, name: true, slug: true } },
  itinerary: itineraryOrder,
}

function fieldErrors(error) {
  return Object.fromEntries(error.issues.map((issue) => [issue.path.join('.') || 'form', issue.message]))
}

function handleConflict(error, response) {
  if (error.code === 'P2002') return response.status(409).json({ error: 'A package already uses that URL slug.', fields: { slug: 'Choose a unique package URL.' } })
  if (error.code === 'P2003') return response.status(400).json({ error: 'Select an existing destination.' })
  return null
}

function packageData(data) {
  const { itinerary, ...rest } = data
  return {
    ...rest,
    pricePerPerson: new Prisma.Decimal(data.pricePerPerson),
    itinerary: { create: itinerary.map((day) => ({ ...day })) },
  }
}

function packageUpdateData(data) {
  const { itinerary, ...rest } = data
  return { ...rest, pricePerPerson: new Prisma.Decimal(data.pricePerPerson), itinerary: { deleteMany: {}, create: itinerary.map((day) => ({ ...day })) } }
}

export async function listDestinations(request, response, next) {
  try {
    const destinations = await request.app.locals.prisma.destination.findMany({
      where: { isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true, summary: true },
    })
    return response.json({ destinations })
  } catch (error) { return next(error) }
}

export async function listPackages(request, response, next) {
  const parsed = parsePackageFilters(request.query)
  if (!parsed.success) return response.status(400).json({ error: 'Please check the package filters.', fields: fieldErrors(parsed.error) })
  const filters = parsed.data
  try {
    const packages = await request.app.locals.prisma.package.findMany({
      where: {
        isActive: true,
        destination: { is: { isActive: true, ...(filters.destination ? { slug: filters.destination } : {}) } },
        ...(filters.minPrice !== undefined || filters.maxPrice !== undefined ? { pricePerPerson: { ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}), ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}) } } : {}),
        ...(filters.minDuration !== undefined || filters.maxDuration !== undefined ? { durationDays: { ...(filters.minDuration !== undefined ? { gte: filters.minDuration } : {}), ...(filters.maxDuration !== undefined ? { lte: filters.maxDuration } : {}) } } : {}),
      },
      include: packageIncludes,
      orderBy: [{ pricePerPerson: 'asc' }, { title: 'asc' }],
    })
    return response.json({ packages })
  } catch (error) { return next(error) }
}

export async function getPackage(request, response, next) {
  try {
    const item = await request.app.locals.prisma.package.findFirst({ where: { slug: request.params.slug, isActive: true }, include: packageIncludes })
    if (!item) return response.status(404).json({ error: 'Travel package not found.' })
    return response.json({ package: item })
  } catch (error) { return next(error) }
}

export async function listAdminPackages(request, response, next) {
  try {
    const packages = await request.app.locals.prisma.package.findMany({ include: packageIncludes, orderBy: { updatedAt: 'desc' } })
    return response.json({ packages })
  } catch (error) { return next(error) }
}

export async function createPackage(request, response, next) {
  const parsed = parsePackageBody(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Please check the package details.', fields: fieldErrors(parsed.error) })
  try {
    const item = await request.app.locals.prisma.package.create({ data: packageData(parsed.data), include: packageIncludes })
    return response.status(201).json({ package: item })
  } catch (error) { return handleConflict(error, response) ?? next(error) }
}

export async function updatePackage(request, response, next) {
  const parsed = parsePackageBody(request.body)
  if (!parsed.success) return response.status(400).json({ error: 'Please check the package details.', fields: fieldErrors(parsed.error) })
  try {
    const item = await request.app.locals.prisma.package.update({ where: { id: request.params.id }, data: packageUpdateData(parsed.data), include: packageIncludes })
    return response.json({ package: item })
  } catch (error) {
    if (error.code === 'P2025') return response.status(404).json({ error: 'Travel package not found.' })
    return handleConflict(error, response) ?? next(error)
  }
}

export async function deletePackage(request, response, next) {
  try {
    await request.app.locals.prisma.package.delete({ where: { id: request.params.id } })
    return response.status(204).end()
  } catch (error) {
    if (error.code === 'P2025') return response.status(404).json({ error: 'Travel package not found.' })
    return next(error)
  }
}
