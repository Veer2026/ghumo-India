import cors from 'cors'
import express from 'express'

const app = express()
app.use(cors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))
app.get('/api/health', (_request, response) => response.json({ status: 'ok', service: 'ghumo-india-api' }))
app.use((request, response) => response.status(404).json({ error: `Route not found: ${request.method} ${request.path}` }))

export default app
