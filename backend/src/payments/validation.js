import { z } from 'zod'

const gatewayId = z.string().trim().min(5).max(80).regex(/^[A-Za-z0-9_]+$/, 'Invalid Razorpay identifier.')

export const createOrderSchema = z.object({ bookingReference: z.string().trim().min(5).max(24) }).strict()

export const verifyPaymentSchema = z.object({
  razorpay_order_id: gatewayId,
  razorpay_payment_id: gatewayId,
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i, 'Invalid payment signature.'),
}).strict()

export const failedPaymentSchema = z.object({
  razorpay_order_id: gatewayId,
  razorpay_payment_id: gatewayId,
}).strict()

export function paymentValidationErrors(error) {
  return Object.fromEntries(error.issues.map((issue) => [issue.path.join('.') || 'form', issue.message]))
}
