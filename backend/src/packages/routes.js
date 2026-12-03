import { Router } from 'express'
import { authorizeRoles, requireAuth } from '../auth/middleware.js'
import { createPackage, deletePackage, getPackage, listAdminPackages, listDestinations, listPackages, updatePackage } from './controller.js'

export function createPackageRouter() {
  const router = Router()
  router.get('/destinations', listDestinations)
  router.get('/packages', listPackages)
  router.get('/packages/:slug', getPackage)
  router.get('/admin/packages', requireAuth, authorizeRoles('ADMIN'), listAdminPackages)
  router.post('/admin/packages', requireAuth, authorizeRoles('ADMIN'), createPackage)
  router.put('/admin/packages/:id', requireAuth, authorizeRoles('ADMIN'), updatePackage)
  router.delete('/admin/packages/:id', requireAuth, authorizeRoles('ADMIN'), deletePackage)
  return router
}
