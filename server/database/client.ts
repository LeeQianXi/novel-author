/** 创建共享的 PostgreSQL 连接池和数据库客户端。 */
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL 环境变量未设置')
}

/** 连接池。 */
export const pool = new Pool({ connectionString })
/** db。 */
export const db = drizzle(pool, { schema })
/** Database的类型定义。 */
export type Database = typeof db
