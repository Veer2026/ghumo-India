import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from '@prisma/client'

const connectionString = process.env.DATABASE_URL?.trim()
if (!connectionString) {
  throw new Error('DATABASE_URL must be set before initializing Prisma.')
}

let databaseUrl
try {
  databaseUrl = new URL(connectionString)
} catch {
  throw new Error('DATABASE_URL must be a valid MySQL connection URL.')
}
if (databaseUrl.protocol !== 'mysql:' || !databaseUrl.hostname || !databaseUrl.pathname.slice(1)) {
  throw new Error('DATABASE_URL must use mysql:// and include a host and database name.')
}

const adapter = new PrismaMariaDb({
  host: databaseUrl.hostname,
  port: Number(databaseUrl.port || 3306),
  user: decodeURIComponent(databaseUrl.username),
  password: decodeURIComponent(databaseUrl.password),
  database: decodeURIComponent(databaseUrl.pathname.slice(1)),
  ...(process.env.DATABASE_SSL === 'true' ? { ssl: true } : {}),
  connectionLimit: 5,
})

const prisma = new PrismaClient({ adapter })

export default prisma
