/** 定义模型供应方、凭据与模型目录相关表。 */
import { sql } from 'drizzle-orm'
import { check, index, integer, jsonb, pgTable, primaryKey, text, timestamp, varchar } from 'drizzle-orm/pg-core'
import { PROVIDER_PROTOCOLS, PROVIDER_STATUSES } from '../../../shared/types/enums.ts'
import { enumSqlValues } from './checks.ts'

/** 供应方。 */
export const provider = pgTable('provider', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  protocol: varchar('protocol', { length: 30 }).notNull(),
  baseUrl: text('base_url').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('unconfigured'),
  keyHint: varchar('key_hint', { length: 80 }).notNull().default('—'),
  lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  check('provider_name_not_blank', sql`btrim(${table.name}) <> ''`),
  check('provider_base_url_not_blank', sql`btrim(${table.baseUrl}) <> ''`),
  check('provider_protocol_valid', sql`${table.protocol} in (${enumSqlValues(PROVIDER_PROTOCOLS)})`),
  check('provider_status_valid', sql`${table.status} in (${enumSqlValues(PROVIDER_STATUSES)})`)
])

/** 供应方行。 */
export type ProviderRow = typeof provider.$inferSelect
/** 新建供应方行。 */
export type ProviderInsertRow = typeof provider.$inferInsert

/** API Key 由应用层使用 AES-256-GCM 加密；主密钥来自环境变量 PROVIDER_ENCRYPTION_KEY。 */
export const providerCredential = pgTable('provider_credential', {
  providerId: varchar('provider_id', { length: 64 }).primaryKey().references(() => provider.id, { onDelete: 'cascade' }),
  apiKeyCiphertext: text('api_key_ciphertext').notNull(),
  apiKeyIv: varchar('api_key_iv', { length: 64 }).notNull(),
  apiKeyAuthTag: varchar('api_key_auth_tag', { length: 64 }).notNull(),
  keyVersion: integer('key_version').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  check('provider_credential_key_version_positive', sql`${table.keyVersion} >= 1`)
])

/** 供应方凭据行。 */
export type ProviderCredentialRow = typeof providerCredential.$inferSelect
/** 新建供应方凭据行。 */
export type ProviderCredentialInsertRow = typeof providerCredential.$inferInsert

/** 供应方同步的模型目录。 */
export const providerModel = pgTable('provider_model', {
  providerId: varchar('provider_id', { length: 64 }).notNull().references(() => provider.id, { onDelete: 'cascade' }),
  modelId: varchar('model_id', { length: 200 }).notNull(),
  name: varchar('name', { length: 200 }).notNull(),
  contextWindow: varchar('context_window', { length: 24 }).notNull().default('—'),
  maxOutput: varchar('max_output', { length: 24 }).notNull().default('—'),
  caps: jsonb('caps').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  price: varchar('price', { length: 200 }).notNull().default('—'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, table => [
  primaryKey({ columns: [table.providerId, table.modelId] }),
  index('provider_model_provider_id_idx').on(table.providerId),
  check('provider_model_name_not_blank', sql`btrim(${table.name}) <> ''`)
])

/** 供应方模型行。 */
export type ProviderModelRow = typeof providerModel.$inferSelect
/** 新建供应方模型行。 */
export type ProviderModelInsertRow = typeof providerModel.$inferInsert
