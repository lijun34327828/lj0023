import { Router, type Request, type Response } from 'express'
import { getDb } from '../database.js'

const router = Router()

router.get('/checks', (_req: Request, res: Response) => {
  try {
    const db = getDb()
    const checks = db.prepare(`
      SELECT ic.*,
        (SELECT COUNT(*) FROM check_difference cd WHERE cd.check_id = ic.id AND cd.red_flush = 1) as red_flush_count,
        (SELECT COUNT(*) FROM check_difference cd WHERE cd.check_id = ic.id) as diff_count,
        (SELECT COALESCE(SUM(ABS(cd.difference)), 0) FROM check_difference cd WHERE cd.check_id = ic.id) as total_diff_qty
      FROM inventory_check ic ORDER BY ic.check_date DESC
    `).all()
    res.json(checks)
  } catch (err) {
    console.error('Checks error:', err)
    res.status(500).json({ error: 'Failed to load checks' })
  }
})

router.get('/checks/:id', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { id } = req.params

    const check = db.prepare('SELECT * FROM inventory_check WHERE id = ?').get(id)
    const diffs = db.prepare(`
      SELECT cd.*, c.name as category_name, c.series as category_series FROM check_difference cd
      JOIN blind_box_category c ON cd.category_id = c.id WHERE cd.check_id = ?
    `).all(id)

    const summary = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN difference < 0 THEN difference ELSE 0 END), 0) as total_loss,
        COALESCE(SUM(CASE WHEN difference > 0 THEN difference ELSE 0 END), 0) as total_gain,
        COALESCE(SUM(red_flush), 0) as red_flush_count,
        COUNT(*) as total_diffs
      FROM check_difference WHERE check_id = ?
    `).get(id)

    res.json({ check, diffs, summary })
  } catch (err) {
    console.error('Check detail error:', err)
    res.status(500).json({ error: 'Failed to load check detail' })
  }
})

router.post('/checks', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { check_date, checker, differences } = req.body

    const r = db.prepare('INSERT INTO inventory_check (check_date, checker, status) VALUES (?, ?, ?)').run(check_date, checker, 'pending')
    const checkId = Number(r.lastInsertRowid)

    const insertDiff = db.prepare('INSERT INTO check_difference (check_id, category_id, tier_type, system_qty, actual_qty, difference, reason, red_flush) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')

    const tx = db.transaction((diffs: any[]) => {
      for (const d of diffs) {
        const diff = d.actual_qty - d.system_qty
        const shouldRedFlush = diff < 0 && Math.abs(diff) >= 2 ? 1 : 0
        insertDiff.run(checkId, d.category_id, d.tier_type, d.system_qty, d.actual_qty, diff, d.reason || '', shouldRedFlush)
      }
    })

    tx(differences || [])
    db.prepare('UPDATE inventory_check SET status = ? WHERE id = ?').run('completed', checkId)

    res.json({ id: checkId, check_date, checker, status: 'completed' })
  } catch (err) {
    console.error('Create check error:', err)
    res.status(500).json({ error: 'Failed to create check' })
  }
})

router.post('/checks/:id/red-flush', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { id } = req.params
    const { diffId, apply } = req.body

    if (apply) {
      db.prepare('UPDATE check_difference SET red_flush = 1 WHERE id = ? AND check_id = ?').run(diffId, id)
      const diff = db.prepare('SELECT * FROM check_difference WHERE id = ?').get(diffId) as any
      if (diff) {
        db.prepare(`
          INSERT INTO loss_record (category_id, tier_type, quantity, reason, loss_time)
          VALUES (?, ?, ?, ?, DATE('now'))
        `).run(diff.category_id, diff.tier_type, Math.abs(diff.difference), `盘点红冲 #${id}`)
      }
    } else {
      db.prepare('UPDATE check_difference SET red_flush = 0 WHERE id = ? AND check_id = ?').run(diffId, id)
    }

    res.json({ success: true, checkId: Number(id), diffId: Number(diffId) })
  } catch (err) {
    console.error('Red flush error:', err)
    res.status(500).json({ error: 'Failed to process red flush' })
  }
})

router.get('/corrections', (_req: Request, res: Response) => {
  try {
    const db = getDb()
    const corrections = db.prepare(`
      SELECT dc.*, ic.check_date, ic.checker,
        CASE
          WHEN dc.target_table = 'retail_order' THEN '零售订单'
          WHEN dc.target_table = 'unboxing_record' THEN '拆盒记录'
          WHEN dc.target_table = 'loss_record' THEN '损耗记录'
          WHEN dc.target_table = 'redemption_record' THEN '兑换记录'
          ELSE dc.target_table
        END as target_table_label
      FROM data_correction dc
      LEFT JOIN inventory_check ic ON dc.check_id = ic.id
      ORDER BY dc.created_at DESC
    `).all()
    res.json(corrections)
  } catch (err) {
    console.error('Corrections error:', err)
    res.status(500).json({ error: 'Failed to load corrections' })
  }
})

router.post('/corrections', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { check_id, target_table, target_id, old_value, new_value, reason } = req.body

    if (!target_table || !target_id) {
      res.status(400).json({ error: 'target_table and target_id required' })
      return
    }

    const r = db.prepare(`
      INSERT INTO data_correction (check_id, target_table, target_id, old_value, new_value, status, recalc_status, reason)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      check_id || null,
      target_table,
      target_id,
      String(old_value ?? ''),
      String(new_value ?? ''),
      'pending',
      'pending',
      reason || ''
    )

    res.json({
      id: Number(r.lastInsertRowid),
      check_id,
      target_table,
      target_id,
      old_value,
      new_value,
      status: 'pending',
      recalc_status: 'pending',
      reason
    })
  } catch (err) {
    console.error('Create correction error:', err)
    res.status(500).json({ error: 'Failed to create correction' })
  }
})

router.put('/corrections/:id/approve', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { id } = req.params

    db.prepare('UPDATE data_correction SET status = ?, recalc_status = ?, approved_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run('approved', 'running', id)

    setTimeout(() => {
      try {
        const c = db.prepare('SELECT * FROM data_correction WHERE id = ?').get(id) as any
        if (c && c.target_table && c.target_id) {
          try {
            const columns = db.prepare(`PRAGMA table_info(${c.target_table})`).all() as any[]
            const qtyCol = columns.find((col: any) => col.name === 'quantity')
            if (qtyCol) {
              db.prepare(`UPDATE ${c.target_table} SET quantity = ? WHERE id = ?`)
                .run(parseInt(c.new_value) || 0, c.target_id)
            }
          } catch (_e) { /* ignore */ }
        }
        db.prepare('UPDATE data_correction SET recalc_status = ?, recalculated_at = CURRENT_TIMESTAMP WHERE id = ?')
          .run('completed', id)
      } catch (_e) { /* ignore */ }
    }, 1500)

    res.json({ id: Number(id), status: 'approved', recalc_status: 'running' })
  } catch (err) {
    console.error('Approve correction error:', err)
    res.status(500).json({ error: 'Failed to approve correction' })
  }
})

router.put('/corrections/:id/reject', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const { id } = req.params

    db.prepare('UPDATE data_correction SET status = ?, recalc_status = ?, rejected_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run('rejected', 'pending', id)

    res.json({ id: Number(id), status: 'rejected', recalc_status: 'pending' })
  } catch (err) {
    console.error('Reject correction error:', err)
    res.status(500).json({ error: 'Failed to reject correction' })
  }
})

router.post('/recalculate', (_req: Request, res: Response) => {
  try {
    const db = getDb()

    const pendingCorrections = db.prepare("SELECT * FROM data_correction WHERE status = 'approved' AND recalc_status != 'completed'").all() as any[]

    const tx = db.transaction((corrections: any[]) => {
      for (const c of corrections) {
        try {
          const columns = db.prepare(`PRAGMA table_info(${c.target_table})`).all() as any[]
          const qtyCol = columns.find((col: any) => col.name === 'quantity')
          if (qtyCol) {
            db.prepare(`UPDATE ${c.target_table} SET quantity = ? WHERE id = ?`)
              .run(parseInt(c.new_value) || 0, c.target_id)
          }
        } catch (_e) { /* ignore */ }
        db.prepare('UPDATE data_correction SET recalc_status = ?, recalculated_at = CURRENT_TIMESTAMP WHERE id = ?')
          .run('completed', c.id)
      }
    })

    tx(pendingCorrections)

    const pendingCount = pendingCorrections.length
    const totalCount = (db.prepare("SELECT COUNT(*) as c FROM data_correction").get() as any).c

    res.json({
      recalculated: pendingCount,
      totalCorrections: totalCount,
      message: `${pendingCount} corrections recalculated successfully`
    })
  } catch (err) {
    console.error('Recalculate error:', err)
    res.status(500).json({ error: 'Failed to recalculate' })
  }
})

router.get('/merge', (_req: Request, res: Response) => {
  try {
    const db = getDb()

    const retailTotal = db.prepare(`
      SELECT
        COALESCE(SUM(total_amount), 0) as amount,
        COALESCE(COUNT(*), 0) as count,
        COALESCE(SUM(CASE WHEN member_id IS NOT NULL THEN 1 ELSE 0 END), 0) as member_count
      FROM retail_order
    `).get() as { amount: number; count: number; member_count: number }

    const retailItems = db.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN tier_type = 'hidden' THEN quantity ELSE 0 END), 0) as hidden_qty,
        COALESCE(SUM(CASE WHEN tier_type = 'rare' THEN quantity ELSE 0 END), 0) as rare_qty,
        COALESCE(SUM(CASE WHEN tier_type = 'normal' THEN quantity ELSE 0 END), 0) as normal_qty,
        COALESCE(SUM(quantity * price), 0) as items_revenue
      FROM retail_order_item
    `).get() as any

    const redemptionTotal = db.prepare(`
      SELECT
        COALESCE(SUM(points_cost), 0) as points,
        COALESCE(COUNT(*), 0) as count,
        COALESCE(COUNT(DISTINCT member_id), 0) as member_count
      FROM redemption_record
    `).get() as { points: number; count: number; member_count: number }

    const lossTotal = db.prepare(`
      SELECT
        COALESCE(SUM(quantity), 0) as qty,
        COALESCE(COUNT(*), 0) as count
      FROM loss_record
    `).get() as { qty: number; count: number }

    const unboxingTotal = db.prepare(`
      SELECT
        COALESCE(SUM(quantity), 0) as qty,
        COALESCE(SUM(CASE WHEN tier_type = 'hidden' THEN quantity ELSE 0 END), 0) as hidden_qty,
        COALESCE(SUM(CASE WHEN tier_type = 'rare' THEN quantity ELSE 0 END), 0) as rare_qty
      FROM unboxing_record
    `).get() as any

    const purchaseTotal = db.prepare(`
      SELECT
        COALESCE(SUM(pi.quantity), 0) as qty,
        COALESCE(SUM(pi.quantity * pi.unit_price), 0) as cost
      FROM purchase_item pi
      JOIN purchase_order po ON pi.order_id = po.id
      WHERE po.status = 'completed'
    `).get() as { qty: number; cost: number }

    const pointsValueRate = 0.1
    const combinedRevenue = retailTotal.amount + redemptionTotal.points * pointsValueRate
    const grossProfit = combinedRevenue - purchaseTotal.cost
    const grossMargin = combinedRevenue > 0 ? (grossProfit / combinedRevenue * 100) : 0

    res.json({
      retail: {
        totalAmount: parseFloat(retailTotal.amount.toFixed(2)),
        orderCount: retailTotal.count,
        memberCount: retailTotal.member_count,
        itemsRevenue: parseFloat(retailItems.items_revenue.toFixed(2)),
        hiddenQty: retailItems.hidden_qty,
        rareQty: retailItems.rare_qty,
        normalQty: retailItems.normal_qty
      },
      redemption: {
        totalPoints: redemptionTotal.points,
        orderCount: redemptionTotal.count,
        memberCount: redemptionTotal.member_count,
        pointsValue: parseFloat((redemptionTotal.points * pointsValueRate).toFixed(2))
      },
      loss: {
        totalQuantity: lossTotal.qty,
        recordCount: lossTotal.count
      },
      unboxing: {
        totalQuantity: unboxingTotal.qty,
        hiddenQty: unboxingTotal.hidden_qty,
        rareQty: unboxingTotal.rare_qty
      },
      purchase: {
        totalQuantity: purchaseTotal.qty,
        totalCost: parseFloat(purchaseTotal.cost.toFixed(2))
      },
      combined: {
        combinedRevenue: parseFloat(combinedRevenue.toFixed(2)),
        grossProfit: parseFloat(grossProfit.toFixed(2)),
        grossMargin: parseFloat(grossMargin.toFixed(2)),
        pointsValueRate
      }
    })
  } catch (err) {
    console.error('Merge stats error:', err)
    res.status(500).json({ error: 'Failed to load merge stats' })
  }
})

export default router
