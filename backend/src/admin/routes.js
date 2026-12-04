import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { authorizeRoles, requireAuth } from '../auth/middleware.js'
import { createEnquiry, createStaff, getOverview, listCustomers, listDestinationsAdmin, listEnquiries, listHotels, listPayments, listRefunds, listStaff, listVehicles, saveDestination, saveHotel, saveVehicle, setStaffActive, updateEnquiry, updateStaff } from './controller.js'

export function createAdminRouter() {
  const router = Router()
  router.use(requireAuth, authorizeRoles('ADMIN'))
  router.get('/overview', getOverview)
  router.get('/customers', listCustomers)
  router.get('/destinations', listDestinationsAdmin)
  router.post('/destinations', saveDestination)
  router.put('/destinations/:id', saveDestination)
  router.get('/hotels', listHotels)
  router.post('/hotels', saveHotel)
  router.put('/hotels/:id', saveHotel)
  router.get('/vehicles', listVehicles)
  router.post('/vehicles', saveVehicle)
  router.put('/vehicles/:id', saveVehicle)
  router.get('/staff', listStaff)
  router.post('/staff', createStaff)
  router.put('/staff/:id', updateStaff)
  router.patch('/staff/:id', setStaffActive)
  router.get('/enquiries', listEnquiries)
  router.patch('/enquiries/:id', updateEnquiry)
  router.get('/payments', listPayments)
  router.get('/refunds', listRefunds)
  return router
}

export function createEnquiryRouter() {
  const router = Router()
  router.post('/', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many enquiries were submitted. Please try again later.' } }), createEnquiry)
  return router
}
