/** 管理全局模型池条目。 */
import { randomUUID } from 'node:crypto'
import { asc, eq, sql } from 'drizzle-orm'
import { db } from '../../database/client.ts'
import { modelPool, provider, providerModel } from '../../database/schema.ts'
import { publishRealtimeEvent } from '../realtime.ts'

/** 模型池查询返回的数据库记录。 */
interface ModelPoolRecord {
  /** ID。 */
  id: string
  /** 角色（池）。 */
  role: string
  /** 模型全局 ID。 */
  providerModel: string
  /** 模型名称。 */
  modelName: string
  /** 供应方名称。 */
  providerName: string
  /** 副本数。 */
  scale: number
}

const MODEL_POOL_SELECT = {
  id: modelPool.id,
  role: modelPool.role,
  providerModel: modelPool.providerModel,
  modelName: providerModel.name,
  providerName: provider.name,
  scale: modelPool.scale
}

const MODEL_POOL_ORDER = [
  sql`case ${modelPool.role} when 'planner' then 0 when 'worker' then 1 when 'checker' then 2 else 10 end`,
  sql`case ${provider.id} when 'openai' then 0 when 'anthropic' then 1 when 'ollama' then 2
    when 'openrouter' then 3 when 'bge-api' then 4 else 10 end`,
  asc(providerModel.name),
  asc(modelPool.id)
]

/** 读取数据库错误的 PostgreSQL 错误码。
 * @param error - 错误信息
 */
function postgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error
  while (typeof current === 'object' && current !== null) {
    const record = current as { code?: unknown, cause?: unknown }
    if (typeof record.code === 'string') return record.code
    current = record.cause
  }
  return undefined
}

/** 转换为模型池条目。
 * @param row - 数据库记录
 */
function toModelPoolEntry(row: ModelPoolRecord): ModelPoolEntryDto {
  return {
    id: row.id,
    role: row.role as AgentIdentity,
    providerModel: row.providerModel,
    modelName: row.modelName,
    providerName: row.providerName,
    scale: row.scale
  }
}

/** 列出模型池条目。
 * @param role - 可选角色过滤
 */
export async function listModelPool(role?: AgentIdentity): Promise<ModelPoolEntryDto[]> {
  const rows = await db.select(MODEL_POOL_SELECT)
    .from(modelPool)
    .innerJoin(
      providerModel,
      sql`${providerModel.providerId} || ':' || ${providerModel.modelId} = ${modelPool.providerModel}`
    )
    .innerJoin(provider, eq(provider.id, providerModel.providerId))
    .where(role ? eq(modelPool.role, role) : undefined)
    .orderBy(...MODEL_POOL_ORDER)
  return rows.map(toModelPoolEntry)
}

/** 获取模型池条目。
 * @param id - ID
 */
async function getModelPoolEntry(id: string): Promise<ModelPoolEntryDto | null> {
  const rows = await db.select(MODEL_POOL_SELECT)
    .from(modelPool)
    .innerJoin(
      providerModel,
      sql`${providerModel.providerId} || ':' || ${providerModel.modelId} = ${modelPool.providerModel}`
    )
    .innerJoin(provider, eq(provider.id, providerModel.providerId))
    .where(eq(modelPool.id, id))
    .limit(1)
  return rows[0] ? toModelPoolEntry(rows[0]) : null
}

/** 创建模型池条目。
 * @param input - 输入
 */
export async function createModelPoolEntry(input: CreateModelPoolEntryDto): Promise<ModelPoolEntryDto> {
  const model = await getModel(input.providerModel)
  if (!model) {
    throw createError({ statusCode: 400, message: '模型不存在' })
  }
  if (model.caps.includes('Embedding')) {
    throw createError({ statusCode: 400, message: '模型池只能选择对话模型' })
  }
  const id = `pool-${randomUUID()}`
  try {
    await db.insert(modelPool).values({
      id,
      role: input.role,
      providerModel: input.providerModel,
      scale: input.scale
    })
  } catch (error) {
    if (postgresErrorCode(error) === '23505') {
      throw createError({ statusCode: 409, message: '该角色已配置此模型' })
    }
    throw error
  }
  const created = await getModelPoolEntry(id)
  if (!created) {
    throw new Error('模型池条目创建失败')
  }
  await publishRealtimeEvent({ type: 'model-pool.changed', entryId: id, action: 'created' })
  return created
}

/** 更新模型池条目的副本数。
 * @param id - ID
 * @param input - 输入
 */
export async function updateModelPoolEntry(
  id: string,
  input: UpdateModelPoolEntryDto
): Promise<boolean> {
  const result = await db.update(modelPool)
    .set({ scale: input.scale, updatedAt: sql`now()` })
    .where(eq(modelPool.id, id))
    .returning({ id: modelPool.id })
  if (result.length === 0) return false
  await publishRealtimeEvent({ type: 'model-pool.changed', entryId: id, action: 'updated' })
  return true
}

/** 删除模型池条目。
 * @param id - ID
 */
export async function deleteModelPoolEntry(id: string): Promise<boolean> {
  const result = await db.delete(modelPool)
    .where(eq(modelPool.id, id))
    .returning({ id: modelPool.id })
  if (result.length === 0) return false
  await publishRealtimeEvent({ type: 'model-pool.changed', entryId: id, action: 'deleted' })
  return true
}
