import { Router, type Request, type Response } from 'express'
import { getDb } from '../database.js'

const router = Router()

router.get('/list', (_req: Request, res: Response) => {
  const db = getDb()
  const activities = db.prepare(`
    SELECT a.*,
      COALESCE((SELECT SUM(ro.total_amount) FROM retail_order ro WHERE ro.activity_id = a.id), 0) as revenue
    FROM activity a ORDER BY a.start_date DESC
  `).all()

  const result = (activities as any[]).map(a => ({
    ...a,
    roi: a.investment > 0 ? parseFloat(((a.revenue - a.investment) / a.investment * 100).toFixed(2)) : 0
  }))

  res.json(result)
})

router.get('/:id/roi', (req: Request, res: Response) => {
  const db = getDb()
  const { id } = req.params

  const activity = db.prepare('SELECT * FROM activity WHERE id = ?').get(id) as any
  if (!activity) {
    res.status(404).json({ error: 'Activity not found' })
    return
  }

  const revenue = db.prepare(`
    SELECT COALESCE(SUM(ro.total_amount), 0) as revenue, COALESCE(COUNT(*), 0) as order_count,
      COALESCE(AVG(ro.total_amount), 0) as avg_price
    FROM retail_order ro WHERE ro.activity_id = ?
  `).get(id) as { revenue: number; order_count: number; avg_price: number }

  const dailyRevenue = db.prepare(`
    SELECT DATE(ro.order_time) as date, SUM(ro.total_amount) as amount, COUNT(*) as count
    FROM retail_order ro WHERE ro.activity_id = ?
    GROUP BY DATE(ro.order_time) ORDER BY date
  `).all(id)

  const costPerOrder = revenue.order_count > 0 ? activity.investment / revenue.order_count : 0

  res.json({
    activity,
    revenue: parseFloat(revenue.revenue.toFixed(2)),
    orderCount: revenue.order_count,
    avgPrice: parseFloat(revenue.avg_price.toFixed(2)),
    roi: activity.investment > 0 ? parseFloat(((revenue.revenue - activity.investment) / activity.investment * 100).toFixed(2)) : 0,
    costPerOrder: parseFloat(costPerOrder.toFixed(2)),
    dailyRevenue
  })
})

router.get('/compare/overview', (_req: Request, res: Response) => {
  const db = getDb()
  const activities = db.prepare(`
    SELECT a.id, a.name, a.type, a.start_date, a.end_date, a.investment, a.status,
      COALESCE((SELECT SUM(ro.total_amount) FROM retail_order ro WHERE ro.activity_id = a.id), 0) as revenue,
      COALESCE((SELECT COUNT(*) FROM retail_order ro WHERE ro.activity_id = a.id), 0) as order_count
    FROM activity a WHERE a.status = 'ended' OR a.status = 'active'
    ORDER BY a.start_date DESC
  `).all()

  res.json((activities as any[]).map(a => ({
    ...a,
    roi: a.investment > 0 ? parseFloat(((a.revenue - a.investment) / a.investment * 100).toFixed(2)) : 0
  })))
})

export default router
