import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import { createAuthRouter } from './auth/routes.js'
import { requireTrustedOrigin } from './auth/middleware.js'
import { createPackageRouter } from './packages/routes.js'
import { createAdminBookingRouter, createBookingRouter } from './bookings/routes.js'
import { createPaymentRouter } from './payments/routes.js'
import { createRazorpayClient } from './payments/razorpay.js'
import { createAdminRouter, createEnquiryRouter } from './admin/routes.js'

export function createApp({ prisma, razorpay } = {}) {
  const app = express()
  app.locals.prisma = prisma
  app.locals.razorpay = razorpay ?? createRazorpayClient()
  app.disable('x-powered-by')
  if (process.env.TRUST_PROXY_HOPS) {
    const proxyHops = Number(process.env.TRUST_PROXY_HOPS)
    if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 5) throw new Error('TRUST_PROXY_HOPS must be an integer between 0 and 5.')
    app.set('trust proxy', proxyHops)
  }
  app.use((_request, response, next) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('X-Frame-Options', 'DENY')
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    if (process.env.NODE_ENV === 'production') response.setHeader('Strict-Transport-Security', 'max-age=31536000')
    next()
  })
  app.use(cors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Idempotency-Key'],
  }))
  app.use(express.json({
    limit: '128kb',
    verify(request, _response, buffer) {
      if (request.originalUrl.split('?')[0] === '/api/payments/webhook') request.rawBody = Buffer.from(buffer)
    },
  }))
  app.use(cookieParser())
  app.use(requireTrustedOrigin)
  app.get('/api/health', (_request, response) => response.json({ status: 'ok', service: 'ghumo-india-api' }))
  app.use('/api/auth', createAuthRouter())
  app.use('/api', createPackageRouter())
  app.use('/api/bookings', createBookingRouter())
  app.use('/api/admin/bookings', createAdminBookingRouter())
  app.use('/api/admin', createAdminRouter())
  app.use('/api/enquiries', createEnquiryRouter())
  app.use('/api/payments', createPaymentRouter())
  app.use((request, response) => response.status(404).json({ error: `Route not found: ${request.method} ${request.path}` }))
  app.use((error, _request, response, _next) => {
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'Request body must contain valid JSON.' })
    console.error('Unhandled API error:', error.name)
    return response.status(500).json({ error: 'An unexpected server error occurred.' })
  })
  return app
}

export default createApp
