import { z } from 'zod'

function isCalendarDate(value) {
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function indiaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

const travellerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter each traveller’s full name.').max(120, 'Traveller name is too long.'),
  age: z.number().int().min(0, 'Age cannot be negative.').max(120, 'Enter a valid age.'),
}).strict()

export const bookingInputSchema = z.object({
  packageId: z.string().min(1).max(191),
  travelDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid travel date.')
    .refine(isCalendarDate, 'Choose a real calendar date.')
    .refine((date) => date >= indiaDate(), 'Travel date must be today or later in India.'),
  travellerCount: z.number().int().min(1, 'At least one traveller is required.').max(20, 'A booking can include at most 20 travellers.'),
  travellers: z.array(travellerSchema).min(1).max(20),
  hotelPreference: z.enum(['BUDGET', 'STANDARD', 'PREMIUM']),
  hotelNotes: z.string().trim().max(500, 'Hotel notes are too long.').optional().default(''),
  arrivalMode: z.enum(['AIRPORT', 'RAILWAY_STATION']),
  arrivalLocation: z.string().trim().min(2, 'Enter your arrival airport or station.').max(180),
  arrivalReference: z.string().trim().max(80, 'Flight or train details are too long.').optional().default(''),
  arrivalAt: z.string().datetime({ offset: true, message: 'Enter a valid arrival date and time.' }).optional().nullable(),
  pickupRequested: z.boolean(),
  pickupDetails: z.string().trim().max(500, 'Pickup details are too long.').optional().default(''),
  dropoffRequested: z.boolean(),
  dropoffDetails: z.string().trim().max(500, 'Drop-off details are too long.').optional().default(''),
}).strict()
  .refine((data) => data.travellers.length === data.travellerCount, {
    message: 'Add the full name and age for every traveller.', path: ['travellers'],
  })
  .refine((data) => !data.pickupRequested || data.pickupDetails.length >= 3, {
    message: 'Add pickup instructions or location.', path: ['pickupDetails'],
  })
  .refine((data) => !data.dropoffRequested || data.dropoffDetails.length >= 3, {
    message: 'Add drop-off instructions or location.', path: ['dropoffDetails'],
  })
  .refine((data) => !data.arrivalAt || indiaDate(new Date(data.arrivalAt)) >= data.travelDate, {
    message: 'Arrival time cannot be before the travel date.', path: ['arrivalAt'],
  })

export function parseBookingRequest(body, idempotencyKey) {
  return z.object({
    idempotencyKey: z.string().uuid('Booking request key is invalid.'),
    body: bookingInputSchema,
  }).safeParse({ idempotencyKey, body })
}

export function parseBookingStatus(body) {
  return z.object({ status: z.enum(['CONFIRMED', 'CANCELLED', 'COMPLETED']) }).strict().safeParse(body)
}

export function bookingValidationErrors(error) {
  return Object.fromEntries(error.issues.map((issue) => [issue.path.slice(1).join('.') || issue.path.join('.') || 'form', issue.message]))
}
