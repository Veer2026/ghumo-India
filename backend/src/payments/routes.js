import { Router } from 'express'
import { authorizeRoles, requireAuth } from '../auth/middleware.js'
import { createPaymentOrder, receiveWebhook, reconcileFailedPayment, verifyPayment } from './controller.js'

export function createPaymentRouter() {
  const router = Router()
  router.post('/webhook', receiveWebhook)
  router.post('/orders', requireAuth, authorizeRoles('CUSTOMER'), createPaymentOrder)
  router.post('/verify', requireAuth, authorizeRoles('CUSTOMER'), verifyPayment)
  router.post('/failure', requireAuth, authorizeRoles('CUSTOMER'), reconcileFailedPayment)
  return router
}
