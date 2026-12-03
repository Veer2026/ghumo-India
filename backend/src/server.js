import 'dotenv/config'
import { createApp } from './app.js'
import prisma from './config/prisma.js'
import { assertAuthConfiguration } from './auth/session.js'

assertAuthConfiguration()
const port = Number(process.env.PORT ?? 4000)
const app = createApp({ prisma })

app.listen(port, () => console.log(`Ghumo India API listening on http://localhost:${port}`))
