import { z } from 'zod'

const email = z.string().trim().email('Enter a valid email address.').max(254, 'Email address is too long.').transform((value) => value.toLowerCase())
const password = z.string()
  .min(12, 'Use a password with at least 12 characters.')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be no more than 72 UTF-8 bytes.')

const mobile = z.string()
  .trim()
  .min(10, 'Enter a valid Indian mobile number.')
  .max(18, 'Enter a valid Indian mobile number.')
  .transform((value) => value.replace(/[\s()-]/g, ''))
  .refine((value) => /^(?:\+91)?[6-9]\d{9}$/.test(value), 'Enter a valid 10-digit Indian mobile number.')
  .transform((value) => value.startsWith('+91') ? value : `+91${value}`)

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must contain at least 2 characters.').max(80, 'Name must be 80 characters or fewer.'),
  email,
  mobile,
  password,
}).strict()

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password is too long.'),
}).strict()

export function validationErrors(error) {
  return Object.fromEntries(error.issues.map((issue) => [issue.path[0] ?? 'form', issue.message]))
}
