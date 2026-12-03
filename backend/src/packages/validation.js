import { z } from 'zod'

const text = (maximum, label) => z.string().trim().min(1, `${label} is required.`).max(maximum, `${label} is too long.`)
const list = z.array(z.string().trim().min(1).max(160)).max(30)
const itineraryDay = z.object({
  dayNumber: z.number().int().min(1).max(30),
  title: text(120, 'Day title'),
  description: text(2000, 'Day description'),
  activities: list.max(12),
}).strict()

export const packageInputSchema = z.object({
  destinationId: z.string().min(1).max(191),
  slug: z.string().trim().min(3).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens for the package URL.'),
  title: text(120, 'Title'),
  summary: text(500, 'Summary'),
  description: text(5000, 'Description'),
  durationDays: z.number().int().min(1).max(30),
  durationNights: z.number().int().min(0).max(29),
  pricePerPerson: z.number().finite().min(1).max(99999999.99),
  currency: z.literal('INR').default('INR'),
  imageUrl: z.string().trim().min(1).max(2048).refine((value) => (value.startsWith('/') && !value.startsWith('//')) || /^https:\/\//i.test(value), 'Use a local path or secure HTTPS image URL.'),
  imageAlt: text(255, 'Image description'),
  includedServices: list,
  excludedServices: list,
  isActive: z.boolean().default(true),
  itinerary: z.array(itineraryDay).min(1).max(30),
}).strict().refine((value) => value.durationNights < value.durationDays, {
  message: 'Nights must be fewer than travel days.', path: ['durationNights'],
}).refine((value) => value.itinerary.length === value.durationDays, {
  message: 'Add one itinerary entry for each travel day.', path: ['itinerary'],
}).refine((value) => new Set(value.itinerary.map((day) => day.dayNumber)).size === value.itinerary.length, {
  message: 'Each itinerary day number must be unique.', path: ['itinerary'],
})

export function parsePackageBody(body, partial = false) {
  if (!partial) return packageInputSchema.safeParse(body)
  return packageInputSchema.partial().safeParse(body)
}

export function parsePackageFilters(query) {
  const schema = z.object({
    destination: z.string().trim().max(100).optional(),
    minPrice: z.coerce.number().finite().min(0).max(99999999.99).optional(),
    maxPrice: z.coerce.number().finite().min(0).max(99999999.99).optional(),
    minDuration: z.coerce.number().int().min(1).max(30).optional(),
    maxDuration: z.coerce.number().int().min(1).max(30).optional(),
  }).strict().refine((filters) => filters.minPrice === undefined || filters.maxPrice === undefined || filters.minPrice <= filters.maxPrice, {
    message: 'Minimum price must be less than or equal to maximum price.', path: ['minPrice'],
  }).refine((filters) => filters.minDuration === undefined || filters.maxDuration === undefined || filters.minDuration <= filters.maxDuration, {
    message: 'Minimum duration must be less than or equal to maximum duration.', path: ['minDuration'],
  })
  return schema.safeParse(query)
}
