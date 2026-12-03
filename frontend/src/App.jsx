import HomePage from './components/HomePage.jsx'
import { AuthProvider } from './auth/AuthContext.jsx'
import { AccountPage, AuthPage } from './auth/AuthPages.jsx'
import { GuestRoute, ProtectedRoute } from './auth/ProtectedRoute.jsx'
import { Route, Routes } from 'react-router-dom'

export default function App() {
  return <AuthProvider>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<GuestRoute><AuthPage mode="login" /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><AuthPage mode="register" /></GuestRoute>} />
      <Route path="/account" element={<ProtectedRoute allowedRoles={['CUSTOMER']}><AccountPage role="CUSTOMER" /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute allowedRoles={['ADMIN']}><AccountPage role="ADMIN" /></ProtectedRoute>} />
      <Route path="/staff" element={<ProtectedRoute allowedRoles={['STAFF']}><AccountPage role="STAFF" /></ProtectedRoute>} />
      <Route path="*" element={<HomePage />} />
    </Routes>
  </AuthProvider>
}
