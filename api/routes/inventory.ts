import { Router, type Request, type Response } from 'express'
import { getDb } from '../database.js'

const router = Router()

router.get('/probability', (_req: Request, res: Response) => {
  const db = getDb()
  const configs = db.prepare(`
    SELECT pc.id, c.name as category_name, c.series, pc.tier_name, pc.tier_type, pc.probability, pc.effective_date
    FROM probability_config pc JOIN blind_box_category c ON pc.category_id = c.id
    ORDER BY c.name, pc.tier_type
  `).all()
  res.json(configs)
})

router.post('/probability', (req: Request, res: Response) => {
  const db = getDb()
  const { category_id, tier_name, tier_type, probability, effective_date } = req.body
  if (!category_id || !tier_name || !tier_type || probability === undefined || !effective_date) {
    res.status(400).json({ error: 'Missing required fields' })
    return
  }
  const r = db.prepare('INSERT INTO probability_config (category_id, tier_name, tier_type, probability, effective_date) VALUES (?, ?, ?, ?, ?)')
    .run(category_id, tier_name, tier_type, probability, effective_date)
  res.json({ id: Number(r.lastInsertRowid), category_id, tier_name, tier_type, probability, effective_date })
})

router.put('/probability/:id', (req: Request, res: Response) => {
  const db = getDb()
  const { id } = req.params
  const { tier_name, tier_type, probability, effective_date } = req.body
  db.prepare('UPDATE probability_config SET tier_name = ?, tier_type = ?, probability = ?, effective_date = ? WHERE id = ?')
    .run(tier_name, tier_type, probability, effective_date, id)
  res.json({ id: Number(id), tier_name, tier_type, probability, effective_date })
})

router.get('/calculation', (_req: Request, res: Response) => {
  const db = getDb()
  const categories = db.prepare('SELECT id, name, series FROM blind_box_category').all() as { id: number; name: string; series: string }[]
  const result = []

  for (const cat of categories) {
    const probs = db.prepare('SELECT tier_type, probability FROM probability_config WHERE category_id = ? ORDER BY effective_date DESC').all(cat.id) as { tier_type: string; probability: number }[]

    const totalPurchased = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM purchase_item WHERE category_id = ?').get(cat.id) as { qty: number }

    for (const prob of probs) {
      const purchased = db.prepare(`
        SELECT COALESCE(SUM(pi.quantity), 0) as qty FROM purchase_item pi
        JOIN probability_config pc ON pc.category_id = pi.category_id AND pc.tier_type = ?
        WHERE pi.category_id = ?
      `).get(prob.tier_type, cat.id) as { qty: number }

      const shipped = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM retail_order_item WHERE category_id = ? AND tier_type = ?').get(cat.id, prob.tier_type) as { qty: number }
      const unboxed = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM unboxing_record WHERE category_id = ? AND tier_type = ?').get(cat.id, prob.tier_type) as { qty: number }
      const redeemed = db.prepare('SELECT COALESCE(COUNT(*), 0) as qty FROM redemption_record WHERE category_id = ?').get(cat.id) as { qty: number }
      const lost = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM loss_record WHERE category_id = ? AND tier_type = ?').get(cat.id, prob.tier_type) as { qty: number }

      const actualStock = purchased.qty - shipped.qty - unboxed.qty - redeemed.qty - lost.qty
      const theoreticalStock = Math.round(totalPurchased.qty * prob.probability) - shipped.qty
      const deviationRate = theoreticalStock > 0 ? ((actualStock - theoreticalStock) / theoreticalStock * 100) : 0

      const totalShipped = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM retail_order_item WHERE category_id = ?').get(cat.id) as { qty: number }
      const shipmentRatio = totalShipped.qty > 0 ? (shipped.qty / totalShipped.qty * 100) : 0

      result.push({
        categoryName: cat.name,
        tierName: prob.tier_type === 'hidden' ? '隐藏款' : prob.tier_type === 'rare' ? '稀有款' : '普通款',
        tierType: prob.tier_type,
        theoreticalStock: Math.max(0, theoreticalStock),
        actualStock: Math.max(0, actualStock),
        deviationRate: parseFloat(deviationRate.toFixed(2)),
        shipmentCount: shipped.qty,
        shipmentRatio: parseFloat(shipmentRatio.toFixed(2)),
        isWarning: actualStock < 5 || Math.abs(deviationRate) > 20
      })
    }
  }

  res.json(result)
})

router.get('/shipment-ratio', (_req: Request, res: Response) => {
  const db = getDb()
  const data = db.prepare(`
    SELECT DATE(ro.order_time) as date,
      SUM(CASE WHEN roi.tier_type = 'hidden' THEN roi.quantity ELSE 0 END) as hidden_count,
      SUM(CASE WHEN roi.tier_type = 'rare' THEN roi.quantity ELSE 0 END) as rare_count,
      SUM(roi.quantity) as total_count
    FROM retail_order_item roi JOIN retail_order ro ON roi.order_id = ro.id
    WHERE ro.order_time >= DATE('now', '-90 days')
    GROUP BY DATE(ro.order_time) ORDER BY date
  `).all()

  res.json(data.map((d: any) => ({
    ...d,
    hidden_ratio: d.total_count > 0 ? parseFloat((d.hidden_count / d.total_count * 100).toFixed(2)) : 0,
    rare_ratio: d.total_count > 0 ? parseFloat((d.rare_count / d.total_count * 100).toFixed(2)) : 0,
  })))
})

router.get('/warnings', (_req: Request, res: Response) => {
  const db = getDb()
  const calcs = db.prepare(`
    SELECT c.name as category_name, pc.tier_type, pc.probability,
      (SELECT COALESCE(SUM(pi.quantity), 0) FROM purchase_item pi WHERE pi.category_id = c.id) as total_purchased,
      (SELECT COALESCE(SUM(roi.quantity), 0) FROM retail_order_item roi WHERE roi.category_id = c.id AND roi.tier_type = pc.tier_type) as shipped
    FROM blind_box_category c JOIN probability_config pc ON pc.category_id = c.id
  `).all() as any[]

  const warnings = calcs
    .map(c => {
      const theoretical = Math.round(c.total_purchased * c.probability) - c.shipped
      return { ...c, theoretical, isWarning: theoretical < 5 }
    })
    .filter(c => c.isWarning)

  res.json(warnings)
})

export default router
