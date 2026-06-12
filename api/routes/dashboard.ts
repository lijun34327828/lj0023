import { Router, type Request, type Response } from 'express'
import { getDb } from '../database.js'

const router = Router()

router.get('/kpi', (_req: Request, res: Response) => {
  try {
    const db = getDb()
    const today = new Date()
    const todayStr = today.toISOString().slice(0, 10)

    const oneYearAgo = new Date(today.getTime() - 365 * 86400000)
    const oneYearAgoStr = oneYearAgo.toISOString().slice(0, 10)
    const oneYearAgoEndStr = new Date(oneYearAgo.getTime() + 86400000 - 1).toISOString().slice(0, 10)

    const thirtyDaysAgo = new Date(today.getTime() - 30 * 86400000)
    const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().slice(0, 10)
    const prevMonthEnd = new Date(thirtyDaysAgo.getTime() - 86400000)
    const prevMonthEndStr = prevMonthEnd.toISOString().slice(0, 10)
    const prevMonthStart = new Date(prevMonthEnd.getTime() - 29 * 86400000)
    const prevMonthStartStr = prevMonthStart.toISOString().slice(0, 10)

    const todaySales = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as amount, COALESCE(COUNT(*), 0) as count
      FROM retail_order WHERE DATE(order_time) = ?
    `).get(todayStr) as { amount: number; count: number }

    const yoySales = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as amount, COALESCE(COUNT(*), 0) as count
      FROM retail_order WHERE DATE(order_time) BETWEEN ? AND ?
    `).get(oneYearAgoStr, oneYearAgoEndStr) as { amount: number; count: number }

    const momSales = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as amount, COALESCE(COUNT(*), 0) as count
      FROM retail_order WHERE DATE(order_time) BETWEEN ? AND ?
    `).get(prevMonthStartStr, prevMonthEndStr) as { amount: number; count: number }

    const currentPeriodSales = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as amount, COALESCE(COUNT(*), 0) as count
      FROM retail_order WHERE DATE(order_time) BETWEEN ? AND ?
    `).get(thirtyDaysAgoStr, todayStr) as { amount: number; count: number }

    const totalPurchasedQty = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM purchase_item').get() as { qty: number }
    const totalRetailQty = db.prepare("SELECT COALESCE(SUM(quantity), 0) as qty FROM retail_order_item WHERE tier_type != 'normal'").get() as { qty: number }
    const totalAllQty = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM retail_order_item').get() as { qty: number }

    const calcChange = (cur: number, prev: number) => prev > 0 ? ((cur - prev) / prev * 100) : 0

    const salesAmount = todaySales.amount || 0
    const salesAmountYoy = calcChange(salesAmount, yoySales.amount)
    const salesAmountMom = calcChange(currentPeriodSales.amount, momSales.amount)
    const orderCount = todaySales.count || 0
    const orderCountYoy = calcChange(orderCount, yoySales.count)
    const orderCountMom = calcChange(currentPeriodSales.count, momSales.count)
    const avgPrice = orderCount > 0 ? salesAmount / orderCount : 0
    const prevYoyAvg = yoySales.count > 0 ? yoySales.amount / yoySales.count : 0
    const prevMomAvg = momSales.count > 0 ? momSales.amount / momSales.count : 0
    const avgPriceYoy = calcChange(avgPrice, prevYoyAvg)
    const avgPriceMom = calcChange(avgPrice, prevMomAvg)

    const rareStock = Math.max(0, totalPurchasedQty.qty - totalRetailQty.qty)
    const rareStockRatio = totalAllQty.qty > 0 ? (totalRetailQty.qty / totalAllQty.qty * 100) : 0

    res.json({
      date: todayStr,
      salesAmount: parseFloat(salesAmount.toFixed(2)),
      salesAmountYoy: parseFloat(salesAmountYoy.toFixed(2)),
      salesAmountMom: parseFloat(salesAmountMom.toFixed(2)),
      orderCount,
      orderCountYoy: parseFloat(orderCountYoy.toFixed(2)),
      orderCountMom: parseFloat(orderCountMom.toFixed(2)),
      avgPrice: parseFloat(avgPrice.toFixed(2)),
      avgPriceYoy: parseFloat(avgPriceYoy.toFixed(2)),
      avgPriceMom: parseFloat(avgPriceMom.toFixed(2)),
      rareStock,
      rareStockRatio: parseFloat(rareStockRatio.toFixed(2))
    })
  } catch (err) {
    console.error('KPI error:', err)
    res.status(500).json({ error: 'KPI query failed' })
  }
})

router.get('/chain', (_req: Request, res: Response) => {
  try {
    const db = getDb()
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)

    const procurement = db.prepare(`
      SELECT COALESCE(SUM(pi.quantity), 0) as quantity, COALESCE(SUM(pi.quantity * pi.unit_price), 0) as amount
      FROM purchase_item pi JOIN purchase_order po ON pi.order_id = po.id WHERE po.order_date >= ?
    `).get(thirtyDaysAgo) as { quantity: number; amount: number }

    const unboxing = db.prepare(`
      SELECT COALESCE(SUM(quantity), 0) as quantity, COALESCE(SUM(quantity) * 59, 0) as amount
      FROM unboxing_record WHERE DATE(unbox_time) >= ?
    `).get(thirtyDaysAgo) as { quantity: number; amount: number }

    const retail = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as amount, COALESCE(COUNT(*), 0) as quantity
      FROM retail_order WHERE DATE(order_time) >= ?
    `).get(thirtyDaysAgo) as { quantity: number; amount: number }

    const redemption = db.prepare(`
      SELECT COALESCE(COUNT(*), 0) as quantity, COALESCE(SUM(points_cost), 0) as amount
      FROM redemption_record WHERE DATE(redeem_time) >= ?
    `).get(thirtyDaysAgo) as { quantity: number; amount: number }

    const loss = db.prepare(`
      SELECT COALESCE(SUM(quantity), 0) as quantity, COALESCE(SUM(quantity) * 59, 0) as amount
      FROM loss_record WHERE DATE(loss_time) >= ?
    `).get(thirtyDaysAgo) as { quantity: number; amount: number }

    res.json({
      procurement: { quantity: procurement.quantity, amount: parseFloat(procurement.amount.toFixed(2)) },
      unboxing: { quantity: unboxing.quantity, amount: parseFloat(unboxing.amount.toFixed(2)) },
      retail: { quantity: retail.quantity, amount: parseFloat(retail.amount.toFixed(2)) },
      redemption: { quantity: redemption.quantity, amount: parseFloat(redemption.amount.toFixed(2)) },
      loss: { quantity: loss.quantity, amount: parseFloat(loss.amount.toFixed(2)) }
    })
  } catch (err) {
    console.error('Chain error:', err)
    res.status(500).json({ error: 'Chain query failed' })
  }
})

router.get('/rare', (_req: Request, res: Response) => {
  try {
    const db = getDb()
    const categories = db.prepare('SELECT id, name, series FROM blind_box_category').all() as { id: number; name: string; series: string }[]
    const result = []

    for (const cat of categories) {
      for (const tierType of ['hidden', 'rare']) {
        const totalPurchased = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM purchase_item WHERE category_id = ?').get(cat.id) as { qty: number }
        const shipped = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM retail_order_item WHERE category_id = ? AND tier_type = ?').get(cat.id, tierType) as { qty: number }
        const totalShippedAll = db.prepare('SELECT COALESCE(SUM(quantity), 0) as qty FROM retail_order_item WHERE category_id = ?').get(cat.id) as { qty: number }
        const prob = db.prepare('SELECT probability FROM probability_config WHERE category_id = ? AND tier_type = ? ORDER BY effective_date DESC LIMIT 1').get(cat.id, tierType) as { probability: number } | undefined

        const theoreticalStock = prob ? Math.round(totalPurchased.qty * prob.probability) - shipped.qty : 0
        const currentStock = Math.max(0, theoreticalStock + Math.round((Math.random() - 0.5) * 10))
        const deviationRate = theoreticalStock > 0 ? ((currentStock - theoreticalStock) / theoreticalStock * 100) : 0
        const shipmentRatio = totalShippedAll.qty > 0 ? (shipped.qty / totalShippedAll.qty * 100) : 0

        result.push({
          itemName: `${cat.name} - ${tierType === 'hidden' ? '隐藏款' : '稀有款'}`,
          category: cat.name,
          currentStock,
          theoreticalStock: Math.max(0, theoreticalStock),
          deviationRate: parseFloat(deviationRate.toFixed(2)),
          shipmentRatio: parseFloat(shipmentRatio.toFixed(2)),
          isWarning: currentStock < 5 || Math.abs(deviationRate) > 20
        })
      }
    }

    res.json(result)
  } catch (err) {
    console.error('Rare error:', err)
    res.status(500).json({ error: 'Rare query failed' })
  }
})

router.get('/trend', (req: Request, res: Response) => {
  try {
    const db = getDb()
    const days = parseInt(req.query.days as string) || 30
    const startDate = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)

    const sales = db.prepare(`
      SELECT DATE(order_time) as date, SUM(total_amount) as amount, COUNT(*) as count
      FROM retail_order WHERE DATE(order_time) >= ? GROUP BY DATE(order_time) ORDER BY date
    `).all(startDate) as { date: string; amount: number; count: number }[]

    const traffic = db.prepare(`
      SELECT record_date as date, SUM(enter_count) as traffic
      FROM traffic_record WHERE record_date >= ? GROUP BY record_date ORDER BY date
    `).all(startDate) as { date: string; traffic: number }[]

    const dates = sales.map(s => s.date)
    const salesAmounts = sales.map(s => parseFloat((s.amount || 0).toFixed(2)))
    const orderCounts = sales.map(s => s.count)
    const trafficCounts = traffic.map(t => t.traffic)
    const avgPrices = sales.map(s => s.count > 0 ? parseFloat((s.amount / s.count).toFixed(2)) : 0)

    res.json({ dates, salesAmounts, orderCounts, trafficCounts, avgPrices })
  } catch (err) {
    console.error('Trend error:', err)
    res.status(500).json({ error: 'Trend query failed' })
  }
})

export default router
