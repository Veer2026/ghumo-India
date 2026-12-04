import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { clearSessionCookieOptions, createSessionToken, SESSION_COOKIE, sessionCookieOptions } from './session.js'
import { loginSchema, registerSchema, validationErrors } from './validation.js'

const publicUserSelect = { id: true, name: true, email: true, phone: true, role: true, createdAt: true }
const BCRYPT_ROUNDS = 12
const dummyPasswordHash = bcrypt.hash(randomBytes(32).toString('hex'), BCRYPT_ROUNDS)

function respondWithValidationError(response, error) {
  return response.status(400).json({ error: 'Please check the highlighted fields.', fields: validationErrors(error) })
}

function setSession(response, userId) {
  response.cookie(SESSION_COOKIE, createSessionToken(userId), sessionCookieOptions())
}

function serializeUser(user) {
  return { id: user.id, name: user.name, email: user.email, mobile: user.phone, role: user.role, createdAt: user.createdAt }
}

export async function register(request, response, next) {
  const parsed = registerSchema.safeParse(request.body)
  if (!parsed.success) return respondWithValidationError(response, parsed.error)

  const { name, email, mobile, password } = parsed.data
  const prisma = request.app.locals.prisma

  try {
    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone: mobile }] },
      select: { email: true, phone: true },
    })
    if (existingUser) {
      const field = existingUser.email === email ? 'email' : 'mobile'
      return response.status(409).json({ error: 'An account already exists with those details.', fields: { [field]: field === 'email' ? 'This email is already registered.' : 'This mobile number is already registered.' } })
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)
    const user = await prisma.user.create({
      data: { name, email, phone: mobile, passwordHash, role: 'CUSTOMER' },
      select: publicUserSelect,
    })
    setSession(response, user.id)
    return response.status(201).json({ user: serializeUser(user) })
  } catch (error) {
    if (error.code === 'P2002') {
      const field = error.meta?.target?.includes?.('phone') ? 'mobile' : 'email'
      return response.status(409).json({ error: 'An account already exists with those details.', fields: { [field]: field === 'email' ? 'This email is already registered.' : 'This mobile number is already registered.' } })
    }
    return next(error)
  }
}

export async function login(request, response, next) {
  const parsed = loginSchema.safeParse(request.body)
  if (!parsed.success) return respondWithValidationError(response, parsed.error)

  try {
    const user = await request.app.locals.prisma.user.findUnique({ where: { email: parsed.data.email } })
    const hashToCompare = user?.passwordHash ?? await dummyPasswordHash
    const passwordMatches = await bcrypt.compare(parsed.data.password, hashToCompare)
    if (!user || !passwordMatches || user.isActive === false) return response.status(401).json({ error: 'Email or password is incorrect.' })

    setSession(response, user.id)
    return response.json({ user: serializeUser(user) })
  } catch (error) {
    return next(error)
  }
}

export function currentUser(request, response) {
  return response.json({ user: serializeUser(request.user) })
}

export function logout(_request, response) {
  response.clearCookie(SESSION_COOKIE, clearSessionCookieOptions())
  return response.status(204).end()
}
