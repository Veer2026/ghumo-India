import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'

export function destinationFor(user) {
  if (user?.role === 'ADMIN') return '/admin'
  if (user?.role === 'STAFF') return '/staff'
  return '/account'
}

export function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <main className="auth-loading" role="status">Checking your session…</main>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!allowedRoles.includes(user.role)) return <Navigate to={destinationFor(user)} replace />
  return children
}

export function GuestRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <main className="auth-loading" role="status">Checking your session…</main>
  if (user) return <Navigate to={destinationFor(user)} replace />
  return children
}
