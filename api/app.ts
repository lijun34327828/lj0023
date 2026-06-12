import express, {
  type Request,
  type Response,
  type NextFunction,
} from 'express'
import cors from 'cors'
import path from 'path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'url'
import { initDatabase } from './migrations.js'
import { seedData } from './seed.js'
import { getDb } from './database.js'
import dashboardRoutes from './routes/dashboard.js'
import inventoryRoutes from './routes/inventory.js'
import analysisRoutes from './routes/analysis.js'
import activityRoutes from './routes/activity.js'
import reportsRoutes from './routes/reports.js'
import adjustmentRoutes from './routes/adjustment.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config()

const dataDir = path.join(__dirname, '..', 'data')
import fs from 'fs'
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })

initDatabase()
seedData()

const app: express.Application = express()

app.use(cors())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

app.use('/api/dashboard', dashboardRoutes)
app.use('/api/inventory', inventoryRoutes)
app.use('/api/analysis', analysisRoutes)
app.use('/api/activity', activityRoutes)
app.use('/api/reports', reportsRoutes)
app.use('/api/adjustment', adjustmentRoutes)

app.use('/api/categories', (_req: Request, res: Response) => {
  const db = getDb()
  const categories = db.prepare('SELECT * FROM blind_box_category ORDER BY name').all()
  res.json(categories)
})

app.use(
  '/api/health',
  (req: Request, res: Response, next: NextFunction): void => {
    res.status(200).json({ success: true, message: 'ok' })
  },
)

app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
  console.error(error)
  res.status(500).json({ success: false, error: 'Server internal error' })
})

app.use((req: Request, res: Response) => {
  res.status(404).json({ success: false, error: 'API not found' })
})

export default app
