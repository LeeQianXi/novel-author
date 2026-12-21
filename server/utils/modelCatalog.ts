/** 管理供应方、模型目录及其凭据引用。 */
import { randomUUID } from 'node:crypto'
import { and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import { db } from '../database/client.ts'
import {
  chapterEmbedding,
  modelPool,
  nodeEmbedding,
  provider,
  providerCredential,
  providerModel,
  workspaceSetting
} from '../database/schema.ts'
import { publishRealtimeEvent } from './realtime.ts'

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** 可在事务内执行的数据库操作器。 */
type DbExecutor = typeof db | DbTransaction

/** 供应方 Row的数据结构。 */
interface ProviderRecord {
  /** ID。 */
  id: string
  /** 名称。 */
  name: string
  /** 协议。 */
  protocol: string
  /** baseURL。 */
  baseUrl: string
  /** 状态。 */
  status: string
  /** 键Hint。 */
  keyHint: string
  /** 最后一个Synced时间。 */
  lastSyncedAt: Date | null
  /** has键。 */
  hasKey: boolean
  /** 模型数量。 */
  modelCount: number
}

/** 供应方 模型 Row的数据结构。 */
interface ProviderModelRecord {
  /** 供应方ID。 */
  providerId: string
  /** 供应方名称。 */
  providerName: string
  /** 模型ID。 */
  modelId: string
  /** 名称。 */
  name: string
  /** 上下文Window。 */
  contextWindow: string
  /** max输出。 */
  maxOutput: string
  /** 模型能力。 */
  caps: string[]
  /** 价格。 */
  price: string
}

const providerSelection = {
  id: provider.id,
  name: provider.name,
  protocol: provider.protocol,
  baseUrl: provider.baseUrl,
  status: provider.status,
  keyHint: provider.keyHint,
  lastSyncedAt: provider.lastSyncedAt,
  hasKey: sql<boolean>`(${providerCredential.providerId} is not null)`.as('hasKey'),
  modelCount: sql<number>`(select count(*) from ${providerModel} where ${providerModel.providerId} = ${provider.id})::int`.as('modelCount')
}

const providerOrderSql = sql`case ${provider.id}
  when 'openai' then 0
  when 'anthropic' then 1
  when 'ollama' then 2
  when 'openrouter' then 3
  when 'bge-api' then 4
  else 10
end`

const modelSelection = {
  providerId: providerModel.providerId,
  providerName: provider.name,
  modelId: providerModel.modelId,
  name: providerModel.name,
  contextWindow: providerModel.contextWindow,
  maxOutput: providerModel.maxOutput,
  caps: providerModel.caps,
  price: providerModel.price
}

/** 处理键 Hint For。
 * @param protocol - 协议
 * @param apiKey - API 键
 */
function keyHintFor(protocol: ProviderProtocol, apiKey: string) {
  const key = apiKey.trim()
  if (!key) {
    return protocol === 'ollama' ? '无需密钥' : '—'
  }
  const prefix = key.startsWith('sk-ant-')
    ? 'sk-ant-'
    : key.startsWith('sk-')
      ? 'sk-'
      : ''
  return `${prefix}••••${key.slice(-4)}`
}

/** 处理configured 状态。
 * @param hasKey - has 键
 * @param protocol - 协议
 * @param baseUrl - 基础 地址
 */
function configuredStatus(
  hasKey: boolean,
  protocol: ProviderProtocol,
  baseUrl: string
): ProviderStatus {
  return hasKey || !providerNeedsApiKey({ protocol, baseUrl })
    ? 'configured'
    : 'unconfigured'
}

/** 转换为供应方。
 * @param row - 数据库记录
 */
function toProvider(row: ProviderRecord): ProviderDto {
  return {
    id: row.id,
    name: row.name,
    protocol: row.protocol as ProviderProtocol,
    baseUrl: row.baseUrl,
    status: row.status as ProviderStatus,
    keyHint: row.keyHint,
    hasKey: row.hasKey,
    modelCount: row.modelCount,
    lastSyncedAt: row.lastSyncedAt ? new Date(row.lastSyncedAt).toISOString() : null
  }
}

/** 处理模型 全局 ID。
 * @param providerId - 供应方 ID
 * @param modelId - 模型 ID
 */
export function modelGlobalId(providerId: string, modelId: string) {
  return `${providerId}:${modelId}`
}

/** 解析模型 Ref。
 * @param value - 值
 */
export function resolveModelRef(value: string) {
  const separator = value.indexOf(':')
  if (separator <= 0 || separator === value.length - 1) {
    throw createError({ statusCode: 400, message: '模型标识格式无效' })
  }
  return {
    providerId: value.slice(0, separator),
    modelId: value.slice(separator + 1)
  }
}

/** 转换为模型 Info。
 * @param row - 数据库记录
 */
function toModelInfo(row: ProviderModelRecord): ModelInfoDto {
  return {
    id: modelGlobalId(row.providerId, row.modelId),
    name: row.name,
    provider: row.providerName,
    providerId: row.providerId,
    contextWindow: row.contextWindow,
    maxOutput: row.maxOutput,
    caps: Array.isArray(row.caps) ? row.caps : [],
    price: row.price
  }
}

/** 获取供应方 Row。
 * @param executor - 数据库操作器
 * @param providerId - 供应方 ID
 */
async function getProviderRecord(executor: DbExecutor, providerId: string) {
  const [row] = await executor.select(providerSelection)
    .from(provider)
    .leftJoin(providerCredential, eq(providerCredential.providerId, provider.id))
    .where(eq(provider.id, providerId))
    .limit(1)
  return row ?? null
}

/** 获取凭据 Row。
 * @param providerId - 供应方 ID
 * @param executor - 数据库操作器
 */
async function getCredentialRow(providerId: string, executor: DbExecutor) {
  const [row] = await executor.select({
    /** 密文。 */
    ciphertext: providerCredential.apiKeyCiphertext,
    /** 初始化向量。 */
    iv: providerCredential.apiKeyIv,
    /** 认证标签。 */
    authTag: providerCredential.apiKeyAuthTag,
    /** 键Version。 */
    keyVersion: providerCredential.keyVersion
  }).from(providerCredential)
    .where(eq(providerCredential.providerId, providerId))
  return row ?? null
}

/** 列出供应方列表。 */
export async function listProviders(): Promise<ProviderDto[]> {
  const rows = await db.select(providerSelection)
    .from(provider)
    .leftJoin(providerCredential, eq(providerCredential.providerId, provider.id))
    .orderBy(providerOrderSql, asc(provider.createdAt), asc(provider.id))
  return rows.map(toProvider)
}

/** 获取供应方。
 * @param providerId - 供应方 ID
 */
export async function getProvider(providerId: string): Promise<ProviderDto | null> {
  const row = await getProviderRecord(db, providerId)
  return row ? toProvider(row) : null
}

/** 获取供应方 凭据。
 * @param providerId - 供应方 ID
 */
export async function getProviderCredential(providerId: string): Promise<string | null> {
  const credential = await getCredentialRow(providerId, db)
  if (!credential) {
    return null
  }
  return decryptProviderApiKey(credential)
}

/** 创建供应方。
 * @param input - 输入
 */
export async function createProvider(input: CreateProviderDto): Promise<ProviderDto> {
  const apiKey = input.apiKey?.trim() ?? ''
  const hasKey = Boolean(apiKey)
  const status = configuredStatus(hasKey, input.protocol, input.baseUrl.trim())
  const id = `provider-${Date.now()}-${randomUUID().slice(0, 8)}`
  await db.transaction(async (tx) => {
    await tx.insert(provider).values({
      id,
      name: input.name.trim(),
      protocol: input.protocol,
      baseUrl: input.baseUrl.trim(),
      status,
      keyHint: keyHintFor(input.protocol, apiKey)
    })
    if (apiKey) {
      await insertCredential(tx, id, apiKey)
    }
  })
  const providerRow = await getProvider(id)
  if (!providerRow) {
    throw new Error('Provider 创建失败')
  }
  await publishRealtimeEvent({ type: 'providers.changed', providerId: id, action: 'created' })
  return providerRow
}

/** 处理insert 凭据。
 * @param executor - 数据库操作器
 * @param providerId - 供应方 ID
 * @param apiKey - API 键
 */
async function insertCredential(executor: DbExecutor, providerId: string, apiKey: string) {
  const encrypted = encryptProviderApiKey(apiKey)
  await executor.insert(providerCredential).values({
    providerId,
    apiKeyCiphertext: encrypted.ciphertext,
    apiKeyIv: encrypted.iv,
    apiKeyAuthTag: encrypted.authTag,
    keyVersion: encrypted.keyVersion
  })
}

/** 更新供应方。
 * @param providerId - 供应方 ID
 * @param patch - 更新内容
 */
export async function updateProvider(
  providerId: string,
  patch: UpdateProviderDto
): Promise<ProviderDto | null> {
  const found = await db.transaction(async (tx) => {
    const current = await getProviderRecord(tx, providerId)
    if (!current) {
      return false
    }

    const nextName = patch.name !== undefined ? patch.name.trim() : current.name
    const nextProtocol = patch.protocol ?? current.protocol as ProviderProtocol
    const nextBaseUrl = patch.baseUrl !== undefined ? patch.baseUrl.trim() : current.baseUrl
    const protocolChanged = nextProtocol !== current.protocol
    const baseUrlChanged = nextBaseUrl !== current.baseUrl
    const incomingKey = patch.apiKey?.trim() ?? ''
    const connectionChanged = protocolChanged || baseUrlChanged || Boolean(patch.clearApiKey) || Boolean(incomingKey)
    let nextKey: string | null = null
    let hasKey = current.hasKey

    if (patch.clearApiKey) {
      await tx.delete(providerCredential).where(eq(providerCredential.providerId, providerId))
      hasKey = false
    } else if (incomingKey) {
      await tx.delete(providerCredential).where(eq(providerCredential.providerId, providerId))
      await insertCredential(tx, providerId, incomingKey)
      nextKey = incomingKey
      hasKey = true
    } else if (connectionChanged) {
      const credential = await getCredentialRow(providerId, tx)
      nextKey = credential ? decryptProviderApiKey(credential) : null
    }

    let status = current.status as ProviderStatus
    let keyHint = current.keyHint
    let lastSyncedAt = current.lastSyncedAt
    if (connectionChanged) {
      if (nextKey === null && hasKey) {
        const credential = await getCredentialRow(providerId, tx)
        nextKey = credential ? decryptProviderApiKey(credential) : null
      }
      status = configuredStatus(hasKey, nextProtocol, nextBaseUrl)
      keyHint = keyHintFor(nextProtocol, nextKey ?? '')
      lastSyncedAt = null
    }

    await tx.update(provider).set({
      name: nextName,
      protocol: nextProtocol,
      baseUrl: nextBaseUrl,
      status,
      keyHint,
      lastSyncedAt,
      updatedAt: sql`now()`
    }).where(eq(provider.id, providerId))
    return true
  })
  if (!found) {
    return null
  }
  await publishRealtimeEvent({ type: 'providers.changed', providerId, action: 'updated' })
  return getProvider(providerId)
}

/** 移除供应方。
 * @param providerId - 供应方 ID
 */
export async function removeProvider(providerId: string): Promise<{ removed: boolean, inUse: boolean }> {
  const [existing] = await db.select({ id: provider.id })
    .from(provider)
    .where(eq(provider.id, providerId))
    .limit(1)
  if (!existing) {
    return { removed: false, inUse: false }
  }
  const [poolUsage] = await db.select({ id: modelPool.id })
    .from(modelPool)
    .where(sql`split_part(${modelPool.providerModel}, ':', 1) = ${providerId}`)
    .limit(1)
  if (poolUsage) {
    return { removed: false, inUse: true }
  }
  const [settingUsage] = await db.select({ id: workspaceSetting.id })
    .from(workspaceSetting)
    .where(and(
      isNotNull(workspaceSetting.embeddingProviderModel),
      sql`split_part(${workspaceSetting.embeddingProviderModel}, ':', 1) = ${providerId}`
    ))
    .limit(1)
  if (settingUsage) {
    return { removed: false, inUse: true }
  }
  await db.delete(provider).where(eq(provider.id, providerId))
  await publishRealtimeEvent({ type: 'providers.changed', providerId, action: 'deleted' })
  return { removed: true, inUse: false }
}

/** 设置供应方 Connection 状态。
 * @param providerId - 供应方 ID
 * @param connected - connected
 */
export async function setProviderConnectionStatus(providerId: string, connected: boolean): Promise<ProviderDto | null> {
  const current = await getProviderRecord(db, providerId)
  if (!current) {
    return null
  }
  const status = connected
    ? 'connected'
    : configuredStatus(current.hasKey, current.protocol as ProviderProtocol, current.baseUrl)
  await db.update(provider).set({
    status,
    updatedAt: sql`now()`
  }).where(eq(provider.id, providerId))
  await publishRealtimeEvent({ type: 'providers.changed', providerId, action: 'connection_changed' })
  return getProvider(providerId)
}

/** 替换供应方 模型列表。
 * @param providerId - 供应方 ID
 * @param incoming - incoming
 */
export async function replaceProviderModels(
  providerId: string,
  incoming: ProviderModelSync[]
): Promise<ModelInfoDto[] | null> {
  const found = await db.transaction(async (tx) => {
    const currentProvider = await getProviderRecord(tx, providerId)
    if (!currentProvider) {
      return false
    }
    const previous = await tx.select(modelSelection)
      .from(providerModel)
      .innerJoin(provider, eq(provider.id, providerModel.providerId))
      .where(eq(providerModel.providerId, providerId))
    const previousById = new Map(previous.map(model => [model.modelId, model]))
    const incomingIds = new Set(incoming.map(model => model.id).filter(Boolean))
    const lostEmbeddingModels = new Set<string>()
    const poolBound = await tx.select({
      modelId: sql<string>`substr(${modelPool.providerModel}, strpos(${modelPool.providerModel}, ':') + 1)`.as('modelId')
    }).from(modelPool)
      .where(sql`split_part(${modelPool.providerModel}, ':', 1) = ${providerId}`)
    const settingBound = await tx.select({
      modelId: sql<string>`substr(${workspaceSetting.embeddingProviderModel}, strpos(${workspaceSetting.embeddingProviderModel}, ':') + 1)`.as('modelId')
    }).from(workspaceSetting)
      .where(and(
        isNotNull(workspaceSetting.embeddingProviderModel),
        sql`split_part(${workspaceSetting.embeddingProviderModel}, ':', 1) = ${providerId}`
      ))
    const usedBound = [...new Set([...poolBound, ...settingBound].map(row => row.modelId))]
      .filter(modelId => !incomingIds.has(modelId))
    if (usedBound.length) {
      throw createError({
        statusCode: 409,
        message: `以下模型仍被向量化配置或模型池使用，无法移除：${usedBound.join('、')}`
      })
    }

    const seen = new Set<string>()
    for (const item of incoming) {
      if (!item.id || seen.has(item.id)) {
        continue
      }
      seen.add(item.id)
      const old = previousById.get(item.id)
      const oldCaps = Array.isArray(old?.caps) ? old.caps : []
      const nextCaps = item.caps
      if (oldCaps.includes('Embedding') && !nextCaps.includes('Embedding')) {
        lostEmbeddingModels.add(item.id)
      }
      const name = item.name.trim() || item.id
      await tx.insert(providerModel).values({
        providerId,
        modelId: item.id,
        name,
        contextWindow: item.contextWindow,
        maxOutput: item.maxOutput,
        caps: item.caps,
        price: item.price
      }).onConflictDoUpdate({
        target: [providerModel.providerId, providerModel.modelId],
        set: {
          name,
          contextWindow: item.contextWindow,
          maxOutput: item.maxOutput,
          caps: item.caps,
          price: item.price,
          updatedAt: sql`now()`
        }
      })
    }
    const removed = previous
      .map(model => model.modelId)
      .filter(modelId => !seen.has(modelId))
    if (removed.length) {
      await tx.delete(providerModel).where(and(
        eq(providerModel.providerId, providerId),
        inArray(providerModel.modelId, removed)
      ))
    }
    if (lostEmbeddingModels.size) {
      const [setting] = await tx.select({ providerModel: workspaceSetting.embeddingProviderModel })
        .from(workspaceSetting)
        .where(eq(workspaceSetting.id, 'default'))
        .limit(1)
      const configuredModel = setting?.providerModel ?? null
      const lostKeys = new Set([...lostEmbeddingModels].map(modelId => modelGlobalId(providerId, modelId)))
      if (configuredModel && lostKeys.has(configuredModel)) {
        await tx.delete(chapterEmbedding)
        await tx.delete(nodeEmbedding)
      }
    }
    await tx.update(provider).set({
      status: 'connected',
      lastSyncedAt: sql`now()`,
      updatedAt: sql`now()`
    }).where(eq(provider.id, providerId))
    return true
  })
  if (!found) {
    return null
  }
  await publishRealtimeEvent({ type: 'providers.changed', providerId, action: 'synced' })
  return listProviderModels(providerId)
}

/** 列出供应方 模型列表。
 * @param providerId - 供应方 ID
 */
async function listProviderModels(providerId: string): Promise<ModelInfoDto[]> {
  const rows = await db.select(modelSelection)
    .from(providerModel)
    .innerJoin(provider, eq(provider.id, providerModel.providerId))
    .where(eq(providerModel.providerId, providerId))
    .orderBy(asc(providerModel.name), asc(providerModel.modelId))
  return rows.map(toModelInfo)
}

/** 列出模型列表。 */
export async function listModels(): Promise<ModelInfoDto[]> {
  const rows = await db.select(modelSelection)
    .from(providerModel)
    .innerJoin(provider, eq(provider.id, providerModel.providerId))
    .orderBy(providerOrderSql, asc(provider.createdAt), asc(providerModel.name), asc(providerModel.modelId))
  return rows.map(toModelInfo)
}

/** 获取模型。
 * @param modelId - 模型 ID
 */
export async function getModel(modelId: string): Promise<ModelInfoDto | null> {
  let ref: { providerId: string, modelId: string }
  try {
    ref = resolveModelRef(modelId)
  } catch {
    return null
  }
  const [row] = await db.select(modelSelection)
    .from(providerModel)
    .innerJoin(provider, eq(provider.id, providerModel.providerId))
    .where(and(
      eq(providerModel.providerId, ref.providerId),
      eq(providerModel.modelId, ref.modelId)
    ))
    .limit(1)
  return row ? toModelInfo(row) : null
}
