import { Router, type Request, type Response } from 'express'
import { getDb } from '../database.js'

const router = Router()

router.get('/traffic', (req: Request, res: Response) => {
  const db = getDb()
  const period = req.query.period as string || 'day'
  const startDate = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)

  let groupBy = 'DATE(record_date)'
  if (period === 'week') groupBy = "strftime('%Y-W%W', record_date)"
  if (period === 'month') groupBy = "strftime('%Y-%m', record_date)"

  const data = db.prepare(`
    SELECT ${groupBy} as period_label,
      SUM(enter_count) as enter_count,
      SUM(browse_count) as browse_count,
      SUM(try_count) as try_count,
      SUM(buy_count) as buy_count
    FROM traffic_record WHERE record_date >= ?
    GROUP BY ${groupBy} ORDER BY period_label
  `).all(startDate)

  res.json(data)
})

router.get('/funnel', (_req: Request, res: Response) => {
  const db = getDb()
  const last30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)

  const totalEnter = db.prepare(`SELECT COALESCE(SUM(enter_count), 0) as v FROM traffic_record WHERE record_date >= ?`).get(last30) as { v: number }
  const totalBrowse = db.prepare(`SELECT COALESCE(SUM(browse_count), 0) as v FROM traffic_record WHERE record_date >= ?`).get(last30) as { v: number }
  const totalTry = db.prepare(`SELECT COALESCE(SUM(try_count), 0) as v FROM traffic_record WHERE record_date >= ?`).get(last30) as { v: number }
  const totalBuy = db.prepare(`SELECT COALESCE(SUM(buy_count), 0) as v FROM traffic_record WHERE record_date >= ?`).get(last30) as { v: number }

  const orderCount = db.prepare(`SELECT COUNT(*) as v FROM retail_order WHERE DATE(order_time) >= ?`).get(last30) as { v: number }
  const repurchaseCount = db.prepare(`
    SELECT COUNT(*) as v FROM (
      SELECT member_id FROM retail_order WHERE DATE(order_time) >= ? AND member_id IS NOT NULL
      GROUP BY member_id HAVING COUNT(*) > 1
    )
  `).get(last30) as { v: number }

  const stages = [
    { stage: '进店', value: totalEnter.v, rate: 100 },
    { stage: '浏览', value: totalBrowse.v, rate: totalEnter.v > 0 ? parseFloat((totalBrowse.v / totalEnter.v * 100).toFixed(1)) : 0 },
    { stage: '试玩', value: totalTry.v, rate: totalEnter.v > 0 ? parseFloat((totalTry.v / totalEnter.v * 100).toFixed(1)) : 0 },
    { stage: '购买', value: totalBuy.v, rate: totalEnter.v > 0 ? parseFloat((totalBuy.v / totalEnter.v * 100).toFixed(1)) : 0 },
    { stage: '复购', value: repurchaseCount.v, rate: orderCount.v > 0 ? parseFloat((repurchaseCount.v / orderCount.v * 100).toFixed(1)) : 0 },
  ]

  res.json(stages)
})

router.get('/avgprice', (req: Request, res: Response) => {
  const db = getDb()
  const startDate = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)

  const data = db.prepare(`
    SELECT
      CASE
        WHEN total_amount < 50 THEN '0-50'
        WHEN total_amount < 100 THEN '50-100'
        WHEN total_amount < 200 THEN '100-200'
        WHEN total_amount < 300 THEN '200-300'
        WHEN total_amount < 500 THEN '300-500'
        ELSE '500+'
      END as price_range,
      COUNT(*) as count
    FROM retail_order WHERE DATE(order_time) >= ?
    GROUP BY price_range ORDER BY price_range
  `).all(startDate)

  res.json(data)
})

router.get('/repurchase', (_req: Request, res: Response) => {
  const db = getDb()

  const calcRepurchase = (days: number) => {
    const start = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)
    const total = db.prepare(`SELECT COUNT(DISTINCT member_id) as v FROM retail_order WHERE DATE(order_time) >= ? AND member_id IS NOT NULL`).get(start) as { v: number }
    const repurchased = db.prepare(`
      SELECT COUNT(*) as v FROM (
        SELECT member_id FROM retail_order WHERE DATE(order_time) >= ? AND member_id IS NOT NULL
        GROUP BY member_id HAVING COUNT(*) > 1
      )
    `).get(start) as { v: number }
    return total.v > 0 ? parseFloat((repurchased.v / total.v * 100).toFixed(2)) : 0
  }

  res.json({
    days7: calcRepurchase(7),
    days30: calcRepurchase(30),
    days90: calcRepurchase(90),
  })
})

router.get('/heatmap', (_req: Request, res: Response) => {
  const db = getDb()
  const last30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)

  const data = db.prepare(`
    SELECT hour, shelf, SUM(enter_count) as total_traffic
    FROM traffic_record WHERE record_date >= ?
    GROUP BY hour, shelf ORDER BY hour, shelf
  `).all(last30)

  const hours = Array.from({ length: 13 }, (_, i) => String(i + 9))
  const shelves = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
  const values: number[][] = []

  for (let i = 0; i < hours.length; i++) {
    const row: number[] = []
    for (const shelf of shelves) {
      const found = (data as any[]).find(d => d.hour === i + 9 && d.shelf === shelf)
      row.push(found ? found.total_traffic : 0)
    }
    values.push(row)
  }

  res.json({ xAxis: hours, yAxis: shelves, values })
})

router.post('/cross', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { dimensions, metrics, period, compareType, dateRange, filters } = req.body

    const start = dateRange?.start || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
    const end = dateRange?.end || new Date().toISOString().slice(0, 10)

    let groupBy = 'DATE(ro.order_time)'
    if (period === 'week') groupBy = "strftime('%Y-W%W', ro.order_time)"
    if (period === 'month') groupBy = "strftime('%Y-%m', ro.order_time)"

    const dimSelects: string[] = [`${groupBy} as period_label`]
    if (dimensions?.includes('shelf')) dimSelects.push('ro.shelf as shelf')
    if (dimensions?.includes('channel')) dimSelects.push('ro.channel as channel')
    if (dimensions?.includes('activity')) dimSelects.push('a.name as activity_name')
    if (dimensions?.includes('memberLevel')) dimSelects.push('m.level as member_level')
    if (dimensions?.includes('tierType')) dimSelects.push('roi.tier_type as tier_type')

    const metricSelects: string[] = []
    if (metrics?.includes('salesAmount')) metricSelects.push('SUM(ro.total_amount) as sales_amount')
    if (metrics?.includes('orderCount')) metricSelects.push('COUNT(DISTINCT ro.id) as order_count')
    if (metrics?.includes('avgPrice')) metricSelects.push('AVG(ro.total_amount) as avg_price')
    if (metrics?.includes('itemQty')) metricSelects.push('SUM(roi.quantity) as item_qty')
    if (metrics?.includes('memberCount')) metricSelects.push('COUNT(DISTINCT ro.member_id) as member_count')

    const whereClauses: string[] = ['DATE(ro.order_time) BETWEEN ? AND ?']
    const params: any[] = [start, end]

    if (filters?.shelf) { whereClauses.push('ro.shelf = ?'); params.push(filters.shelf) }
    if (filters?.channel) { whereClauses.push('ro.channel = ?'); params.push(filters.channel) }
    if (filters?.activityId) { whereClauses.push('ro.activity_id = ?'); params.push(filters.activityId) }
    if (filters?.tierType) { whereClauses.push('roi.tier_type = ?'); params.push(filters.tierType) }
    if (filters?.categoryId) { whereClauses.push('roi.category_id = ?'); params.push(filters.categoryId) }

    const whereStr = whereClauses.join(' AND ')
    const allSelects = [...dimSelects, ...metricSelects].join(', ')
    const groupByCols = dimSelects.map(s => s.split(' as ')[0]).join(', ')

    const joinStr = [
      'LEFT JOIN retail_order_item roi ON roi.order_id = ro.id',
      'LEFT JOIN activity a ON ro.activity_id = a.id',
      'LEFT JOIN member m ON ro.member_id = m.id',
    ].join(' ')

    const data = db.prepare(`
      SELECT ${allSelects} FROM retail_order ro
      ${joinStr}
      WHERE ${whereStr}
      GROUP BY ${groupByCols} ORDER BY ${groupByCols}
    `).all(...params)

    const totals: Record<string, number> = {}
    if (metrics?.includes('salesAmount')) totals.salesAmount = (data as any[]).reduce((s, d: any) => s + (d.sales_amount || 0), 0)
    if (metrics?.includes('orderCount')) totals.orderCount = (data as any[]).reduce((s, d: any) => s + (d.order_count || 0), 0)
    if (metrics?.includes('itemQty')) totals.itemQty = (data as any[]).reduce((s, d: any) => s + (d.item_qty || 0), 0)
    if (metrics?.includes('memberCount')) totals.memberCount = (data as any[]).reduce((s, d: any) => s + (d.member_count || 0), 0)

    if (compareType === 'yoy') {
      const prevStart = new Date(new Date(start).getTime() - 365 * 86400000).toISOString().slice(0, 10)
      const prevEnd = new Date(new Date(end).getTime() - 365 * 86400000).toISOString().slice(0, 10)
      const prevParams = [prevStart, prevEnd, ...params.slice(2)]
      const prevData = db.prepare(`
        SELECT ${allSelects} FROM retail_order ro
        ${joinStr}
        WHERE ${whereStr}
        GROUP BY ${groupByCols} ORDER BY ${groupByCols}
      `).all(...prevParams)
      res.json({ current: data, previous: prevData, compareType: 'yoy', totals, start, end })
    } else if (compareType === 'mom') {
      const rangeDays = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 86400000)
      const prevStart = new Date(new Date(start).getTime() - rangeDays * 86400000).toISOString().slice(0, 10)
      const prevEnd = start
      const prevParams = [prevStart, prevEnd, ...params.slice(2)]
      const prevData = db.prepare(`
        SELECT ${allSelects} FROM retail_order ro
        ${joinStr}
        WHERE ${whereStr}
        GROUP BY ${groupByCols} ORDER BY ${groupByCols}
      `).all(...prevParams)
      res.json({ current: data, previous: prevData, compareType: 'mom', totals, start, end })
    } else {
      res.json({ current: data, previous: [], compareType: 'proportion', totals, start, end })
    }
  } catch (err) {
    console.error('Cross analysis error:', err)
    res.status(500).json({ error: 'Cross analysis query failed' })
  }
})

export default router
