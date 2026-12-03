import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import { createAuthRouter } from './auth/routes.js'
import { requireTrustedOrigin } from './auth/middleware.js'
import { createPackageRouter } from './packages/routes.js'
import { createAdminBookingRouter, createBookingRouter } from './bookings/routes.js'

export function createApp({ prisma } = {}) {
  const app = express()
  app.locals.prisma = prisma
  app.disable('x-powered-by')
  app.use(cors({
    origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Idempotency-Key'],
  }))
  app.use(express.json({ limit: '128kb' }))
  app.use(cookieParser())
  app.use(requireTrustedOrigin)
  app.get('/api/health', (_request, response) => response.json({ status: 'ok', service: 'ghumo-india-api' }))
  app.use('/api/auth', createAuthRouter())
  app.use('/api', createPackageRouter())
  app.use('/api/bookings', createBookingRouter())
  app.use('/api/admin/bookings', createAdminBookingRouter())
  app.use((request, response) => response.status(404).json({ error: `Route not found: ${request.method} ${request.path}` }))
  app.use((error, _request, response, _next) => {
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'Request body must contain valid JSON.' })
    console.error('Unhandled API error:', error.name)
    return response.status(500).json({ error: 'An unexpected server error occurred.' })
  })
  return app
}

export default createApp
