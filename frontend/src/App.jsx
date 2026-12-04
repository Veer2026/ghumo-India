import HomePage from './components/HomePage.jsx'
import { AuthProvider } from './auth/AuthContext.jsx'
import { AccountPage, AuthPage } from './auth/AuthPages.jsx'
import { GuestRoute, ProtectedRoute } from './auth/ProtectedRoute.jsx'
import { Route, Routes } from 'react-router-dom'
import { AdminPackagesPage, PackageDetailPage, PackagesPage } from './packages/PackagesPages.jsx'
import { AdminBookingsPage, BookingPage, CustomerBookingsPage } from './bookings/BookingPages.jsx'
import PaymentPage from './payments/PaymentPage.jsx'
import AdminDashboard from './admin/AdminDashboard.jsx'
import ContactPage from './components/ContactPage.jsx'

export default function App() {
  return <AuthProvider>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/packages" element={<PackagesPage />} />
      <Route path="/packages/:slug" element={<PackageDetailPage />} />
      <Route path="/book/:packageSlug" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><BookingPage /></ProtectedRoute>} />
      <Route path="/payments/:reference" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><PaymentPage /></ProtectedRoute>} />
      <Route path="/login" element={<GuestRoute><AuthPage mode="login" /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><AuthPage mode="register" /></GuestRoute>} />
      <Route path="/account" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><AccountPage role="CUSTOMER" /></ProtectedRoute>} />
      <Route path="/account/bookings" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><CustomerBookingsPage /></ProtectedRoute>} />
      <Route path="/account/bookings/:reference" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><CustomerBookingsPage /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/packages" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminPackagesPage /></ProtectedRoute>} />
      <Route path="/admin/bookings" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminBookingsPage /></ProtectedRoute>} />
      <Route path="/staff" element={<ProtectedRoute allowedRoles={['STAFF']}><AccountPage role="STAFF" /></ProtectedRoute>} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  </AuthProvider>
}
