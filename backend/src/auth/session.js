import jwt from 'jsonwebtoken'

export const SESSION_COOKIE = 'ghumo_session'
export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

export function getSessionSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new Error('JWT_SECRET must be set to a random value of at least 32 bytes.')
  }
  return secret
}

export function assertAuthConfiguration() {
  const secret = getSessionSecret()
  if (secret.toLowerCase().includes('replace-with')) {
    throw new Error('Replace the example JWT_SECRET with a newly generated random value.')
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set before starting the API.')
  }
  if (process.env.NODE_ENV === 'production' && process.env.DATABASE_SSL !== 'true') {
    let databaseHost
    try { databaseHost = new URL(process.env.DATABASE_URL).hostname } catch { throw new Error('DATABASE_URL must be a valid MySQL connection URL.') }
    if (!['localhost', '127.0.0.1', '::1'].includes(databaseHost)) throw new Error('Set DATABASE_SSL=true for remote production database connections.')
  }
  if (process.env.NODE_ENV === 'production' && !process.env.FRONTEND_URL) {
    throw new Error('FRONTEND_URL must be set to the trusted browser origin in production.')
  }
  const sameSite = process.env.COOKIE_SAME_SITE ?? 'lax'
  if (!['lax', 'strict', 'none'].includes(sameSite)) {
    throw new Error('COOKIE_SAME_SITE must be lax, strict, or none.')
  }
  if (sameSite === 'none' && process.env.NODE_ENV !== 'production') {
    throw new Error('COOKIE_SAME_SITE=none requires production HTTPS.')
  }
}

export function createSessionToken(userId) {
  return jwt.sign({}, getSessionSecret(), {
    algorithm: 'HS256',
    subject: userId,
    issuer: 'ghumo-india-api',
    audience: 'ghumo-india-app',
    expiresIn: '7d',
  })
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.COOKIE_SAME_SITE ?? 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  }
}

export function clearSessionCookieOptions() {
  const { maxAge: _maxAge, ...options } = sessionCookieOptions()
  return options
}

export function verifySessionToken(token) {
  return jwt.verify(token, getSessionSecret(), {
    algorithms: ['HS256'],
    issuer: 'ghumo-india-api',
    audience: 'ghumo-india-app',
  })
}
