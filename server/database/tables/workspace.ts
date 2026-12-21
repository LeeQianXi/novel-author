/** 定义工作台全局设置与模型池相关表。 */
import { sql } from 'drizzle-orm'
import { check, index, integer, pgTable, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { DEFAULT_NOVEL_GENRE } from '../../../shared/constants.ts'
import { AGENT_IDENTITIES } from '../../../shared/types/enums.ts'
import { enumSqlValues } from './checks.ts'

/** 工作台全局设置：单行记录，持久化新建作品默认值等全局配置。 */
export const workspaceSetting = pgTable('workspace_setting', {
  id: varchar('id', { length: 32 }).primaryKey().default('default'),
  defaultGenre: varchar('default_genre', { length: 50 }).notNull().default(DEFAULT_NOVEL_GENRE),
  defaultTargetWords: integer('default_target_words').notNull().default(200000),
  taskRefreshSeconds: integer('task_refresh_seconds').notNull().default(5),
  embeddingProviderModel: varchar('embedding_provider_model', { length: 300 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  check('workspace_setting_singleton', sql`${table.id} = 'default'`),
  check('workspace_setting_default_target_words_positive', sql`${table.defaultTargetWords} > 0`),
  check('workspace_setting_task_refresh_seconds_valid', sql`${table.taskRefreshSeconds} >= 1 and ${table.taskRefreshSeconds} <= 60`),
  check('workspace_setting_embedding_provider_model_not_blank', sql`${table.embeddingProviderModel} is null or btrim(${table.embeddingProviderModel}) <> ''`)
])

/** 工作台全局设置行。 */
export type WorkspaceSettingRow = typeof workspaceSetting.$inferSelect
/** 新建工作台全局设置行。 */
export type WorkspaceSettingInsertRow = typeof workspaceSetting.$inferInsert

/** 全局模型池：按 planner/worker/checker 三个池分别配置模型与副本数，池内任意模型副本领取对应队列的待派发对象。 */
export const modelPool = pgTable('model_pool', {
  id: varchar('id', { length: 64 }).primaryKey(),
  role: varchar('role', { length: 20 }).notNull(),
  providerModel: varchar('provider_model', { length: 300 }).notNull(),
  scale: integer('scale').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('model_pool_role_provider_model_unique').on(table.role, table.providerModel),
  index('model_pool_role_idx').on(table.role),
  check('model_pool_role_valid', sql`${table.role} in (${enumSqlValues(AGENT_IDENTITIES)})`),
  check('model_pool_provider_model_not_blank', sql`btrim(${table.providerModel}) <> ''`),
  check('model_pool_scale_valid', sql`${table.scale} >= 1 and ${table.scale} <= 16`)
])

/** 全局模型池条目行。 */
export type ModelPoolRow = typeof modelPool.$inferSelect
/** 新建全局模型池条目行。 */
export type ModelPoolInsertRow = typeof modelPool.$inferInsert
