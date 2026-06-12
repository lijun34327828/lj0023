import { getDb } from './database.js'
import type Database from 'better-sqlite3'

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function randomFloat(min: number, max: number, decimals = 2): number {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals))
}

function randomDate(start: Date, end: Date): string {
  const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()))
  return d.toISOString().slice(0, 10)
}

function randomDateTime(start: Date, end: Date): string {
  const d = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()))
  return d.toISOString().slice(0, 19).replace('T', ' ')
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export function seedData(): void {
  const db = getDb()

  const count = (db.prepare('SELECT COUNT(*) as c FROM blind_box_category').get() as { c: number }).c
  if (count > 0) return

  const now = new Date()
  const threeMonthsAgo = new Date(now.getTime() - 90 * 24 * 3600 * 1000)
  const sixMonthsAgo = new Date(now.getTime() - 180 * 24 * 3600 * 1000)

  const categories = [
    { name: '泡泡玛特 MOLLY', series: 'MOLLY 星际漫游', description: 'MOLLY星际主题系列盲盒' },
    { name: '泡泡玛特 DIMOO', series: 'DIMOO 水族馆', description: 'DIMOO海洋主题系列盲盒' },
    { name: 'POP MART SKULLPANDA', series: 'SKULLPANDA 熊喵热潮', description: 'SKULLPANDA熊猫主题' },
    { name: '寻找独角兽', series: 'FARMER BOB', description: 'FARMER BOB田园系列' },
    { name: '52TOYS', series: '超活泼系列', description: '52TOYS超活泼盲盒' },
    { name: '若态', series: 'Nanci 梦幻之夜', description: 'Nanci梦幻主题盲盒' },
  ]

  const insertCat = db.prepare('INSERT INTO blind_box_category (name, series, description) VALUES (?, ?, ?)')
  const catIds: number[] = []
  for (const c of categories) {
    const r = insertCat.run(c.name, c.series, c.description)
    catIds.push(Number(r.lastInsertRowid))
  }

  const insertProb = db.prepare('INSERT INTO probability_config (category_id, tier_name, tier_type, probability, effective_date) VALUES (?, ?, ?, ?, ?)')
  for (const catId of catIds) {
    insertProb.run(catId, '隐藏款', 'hidden', 0.0167, sixMonthsAgo.toISOString().slice(0, 10))
    insertProb.run(catId, '稀有款', 'rare', 0.0833, sixMonthsAgo.toISOString().slice(0, 10))
    insertProb.run(catId, '普通款', 'normal', 0.9, sixMonthsAgo.toISOString().slice(0, 10))
  }

  const suppliers = ['泡泡玛特供应链', '若态供应链', '52TOYS供应链', '寻找独角兽供应链']
  const insertPO = db.prepare('INSERT INTO purchase_order (order_no, supplier, order_date, total_amount, status) VALUES (?, ?, ?, ?, ?)')
  const insertPI = db.prepare('INSERT INTO purchase_item (order_id, category_id, quantity, unit_price) VALUES (?, ?, ?, ?)')

  for (let i = 0; i < 30; i++) {
    const orderDate = randomDate(sixMonthsAgo, now)
    const supplier = pick(suppliers)
    const totalAmount = randomFloat(5000, 50000)
    const r = insertPO.run(`PO-2025-${String(i + 1).padStart(4, '0')}`, supplier, orderDate, totalAmount, 'completed')
    const orderId = Number(r.lastInsertRowid)
    const itemCount = randomInt(1, 4)
    for (let j = 0; j < itemCount; j++) {
      const catId = pick(catIds)
      const qty = randomInt(20, 200)
      const price = randomFloat(39, 89)
      insertPI.run(orderId, catId, qty, price)
    }
  }

  const names = ['张三', '李四', '王五', '赵六', '孙七', '周八', '吴九', '郑十', '冯一一', '陈二二', '楚三三', '卫四四', '蒋五五', '沈六六', '韩七七', '杨八八', '朱九九', '秦十十', '许一鸣', '何二鸣', '吕三鸣', '施四鸣']
  const levels = ['normal', 'silver', 'gold', 'diamond']
  const insertMember = db.prepare('INSERT INTO member (name, phone, level, register_date) VALUES (?, ?, ?, ?)')
  const memberIds: number[] = []
  for (let i = 0; i < 50; i++) {
    const name = pick(names) + String(randomInt(1, 99))
    const level = pick(levels)
    const regDate = randomDate(new Date(now.getTime() - 365 * 24 * 3600 * 1000), now)
    const r = insertMember.run(name, `138${String(randomInt(10000000, 99999999))}`, level, regDate)
    memberIds.push(Number(r.lastInsertRowid))
  }

  const activities = [
    { name: '周年庆大促', type: 'anniversary', start: '2025-03-01', end: '2025-03-15', investment: 50000, status: 'ended' },
    { name: '五一特惠', type: 'holiday', start: '2025-05-01', end: '2025-05-07', investment: 30000, status: 'ended' },
    { name: '六一儿童节', type: 'holiday', start: '2025-06-01', end: '2025-06-03', investment: 20000, status: 'active' },
    { name: '会员日', type: 'member', start: '2025-06-10', end: '2025-06-12', investment: 15000, status: 'active' },
    { name: '暑期预售', type: 'seasonal', start: '2025-07-01', end: '2025-07-31', investment: 80000, status: 'upcoming' },
    { name: '双十一狂欢', type: 'promotion', start: '2025-11-01', end: '2025-11-11', investment: 100000, status: 'upcoming' },
  ]
  const insertActivity = db.prepare('INSERT INTO activity (name, type, start_date, end_date, investment, status) VALUES (?, ?, ?, ?, ?, ?)')
  const activityIds: number[] = []
  for (const a of activities) {
    const r = insertActivity.run(a.name, a.type, a.start, a.end, a.investment, a.status)
    activityIds.push(Number(r.lastInsertRowid))
  }

  const shelves = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
  const channels = ['store', 'online', 'miniapp']

  const insertOrder = db.prepare('INSERT INTO retail_order (order_no, member_id, activity_id, order_time, total_amount, channel, shelf) VALUES (?, ?, ?, ?, ?, ?, ?)')
  const insertOrderItem = db.prepare('INSERT INTO retail_order_item (order_id, category_id, tier_type, quantity, price) VALUES (?, ?, ?, ?, ?)')

  const tierTypes = ['normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'normal', 'rare', 'hidden']

  for (let i = 0; i < 500; i++) {
    const orderTime = randomDateTime(threeMonthsAgo, now)
    const memberId = pick(memberIds)
    const actId = Math.random() > 0.4 ? pick(activityIds) : null
    const channel = pick(channels)
    const shelf = pick(shelves)
    const totalAmount = randomFloat(39, 500)
    const r = insertOrder.run(`ORD-2025-${String(i + 1).padStart(6, '0')}`, memberId, actId, orderTime, totalAmount, channel, shelf)
    const orderId = Number(r.lastInsertRowid)

    const itemCount = randomInt(1, 3)
    for (let j = 0; j < itemCount; j++) {
      const catId = pick(catIds)
      const tierType = pick(tierTypes)
      const qty = 1
      const price = tierType === 'hidden' ? randomFloat(200, 500) : tierType === 'rare' ? randomFloat(89, 200) : randomFloat(39, 89)
      insertOrderItem.run(orderId, catId, tierType, qty, price)
    }
  }

  const insertUnboxing = db.prepare('INSERT INTO unboxing_record (category_id, tier_type, quantity, unbox_time, operator) VALUES (?, ?, ?, ?, ?)')
  const operators = ['员工A', '员工B', '员工C', '员工D']
  for (let i = 0; i < 300; i++) {
    const catId = pick(catIds)
    const tierType = pick(tierTypes)
    const unboxTime = randomDateTime(threeMonthsAgo, now)
    insertUnboxing.run(catId, tierType, 1, unboxTime, pick(operators))
  }

  const insertRedemption = db.prepare('INSERT INTO redemption_record (member_id, category_id, points_cost, redeem_time) VALUES (?, ?, ?, ?)')
  for (let i = 0; i < 100; i++) {
    const memberId = pick(memberIds)
    const catId = pick(catIds)
    const points = randomInt(200, 2000)
    const redeemTime = randomDateTime(threeMonthsAgo, now)
    insertRedemption.run(memberId, catId, points, redeemTime)
  }

  const insertLoss = db.prepare('INSERT INTO loss_record (category_id, tier_type, quantity, reason, loss_time) VALUES (?, ?, ?, ?, ?)')
  const lossReasons = ['运输损坏', '陈列损耗', '过期下架', '质量问题']
  for (let i = 0; i < 30; i++) {
    const catId = pick(catIds)
    const tierType = pick(['normal', 'normal', 'normal', 'rare'])
    const lossTime = randomDateTime(threeMonthsAgo, now)
    insertLoss.run(catId, tierType, randomInt(1, 5), pick(lossReasons), lossTime)
  }

  const insertTraffic = db.prepare('INSERT INTO traffic_record (record_date, hour, shelf, enter_count, browse_count, try_count, buy_count) VALUES (?, ?, ?, ?, ?, ?, ?)')
  for (let d = 0; d < 90; d++) {
    const date = new Date(threeMonthsAgo.getTime() + d * 24 * 3600 * 1000)
    const dateStr = date.toISOString().slice(0, 10)
    for (const shelf of shelves) {
      for (let h = 9; h <= 21; h++) {
        const isWeekend = date.getDay() === 0 || date.getDay() === 6
        const isPeak = h >= 14 && h <= 20
        const base = isPeak ? (isWeekend ? 80 : 50) : (isWeekend ? 40 : 20)
        const enter = randomInt(base - 10, base + 20)
        const browse = Math.floor(enter * randomFloat(0.5, 0.8))
        const tryCount = Math.floor(browse * randomFloat(0.3, 0.6))
        const buy = Math.floor(tryCount * randomFloat(0.2, 0.5))
        insertTraffic.run(dateStr, h, shelf, enter, browse, tryCount, buy)
      }
    }
  }

  const insertCheck = db.prepare('INSERT INTO inventory_check (check_date, checker, status) VALUES (?, ?, ?)')
  const insertDiff = db.prepare('INSERT INTO check_difference (check_id, category_id, tier_type, system_qty, actual_qty, difference, reason, red_flush) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  for (let i = 0; i < 5; i++) {
    const checkDate = randomDate(threeMonthsAgo, now)
    const r = insertCheck.run(checkDate, pick(operators), 'completed')
    const checkId = Number(r.lastInsertRowid)
    for (const catId of catIds.slice(0, 3)) {
      for (const tierType of ['normal', 'rare', 'hidden']) {
        const sysQty = randomInt(20, 100)
        const diff = randomInt(-5, 5)
        const actualQty = sysQty + diff
        if (diff !== 0) {
          insertDiff.run(checkId, catId, tierType, sysQty, actualQty, diff, pick(lossReasons), diff < -2 ? 1 : 0)
        }
      }
    }
  }

  const insertCorrection = db.prepare('INSERT INTO data_correction (check_id, target_table, target_id, old_value, new_value, status, recalc_status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  for (let i = 0; i < 8; i++) {
    const checkId = randomInt(1, 5)
    const table = pick(['unboxing_record', 'retail_order', 'loss_record'])
    const status = pick(['pending', 'approved', 'approved', 'rejected'])
    insertCorrection.run(
      checkId, table, randomInt(1, 50),
      String(randomInt(1, 100)), String(randomInt(1, 100)),
      status, status === 'approved' ? 'completed' : 'pending',
      randomDateTime(threeMonthsAgo, now)
    )
  }

  console.log('Seed data generated successfully')
}
