import { verifySessionToken } from './session.js'

export async function requireAuth(request, response, next) {
  const token = request.cookies?.ghumo_session
  if (!token) return response.status(401).json({ error: 'Please sign in to continue.' })

  try {
    const claims = verifySessionToken(token)
    if (typeof claims.sub !== 'string' || !claims.sub) {
      return response.status(401).json({ error: 'Your session is invalid. Please sign in again.' })
    }

    const user = await request.app.locals.prisma.user.findUnique({
      where: { id: claims.sub },
      select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true },
    })

    if (!user) return response.status(401).json({ error: 'Your session is no longer valid. Please sign in again.' })
    if (user.isActive === false) return response.status(401).json({ error: 'This account has been deactivated. Contact an administrator.' })
    request.user = user
    return next()
  } catch (error) {
    if (error.name === 'TokenExpiredError' || error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      return response.status(401).json({ error: 'Your session is invalid or has expired. Please sign in again.' })
    }
    return next(error)
  }
}

export function authorizeRoles(...roles) {
  return (request, response, next) => {
    if (!request.user) return response.status(401).json({ error: 'Please sign in to continue.' })
    if (!roles.includes(request.user.role)) return response.status(403).json({ error: 'You do not have permission to access this resource.' })
    return next()
  }
}

export function requireTrustedOrigin(request, response, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return next()
  if (request.originalUrl.split('?')[0] === '/api/payments/webhook') return next()
  const origin = request.get('origin')
  const trustedOrigin = process.env.FRONTEND_URL ?? 'http://localhost:5173'
  if (!origin || origin !== trustedOrigin) return response.status(403).json({ error: 'Request origin is missing or not allowed.' })
  return next()
}
