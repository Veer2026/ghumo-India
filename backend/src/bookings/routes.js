import { Router } from 'express'
import { authorizeRoles, requireAuth } from '../auth/middleware.js'
import { createBooking, getCustomerBooking, listAdminBookings, listCustomerBookings, updateBookingStatus } from './controller.js'

export function createBookingRouter() {
  const router = Router()
  router.use(requireAuth, authorizeRoles('CUSTOMER'))
  router.post('/', createBooking)
  router.get('/', listCustomerBookings)
  router.get('/:reference', getCustomerBooking)
  return router
}

export function createAdminBookingRouter() {
  const router = Router()
  router.use(requireAuth, authorizeRoles('ADMIN'))
  router.get('/', listAdminBookings)
  router.patch('/:reference/status', updateBookingStatus)
  return router
}
