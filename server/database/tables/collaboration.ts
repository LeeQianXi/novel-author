/** 定义目标、任务、审批与三身份调用日志相关表。 */
import { sql } from 'drizzle-orm'
import { boolean, check, foreignKey, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import {
  APPROVAL_KINDS,
  APPROVAL_RISKS,
  APPROVAL_STATUSES,
  TASK_STATUSES
} from '../../../shared/types/enums.ts'
import type { NodeField } from '../../../shared/types/domain.ts'
import { enumSqlValues } from './checks.ts'
import { providerModel } from './providers.ts'
import { chapter, novel } from './works.ts'

/** 目标由用户写入；作为待派发对象，由 planner 池中任意可用模型领取。 */
export const goal = pgTable('goal', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull(),
  chapterId: integer('chapter_id'),
  status: varchar('status', { length: 20 }).notNull().default('queued'),
  summary: text('summary').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('goal_novel_id_id_unique').on(table.novelId, table.id),
  index('goal_novel_id_idx').on(table.novelId),
  index('goal_chapter_id_idx').on(table.chapterId),
  index('goal_status_idx').on(table.status),
  foreignKey({
    name: 'goal_novel_chapter_fk',
    columns: [table.novelId, table.chapterId],
    foreignColumns: [chapter.novelId, chapter.id]
  }).onDelete('no action'),
  check('goal_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('goal_description_not_blank', sql`btrim(${table.description}) <> ''`),
  check('goal_status_valid', sql`${table.status} in (${enumSqlValues(TASK_STATUSES)})`)
])

/** 目标行。 */
export type GoalRow = typeof goal.$inferSelect
/** 新建目标行。 */
export type GoalInsertRow = typeof goal.$inferInsert

/** 任务由 worker 池中任意可用模型领取处理，保存交接摘要。 */
export const task = pgTable('task', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  goalId: integer('goal_id'),
  chapterId: integer('chapter_id'),
  title: varchar('title', { length: 200 }).notNull(),
  status: varchar('status', { length: 20 }).notNull().default('queued'),
  progress: integer('progress'),
  brief: text('brief').notNull().default(''),
  summary: text('summary').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  uniqueIndex('task_novel_id_id_unique').on(table.novelId, table.id),
  index('task_novel_id_idx').on(table.novelId),
  index('task_novel_goal_idx').on(table.novelId, table.goalId),
  index('task_novel_chapter_idx').on(table.novelId, table.chapterId),
  index('task_status_idx').on(table.status, table.createdAt),
  foreignKey({
    name: 'task_novel_goal_fk',
    columns: [table.novelId, table.goalId],
    foreignColumns: [goal.novelId, goal.id]
  }).onDelete('restrict'),
  foreignKey({
    name: 'task_novel_chapter_fk',
    columns: [table.novelId, table.chapterId],
    foreignColumns: [chapter.novelId, chapter.id]
  }).onDelete('no action'),
  check('task_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('task_status_valid', sql`${table.status} in (${enumSqlValues(TASK_STATUSES)})`),
  check('task_progress_valid', sql`${table.progress} is null or (${table.progress} >= 0 and ${table.progress} <= 100)`)
])

/** 任务行。 */
export type TaskRow = typeof task.$inferSelect
/** 新建任务行。 */
export type TaskInsertRow = typeof task.$inferInsert

/** 审批由 checker 池中任意可用模型领取检查，通过后进入用户审批队列。 */
export const approval = pgTable('approval', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  taskId: varchar('task_id', { length: 64 }).notNull(),
  kind: varchar('kind', { length: 30 }).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull().default(''),
  source: varchar('source', { length: 200 }).notNull().default(''),
  risk: varchar('risk', { length: 20 }).notNull().default('low'),
  evidence: text('evidence').notNull().default(''),
  diff: jsonb('diff').$type<NodeField[]>().notNull().default(sql`'[]'::jsonb`),
  status: varchar('status', { length: 20 }).notNull().default('queued'),
  review: text('review').notNull().default(''),
  checkedAt: timestamp('checked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('approval_novel_id_idx').on(table.novelId),
  index('approval_task_id_idx').on(table.taskId),
  index('approval_status_idx').on(table.status),
  foreignKey({
    name: 'approval_novel_task_fk',
    columns: [table.novelId, table.taskId],
    foreignColumns: [task.novelId, task.id]
  }).onDelete('cascade'),
  check('approval_title_not_blank', sql`btrim(${table.title}) <> ''`),
  check('approval_kind_valid', sql`${table.kind} in (${enumSqlValues(APPROVAL_KINDS)})`),
  check('approval_risk_valid', sql`${table.risk} in (${enumSqlValues(APPROVAL_RISKS)})`),
  check('approval_status_valid', sql`${table.status} in (${enumSqlValues(APPROVAL_STATUSES)})`)
])

/** 审批行。 */
export type ApprovalRow = typeof approval.$inferSelect
/** 新建审批行。 */
export type ApprovalInsertRow = typeof approval.$inferInsert

/** 规划者调用日志；以 goal_id 绑定处理对象。 */
export const plannerCallLog = pgTable('planner_call_log', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  goalId: integer('goal_id').notNull(),
  model: varchar('model', { length: 200 }).notNull(),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  latencyMs: integer('latency_ms').notNull().default(0),
  success: boolean('success').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('planner_call_log_novel_id_idx').on(table.novelId),
  index('planner_call_log_goal_id_idx').on(table.goalId),
  index('planner_call_log_created_at_idx').on(table.createdAt),
  index('planner_call_log_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'planner_call_log_novel_goal_fk',
    columns: [table.novelId, table.goalId],
    foreignColumns: [goal.novelId, goal.id]
  }).onDelete('cascade'),
  foreignKey({
    name: 'planner_call_log_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('planner_call_log_model_not_blank', sql`btrim(${table.model}) <> ''`),
  check('planner_call_log_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`),
  check('planner_call_log_input_tokens_nonnegative', sql`${table.inputTokens} >= 0`),
  check('planner_call_log_output_tokens_nonnegative', sql`${table.outputTokens} >= 0`),
  check('planner_call_log_latency_nonnegative', sql`${table.latencyMs} >= 0`)
])

/** 规划者调用日志行。 */
export type PlannerCallLogRow = typeof plannerCallLog.$inferSelect
/** 新建规划者调用日志行。 */
export type PlannerCallLogInsertRow = typeof plannerCallLog.$inferInsert

/** 执行者调用日志；以 task_id 绑定处理对象。 */
export const workerCallLog = pgTable('worker_call_log', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  taskId: varchar('task_id', { length: 64 }).notNull().references(() => task.id, { onDelete: 'cascade' }),
  model: varchar('model', { length: 200 }).notNull(),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  latencyMs: integer('latency_ms').notNull().default(0),
  success: boolean('success').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('worker_call_log_novel_id_idx').on(table.novelId),
  index('worker_call_log_task_id_idx').on(table.taskId),
  index('worker_call_log_created_at_idx').on(table.createdAt),
  index('worker_call_log_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'worker_call_log_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('worker_call_log_model_not_blank', sql`btrim(${table.model}) <> ''`),
  check('worker_call_log_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`),
  check('worker_call_log_input_tokens_nonnegative', sql`${table.inputTokens} >= 0`),
  check('worker_call_log_output_tokens_nonnegative', sql`${table.outputTokens} >= 0`),
  check('worker_call_log_latency_nonnegative', sql`${table.latencyMs} >= 0`)
])

/** 执行者调用日志行。 */
export type WorkerCallLogRow = typeof workerCallLog.$inferSelect
/** 新建执行者调用日志行。 */
export type WorkerCallLogInsertRow = typeof workerCallLog.$inferInsert

/** 检查者调用日志；以 approval_id 绑定处理对象。 */
export const checkerCallLog = pgTable('checker_call_log', {
  id: varchar('id', { length: 64 }).primaryKey(),
  novelId: integer('novel_id').notNull().references(() => novel.id, { onDelete: 'cascade' }),
  approvalId: varchar('approval_id', { length: 64 }).notNull().references(() => approval.id, { onDelete: 'cascade' }),
  model: varchar('model', { length: 200 }).notNull(),
  providerId: varchar('provider_id', { length: 64 }),
  modelId: varchar('model_id', { length: 200 }),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  latencyMs: integer('latency_ms').notNull().default(0),
  success: boolean('success').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  index('checker_call_log_novel_id_idx').on(table.novelId),
  index('checker_call_log_approval_id_idx').on(table.approvalId),
  index('checker_call_log_created_at_idx').on(table.createdAt),
  index('checker_call_log_provider_model_idx').on(table.providerId, table.modelId),
  foreignKey({
    name: 'checker_call_log_provider_model_fk',
    columns: [table.providerId, table.modelId],
    foreignColumns: [providerModel.providerId, providerModel.modelId]
  }).onDelete('set null'),
  check('checker_call_log_model_not_blank', sql`btrim(${table.model}) <> ''`),
  check('checker_call_log_model_ref_complete', sql`(${table.providerId} is null) = (${table.modelId} is null)`),
  check('checker_call_log_input_tokens_nonnegative', sql`${table.inputTokens} >= 0`),
  check('checker_call_log_output_tokens_nonnegative', sql`${table.outputTokens} >= 0`),
  check('checker_call_log_latency_nonnegative', sql`${table.latencyMs} >= 0`)
])

/** 检查者调用日志行。 */
export type CheckerCallLogRow = typeof checkerCallLog.$inferSelect
/** 新建检查者调用日志行。 */
export type CheckerCallLogInsertRow = typeof checkerCallLog.$inferInsert
