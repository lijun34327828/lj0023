import { Router, type Request, type Response } from 'express'
import { getDb } from '../database.js'

const router = Router()

router.get('/templates', (_req: Request, res: Response) => {
  try {
    const db = getDb()
    db.prepare('CREATE TABLE IF NOT EXISTS report_template (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT, config TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)').run()
    const templates = db.prepare(`
      SELECT id, name, description, config, created_at, updated_at FROM report_template ORDER BY updated_at DESC
    `).all()
    res.json(templates.map((t: any) => ({ ...t, config: t.config ? JSON.parse(t.config) : {} })))
  } catch (err) {
    console.error('Templates error:', err)
    res.status(500).json({ error: 'Failed to load templates' })
  }
})

router.post('/templates', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { name, description, config } = req.body
    if (!name) { res.status(400).json({ error: 'Name required' }); return }
    db.prepare('CREATE TABLE IF NOT EXISTS report_template (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, description TEXT, config TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)').run()
    const r = db.prepare('INSERT INTO report_template (name, description, config, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)')
      .run(name, description || '', JSON.stringify(config || {}))
    res.json({ id: Number(r.lastInsertRowid), name, description, config })
  } catch (err) {
    console.error('Create template error:', err)
    res.status(500).json({ error: 'Failed to create template' })
  }
})

router.put('/templates/:id', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { id } = req.params
    const { name, description, config } = req.body
    db.prepare('UPDATE report_template SET name = ?, description = ?, config = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(name, description || '', JSON.stringify(config || {}), id)
    res.json({ id: Number(id), name, description, config })
  } catch (err) {
    console.error('Update template error:', err)
    res.status(500).json({ error: 'Failed to update template' })
  }
})

router.delete('/templates/:id', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { id } = req.params
    db.prepare('DELETE FROM report_template WHERE id = ?').run(id)
    res.json({ success: true, id: Number(id) })
  } catch (err) {
    console.error('Delete template error:', err)
    res.status(500).json({ error: 'Failed to delete template' })
  }
})

router.get('/data', (req: Request, res: Response) => {
  const db = getDb()
  const page = parseInt(req.query.page as string) || 1
  const pageSize = parseInt(req.query.pageSize as string) || 20
  const tierType = req.query.tierType as string
  const category = req.query.category as string
  const startDate = req.query.startDate as string
  const endDate = req.query.endDate as string

  let where = '1=1'
  const params: any[] = []

  if (tierType) { where += ' AND roi.tier_type = ?'; params.push(tierType) }
  if (category) { where += ' AND c.name LIKE ?'; params.push(`%${category}%`) }
  if (startDate) { where += ' AND DATE(ro.order_time) >= ?'; params.push(startDate) }
  if (endDate) { where += ' AND DATE(ro.order_time) <= ?'; params.push(endDate) }

  const total = db.prepare(`SELECT COUNT(*) as c FROM retail_order_item roi JOIN retail_order ro ON roi.order_id = ro.id JOIN blind_box_category c ON roi.category_id = c.id WHERE ${where}`).get(...params) as { c: number }

  const data = db.prepare(`
    SELECT ro.order_no, ro.order_time, ro.total_amount, ro.channel, ro.shelf,
      c.name as category_name, roi.tier_type, roi.quantity, roi.price,
      m.name as member_name, m.level as member_level
    FROM retail_order_item roi
    JOIN retail_order ro ON roi.order_id = ro.id
    JOIN blind_box_category c ON roi.category_id = c.id
    LEFT JOIN member m ON ro.member_id = m.id
    WHERE ${where}
    ORDER BY ro.order_time DESC LIMIT ? OFFSET ?
  `).all(...params, pageSize, (page - 1) * pageSize)

  res.json({ data, total: total.c, page, pageSize, totalPages: Math.ceil(total.c / pageSize) })
})

router.get('/drilldown/:orderId', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { orderId } = req.params
    const order = db.prepare(`
      SELECT ro.*, m.name as member_name, m.level as member_level, m.phone as member_phone,
        a.name as activity_name, a.type as activity_type, a.investment as activity_investment
      FROM retail_order ro
      LEFT JOIN member m ON ro.member_id = m.id
      LEFT JOIN activity a ON ro.activity_id = a.id
      WHERE ro.order_no = ? OR ro.id = ?
    `).get(orderId, orderId)

    if (!order) { res.status(404).json({ error: 'Order not found' }); return }

    const items = db.prepare(`
      SELECT roi.*, c.name as category_name, c.series as category_series, c.description as category_desc
      FROM retail_order_item roi
      JOIN blind_box_category c ON roi.category_id = c.id WHERE roi.order_id = ro.id
    `).all((order as any).id)

    const memberHistory = (order as any).member_id ? db.prepare(`
      SELECT id, order_no, order_time, total_amount, channel, shelf
      FROM retail_order WHERE member_id = ? AND id != ?
      ORDER BY order_time DESC LIMIT 5
    `).all((order as any).member_id, (order as any).id) : []

    const relatedUnboxing = items.length > 0 ? db.prepare(`
      SELECT ur.*, c.name as category_name FROM unboxing_record ur
      JOIN blind_box_category c ON ur.category_id = c.id
      WHERE ur.category_id IN (${items.map(() => '?').join(',')})
      ORDER BY ur.unbox_time DESC LIMIT 5
    `).all(...items.map((i: any) => i.category_id)) : []

    res.json({ order, items, memberHistory, relatedUnboxing })
  } catch (err) {
    console.error('Drilldown error:', err)
    res.status(500).json({ error: 'Drilldown query failed' })
  }
})

router.get('/heatmap/sales', (_req: Request, res: Response) => {
  const db = getDb()
  const last30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)

  const data = db.prepare(`
    SELECT c.name as category, ro.shelf, SUM(roi.quantity) as qty, SUM(roi.price * roi.quantity) as amount
    FROM retail_order_item roi
    JOIN retail_order ro ON roi.order_id = ro.id
    JOIN blind_box_category c ON roi.category_id = c.id
    WHERE DATE(ro.order_time) >= ?
    GROUP BY c.name, ro.shelf ORDER BY c.name, ro.shelf
  `).all(last30)

  const categories = [...new Set((data as any[]).map(d => d.category))]
  const shelves = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
  const values: number[][] = []

  for (const cat of categories) {
    const row: number[] = []
    for (const shelf of shelves) {
      const found = (data as any[]).find(d => d.category === cat && d.shelf === shelf)
      row.push(found ? parseFloat((found.amount || 0).toFixed(2)) : 0)
    }
    values.push(row)
  }

  res.json({ xAxis: shelves, yAxis: categories, values })
})

export default router
