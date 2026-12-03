import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { currentUser, login, logout, register } from './controller.js'
import { authorizeRoles, requireAuth } from './middleware.js'

export function createAuthRouter() {
  const router = Router()
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many sign-in attempts. Please try again in 15 minutes.' },
  })

  router.post('/register', authLimiter, register)
  router.post('/login', authLimiter, login)
  router.post('/logout', logout)
  router.get('/me', requireAuth, currentUser)
  router.get('/admin', requireAuth, authorizeRoles('ADMIN'), currentUser)
  router.get('/staff', requireAuth, authorizeRoles('STAFF'), currentUser)

  return router
}
