import initSqlJs, { type Database } from "sql.js"
import path from "path"
import fs from "fs"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

let db: Database

const DB_PATH = path.join(__dirname, "..", "data", "marketplace.db")

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  balance INTEGER NOT NULL DEFAULT 10000,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  rarity TEXT NOT NULL CHECK(rarity IN ('N','R','SR','SSR')),
  basePrice INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_cards (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  cardId TEXT NOT NULL REFERENCES cards(id),
  listed INTEGER NOT NULL DEFAULT 0,
  acquiredAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK(type IN ('buy','sell')),
  cardId TEXT NOT NULL REFERENCES cards(id),
  price INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  remainingQuantity INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('PENDING','MATCHED','SETTLING','SETTLED','FAILED','CANCELLED')),
  createdAt INTEGER NOT NULL,
  cooldownUntil INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  buyOrderId TEXT NOT NULL REFERENCES orders(id),
  sellOrderId TEXT NOT NULL REFERENCES orders(id),
  cardId TEXT NOT NULL REFERENCES cards(id),
  price INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  createdAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pity_counters (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL REFERENCES users(id),
  packId TEXT NOT NULL,
  srCount INTEGER NOT NULL DEFAULT 0,
  ssrCount INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS task_defs (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK(category IN ('draw','order','trade')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  target INTEGER NOT NULL,
  reward INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS task_progress (
  taskId TEXT NOT NULL REFERENCES task_defs(id),
  userId TEXT NOT NULL REFERENCES users(id),
  current INTEGER NOT NULL DEFAULT 0,
  claimed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (taskId, userId)
);
`

const SEED_CARDS = `
INSERT OR IGNORE INTO cards (id, name, rarity, basePrice) VALUES
  ('card_001', '烈焰龙', 'SSR', 5000),
  ('card_002', '暗影刺客', 'SSR', 4500),
  ('card_003', '圣光骑士', 'SR', 2000),
  ('card_004', '冰霜法师', 'SR', 1800),
  ('card_005', '森林游侠', 'SR', 1500),
  ('card_006', '铁盾战士', 'R', 800),
  ('card_007', '风行猎手', 'R', 700),
  ('card_008', '地灵术士', 'R', 600),
  ('card_009', '见习学徒', 'N', 200),
  ('card_010', '村庄守卫', 'N', 150),
  ('card_011', '流浪商人', 'N', 100),
  ('card_012', '深渊领主', 'SSR', 6000);
`

const SEED_USERS = `
INSERT OR IGNORE INTO users (id, username, balance, createdAt) VALUES
  ('user_001', 'TraderAlice', 50000, 0),
  ('user_002', 'CardHunter', 50000, 0),
  ('user_003', 'PackLover', 50000, 0);
`

const SEED_TASKS = `
INSERT OR IGNORE INTO task_defs (id, category, title, description, target, reward) VALUES
  ('task_draw_1', 'draw', '初来乍到', '完成1次抽卡', 1, 500),
  ('task_draw_2', 'draw', '小试身手', '完成5次抽卡', 5, 1500),
  ('task_draw_3', 'draw', '抽卡达人', '完成20次抽卡', 20, 5000),
  ('task_order_1', 'order', '踏入市场', '成功挂出1笔订单', 1, 500),
  ('task_order_2', 'order', '活跃交易者', '成功挂出5笔订单', 5, 2000),
  ('task_order_3', 'order', '市场老手', '成功挂出15笔订单', 15, 6000),
  ('task_trade_1', 'trade', '首笔成交', '完成1笔成交', 1, 800),
  ('task_trade_2', 'trade', '生意兴隆', '完成5笔成交', 5, 3000),
  ('task_trade_3', 'trade', '交易大亨', '完成15笔成交', 15, 8000);
`

function saveToFile(database: Database) {
  const data = database.export()
  const buffer = Buffer.from(data)
  const dir = path.dirname(DB_PATH)
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  fs.writeFileSync(DB_PATH, buffer)
}

const TABLE_NAMES = [
  'users',
  'cards',
  'user_cards',
  'orders',
  'trades',
  'pity_counters',
  'task_defs',
  'task_progress',
]

const MIGRATIONS: Record<string, string> = {
  users: `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    balance INTEGER NOT NULL DEFAULT 10000,
    createdAt INTEGER NOT NULL
  )`,
  cards: `CREATE TABLE IF NOT EXISTS cards (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    rarity TEXT NOT NULL CHECK(rarity IN ('N','R','SR','SSR')),
    basePrice INTEGER NOT NULL
  )`,
  user_cards: `CREATE TABLE IF NOT EXISTS user_cards (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES users(id),
    cardId TEXT NOT NULL REFERENCES cards(id),
    listed INTEGER NOT NULL DEFAULT 0,
    acquiredAt INTEGER NOT NULL
  )`,
  orders: `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES users(id),
    type TEXT NOT NULL CHECK(type IN ('buy','sell')),
    cardId TEXT NOT NULL REFERENCES cards(id),
    price INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    remainingQuantity INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('PENDING','MATCHED','SETTLING','SETTLED','FAILED','CANCELLED')),
    createdAt INTEGER NOT NULL,
    cooldownUntil INTEGER NOT NULL
  )`,
  trades: `CREATE TABLE IF NOT EXISTS trades (
    id TEXT PRIMARY KEY,
    buyOrderId TEXT NOT NULL REFERENCES orders(id),
    sellOrderId TEXT NOT NULL REFERENCES orders(id),
    cardId TEXT NOT NULL REFERENCES cards(id),
    price INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    createdAt INTEGER NOT NULL
  )`,
  pity_counters: `CREATE TABLE IF NOT EXISTS pity_counters (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL REFERENCES users(id),
    packId TEXT NOT NULL,
    srCount INTEGER NOT NULL DEFAULT 0,
    ssrCount INTEGER NOT NULL DEFAULT 0
  )`,
  task_defs: `CREATE TABLE IF NOT EXISTS task_defs (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL CHECK(category IN ('draw','order','trade')),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    target INTEGER NOT NULL,
    reward INTEGER NOT NULL
  )`,
  task_progress: `CREATE TABLE IF NOT EXISTS task_progress (
    taskId TEXT NOT NULL REFERENCES task_defs(id),
    userId TEXT NOT NULL REFERENCES users(id),
    current INTEGER NOT NULL DEFAULT 0,
    claimed INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (taskId, userId)
  )`,
}

export async function initDB(): Promise<Database> {
  const SQL = await initSqlJs()

  let isNewDb = false
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH)
    db = new SQL.Database(fileBuffer)
  } else {
    db = new SQL.Database()
    isNewDb = true
  }

  const existingTables = query<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table'"
  ).map((r) => r.name)

  let needsSave = isNewDb
  for (const tableName of TABLE_NAMES) {
    if (!existingTables.includes(tableName)) {
      db.run(MIGRATIONS[tableName])
      needsSave = true
    }
  }

  if (isNewDb) {
    db.run(SEED_CARDS)
    db.run(SEED_USERS)
  }

  const taskDefCount = query<{ count: number }>("SELECT COUNT(*) as count FROM task_defs")[0].count
  const isNewTaskTable = taskDefCount === 0
  if (isNewTaskTable) {
    db.run(SEED_TASKS)
    needsSave = true
  }

  if (isNewDb || isNewTaskTable) {
    const seedUserIds = ['user_001', 'user_002', 'user_003']
    for (const uid of seedUserIds) {
      db.run("DELETE FROM task_progress WHERE userId = ?", [uid])
    }
    needsSave = true
  }

  if (needsSave) {
    saveToFile(db)
  }

  return db
}

export function getDB(): Database {
  if (!db) throw new Error("Database not initialized")
  return db
}

export function persist(): void {
  if (db) saveToFile(db)
}

export function query<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[] {
  const database = getDB()
  const stmt = database.prepare(sql)
  if (params) stmt.bind(params)
  const results: T[] = []
  while (stmt.step()) {
    results.push(stmt.getAsObject() as T)
  }
  stmt.free()
  return results
}

export function run(sql: string, params?: unknown[]): void {
  const database = getDB()
  database.run(sql, params)
}

export function transaction<T>(fn: () => T): T {
  const database = getDB()
  database.run("BEGIN TRANSACTION")
  try {
    const result = fn()
    database.run("COMMIT")
    persist()
    return result
  } catch (err) {
    try { database.run("ROLLBACK") } catch {}
    console.error("Transaction failed:", err)
    throw err
  }
}
