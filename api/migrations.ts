import { getDb } from './database.js'

function addColumnIfMissing(tableName: string, columnName: string, columnDef: string): void {
  const db = getDb()
  const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(tableName)
  if (!tableExists) return
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as { name: string }[]
  if (!columns.find(c => c.name === columnName)) {
    db.prepare(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`).run()
  }
}

export function initDatabase(): void {
  const db = getDb()

  db.exec(`
    CREATE TABLE IF NOT EXISTS blind_box_category (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      series TEXT NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS probability_config (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
      tier_name TEXT NOT NULL,
      tier_type TEXT NOT NULL CHECK(tier_type IN ('hidden','rare','normal')),
      probability REAL NOT NULL,
      effective_date DATE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS purchase_order (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no TEXT NOT NULL UNIQUE,
      supplier TEXT NOT NULL,
      order_date DATE NOT NULL,
      total_amount REAL DEFAULT 0,
      status TEXT DEFAULT 'pending'
    );

    CREATE TABLE IF NOT EXISTS purchase_item (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES purchase_order(id),
      category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
      quantity INTEGER NOT NULL DEFAULT 0,
      unit_price REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS unboxing_record (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
      tier_type TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unbox_time DATETIME NOT NULL,
      operator TEXT
    );

    CREATE TABLE IF NOT EXISTS member (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      level TEXT DEFAULT 'normal',
      register_date DATE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      investment REAL DEFAULT 0,
      status TEXT DEFAULT 'upcoming'
    );

    CREATE TABLE IF NOT EXISTS retail_order (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no TEXT NOT NULL UNIQUE,
      member_id INTEGER REFERENCES member(id),
      activity_id INTEGER REFERENCES activity(id),
      order_time DATETIME NOT NULL,
      total_amount REAL DEFAULT 0,
      channel TEXT DEFAULT 'store',
      shelf TEXT DEFAULT 'A1'
    );

    CREATE TABLE IF NOT EXISTS retail_order_item (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES retail_order(id),
      category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
      tier_type TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      price REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS redemption_record (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      member_id INTEGER NOT NULL REFERENCES member(id),
      category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
      points_cost INTEGER DEFAULT 0,
      redeem_time DATETIME NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loss_record (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
      tier_type TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      reason TEXT,
      loss_time DATETIME NOT NULL
    );

    CREATE TABLE IF NOT EXISTS traffic_record (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_date DATE NOT NULL,
      hour INTEGER NOT NULL,
      shelf TEXT NOT NULL,
      enter_count INTEGER DEFAULT 0,
      browse_count INTEGER DEFAULT 0,
      try_count INTEGER DEFAULT 0,
      buy_count INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventory_check (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      check_date DATE NOT NULL,
      checker TEXT NOT NULL,
      status TEXT DEFAULT 'pending'
    );

    CREATE TABLE IF NOT EXISTS check_difference (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      check_id INTEGER NOT NULL REFERENCES inventory_check(id),
      category_id INTEGER NOT NULL REFERENCES blind_box_category(id),
      tier_type TEXT NOT NULL,
      system_qty INTEGER DEFAULT 0,
      actual_qty INTEGER DEFAULT 0,
      difference INTEGER DEFAULT 0,
      reason TEXT,
      red_flush INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS data_correction (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      check_id INTEGER REFERENCES inventory_check(id),
      target_table TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      old_value TEXT,
      new_value TEXT,
      reason TEXT,
      status TEXT DEFAULT 'pending',
      recalc_status TEXT DEFAULT 'pending',
      approved_at DATETIME,
      rejected_at DATETIME,
      recalculated_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS report_template (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      config TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)

  addColumnIfMissing('data_correction', 'reason', 'TEXT')
  addColumnIfMissing('data_correction', 'approved_at', 'DATETIME')
  addColumnIfMissing('data_correction', 'rejected_at', 'DATETIME')
  addColumnIfMissing('data_correction', 'recalculated_at', 'DATETIME')

  addColumnIfMissing('report_template', 'updated_at', 'DATETIME DEFAULT CURRENT_TIMESTAMP')
}
