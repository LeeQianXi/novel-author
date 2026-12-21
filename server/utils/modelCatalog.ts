/** 管理供应方、模型目录及其凭据引用。 */
import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import type { ModelInfo, Provider, ProviderProtocol, ProviderStatus } from '../../app/types/studio'
import { pool } from '../database/client'
import type { ProviderModelSync } from './providerClient'
import { providerNeedsApiKey } from './providerClient'
import { decryptProviderApiKey, encryptProviderApiKey } from './providerEncryption'

/** 供应方 Row的数据结构。 */
interface ProviderRow {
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
interface ProviderModelRow {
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

const PROVIDER_SELECT = `
  select p.id, p.name, p.protocol, p.base_url as "baseUrl", p.status,
    p.key_hint as "keyHint", p.last_synced_at as "lastSyncedAt",
    (c.provider_id is not null) as "hasKey",
    (select count(*) from provider_model pm where pm.provider_id = p.id)::int as "modelCount"
  from provider p
  left join provider_credential c on c.provider_id = p.id
`

const PROVIDER_ORDER = `
  order by case p.id
    when 'openai' then 0
    when 'anthropic' then 1
    when 'ollama' then 2
    when 'openrouter' then 3
    when 'bge-api' then 4
    else 10
  end, p.created_at, p.id
`

const MODEL_SELECT = `
  select pm.provider_id as "providerId", p.name as "providerName",
    pm.model_id as "modelId", pm.name, pm.context_window as "contextWindow",
    pm.max_output as "maxOutput", pm.caps, pm.price
  from provider_model pm
  join provider p on p.id = pm.provider_id
`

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

/** 格式化最后一个 Sync。
 * @param value - 值
 */
function formatLastSync(value: Date | string | null) {
  if (!value) {
    return '—'
  }
  const date = value instanceof Date ? value : new Date(value)
  const elapsed = Date.now() - date.getTime()
  if (elapsed < 60_000) {
    return '刚刚'
  }
  if (elapsed < 3_600_000) {
    return `${Math.max(1, Math.round(elapsed / 60_000))} 分钟前`
  }
  if (elapsed < 86_400_000) {
    return `${Math.max(1, Math.round(elapsed / 3_600_000))} 小时前`
  }
  return `${Math.max(1, Math.round(elapsed / 86_400_000))} 天前`
}

/** 转换为供应方。
 * @param row - 数据库记录
 */
function toProvider(row: ProviderRow): Provider {
  return {
    id: row.id,
    name: row.name,
    protocol: row.protocol as ProviderProtocol,
    baseUrl: row.baseUrl,
    status: row.status as ProviderStatus,
    keyHint: row.keyHint,
    hasKey: row.hasKey,
    modelCount: row.modelCount,
    lastSync: formatLastSync(row.lastSyncedAt)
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
    throw new Error('模型标识格式无效')
  }
  return {
    providerId: value.slice(0, separator),
    modelId: value.slice(separator + 1)
  }
}

/** 转换为模型 Info。
 * @param row - 数据库记录
 */
function toModelInfo(row: ProviderModelRow): ModelInfo {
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
 * @param client - client
 * @param providerId - 供应方 ID
 */
async function getProviderRow(client: PoolClient | typeof pool, providerId: string) {
  const result = await client.query<ProviderRow>(
    `${PROVIDER_SELECT} where p.id = $1 limit 1`,
    [providerId]
  )
  return result.rows[0] ?? null
}

/** 获取凭据 Row。
 * @param providerId - 供应方 ID
 * @param client - client
 */
async function getCredentialRow(providerId: string, client: PoolClient | typeof pool) {
  const result = await client.query<{
    /** 密文。 */
    ciphertext: string
    /** 初始化向量。 */
    iv: string
    /** 认证标签。 */
    authTag: string
    /** 键Version。 */
    keyVersion: number
  }>(
    `select api_key_ciphertext as ciphertext, api_key_iv as "iv",
      api_key_auth_tag as "authTag", key_version as "keyVersion"
     from provider_credential where provider_id = $1`,
    [providerId]
  )
  return result.rows[0] ?? null
}

/** 列出供应方列表。 */
export async function listProviders(): Promise<Provider[]> {
  const result = await pool.query<ProviderRow>(`${PROVIDER_SELECT} ${PROVIDER_ORDER}`)
  return result.rows.map(toProvider)
}

/** 获取供应方。
 * @param providerId - 供应方 ID
 */
export async function getProvider(providerId: string): Promise<Provider | null> {
  const row = await getProviderRow(pool, providerId)
  return row ? toProvider(row) : null
}

/** 获取供应方 凭据。
 * @param providerId - 供应方 ID
 */
export async function getProviderCredential(providerId: string): Promise<string | null> {
  const credential = await getCredentialRow(providerId, pool)
  if (!credential) {
    return null
  }
  return decryptProviderApiKey(credential)
}

/** 创建供应方。
 * @param input - 输入
 */
export async function createProvider(input: {
  /** 名称。 */
  name: string
  /** 协议。 */
  protocol: ProviderProtocol
  /** baseURL。 */
  baseUrl: string
  /** API键。 */
  apiKey?: string
}): Promise<Provider> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const apiKey = input.apiKey?.trim() ?? ''
    const hasKey = Boolean(apiKey)
    const status = configuredStatus(hasKey, input.protocol, input.baseUrl.trim())
    const id = `provider-${Date.now()}-${randomUUID().slice(0, 8)}`
    await client.query(
      `insert into provider (id, name, protocol, base_url, status, key_hint)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        id,
        input.name.trim(),
        input.protocol,
        input.baseUrl.trim(),
        status,
        keyHintFor(input.protocol, apiKey)
      ]
    )
    if (apiKey) {
      await insertCredential(client, id, apiKey)
    }
    await client.query('commit')
    const provider = await getProvider(id)
    if (!provider) {
      throw new Error('Provider 创建失败')
    }
    return provider
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 处理insert 凭据。
 * @param client - client
 * @param providerId - 供应方 ID
 * @param apiKey - API 键
 */
async function insertCredential(client: PoolClient, providerId: string, apiKey: string) {
  const encrypted = encryptProviderApiKey(apiKey)
  await client.query(
    `insert into provider_credential
       (provider_id, api_key_ciphertext, api_key_iv, api_key_auth_tag, key_version)
     values ($1, $2, $3, $4, $5)`,
    [providerId, encrypted.ciphertext, encrypted.iv, encrypted.authTag, encrypted.keyVersion]
  )
}

/** 更新供应方。
 * @param providerId - 供应方 ID
 * @param patch - 更新内容
 */
export async function updateProvider(
  providerId: string,
  patch: {
    /** 名称。 */
    name?: string
    /** 协议。 */
    protocol?: ProviderProtocol
    /** baseURL。 */
    baseUrl?: string
    /** API键。 */
    apiKey?: string
    /** clearAPI键。 */
    clearApiKey?: boolean
  }
): Promise<Provider | null> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const current = await getProviderRow(client, providerId)
    if (!current) {
      await client.query('rollback')
      return null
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
      await client.query('delete from provider_credential where provider_id = $1', [providerId])
      hasKey = false
    } else if (incomingKey) {
      await client.query('delete from provider_credential where provider_id = $1', [providerId])
      await insertCredential(client, providerId, incomingKey)
      nextKey = incomingKey
      hasKey = true
    } else if (connectionChanged) {
      const credential = await getCredentialRow(providerId, client)
      nextKey = credential ? decryptProviderApiKey(credential) : null
    }

    let status = current.status as ProviderStatus
    let keyHint = current.keyHint
    let lastSyncedAt = current.lastSyncedAt
    if (connectionChanged) {
      if (nextKey === null && hasKey) {
        const credential = await getCredentialRow(providerId, client)
        nextKey = credential ? decryptProviderApiKey(credential) : null
      }
      status = configuredStatus(hasKey, nextProtocol, nextBaseUrl)
      keyHint = keyHintFor(nextProtocol, nextKey ?? '')
      lastSyncedAt = null
    }

    await client.query(
      `update provider
       set name = $2, protocol = $3, base_url = $4, status = $5,
           key_hint = $6, last_synced_at = $7, updated_at = now()
       where id = $1`,
      [providerId, nextName, nextProtocol, nextBaseUrl, status, keyHint, lastSyncedAt]
    )
    await client.query('commit')
    return getProvider(providerId)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 移除供应方。
 * @param providerId - 供应方 ID
 */
export async function removeProvider(providerId: string): Promise<{ removed: boolean, inUse: boolean }> {
  const existing = await pool.query<{ id: string }>('select id from provider where id = $1', [providerId])
  if (!existing.rows[0]) {
    return { removed: false, inUse: false }
  }
  const inUse = await pool.query<{ id: string }>(
    `select id from model_pool where split_part(provider_model, ':', 1) = $1
     union all
     select id from workspace_setting
     where embedding_provider_model is not null
       and split_part(embedding_provider_model, ':', 1) = $1
     limit 1`,
    [providerId]
  )
  if (inUse.rows[0]) {
    return { removed: false, inUse: true }
  }
  await pool.query('delete from provider where id = $1', [providerId])
  return { removed: true, inUse: false }
}

/** 设置供应方 Connection 状态。
 * @param providerId - 供应方 ID
 * @param connected - connected
 */
export async function setProviderConnectionStatus(providerId: string, connected: boolean): Promise<Provider | null> {
  const current = await getProviderRow(pool, providerId)
  if (!current) {
    return null
  }
  const status = connected
    ? 'connected'
    : configuredStatus(current.hasKey, current.protocol as ProviderProtocol, current.baseUrl)
  await pool.query(
    'update provider set status = $2, updated_at = now() where id = $1',
    [providerId, status]
  )
  return getProvider(providerId)
}

/** 替换供应方 模型列表。
 * @param providerId - 供应方 ID
 * @param incoming - incoming
 */
export async function replaceProviderModels(
  providerId: string,
  incoming: ProviderModelSync[]
): Promise<ModelInfo[] | null> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    const provider = await getProviderRow(client, providerId)
    if (!provider) {
      await client.query('rollback')
      return null
    }
    const previous = await client.query<ProviderModelRow>(
      `${MODEL_SELECT} where pm.provider_id = $1`,
      [providerId]
    )
    const previousById = new Map(previous.rows.map(model => [model.modelId, model]))
    const incomingIds = new Set(incoming.map(model => model.id).filter(Boolean))
    const lostEmbeddingModels = new Set<string>()
    const bound = await client.query<{ modelId: string }>(
      `select substr(provider_model, strpos(provider_model, ':') + 1) as "modelId"
       from model_pool where split_part(provider_model, ':', 1) = $1
       union
       select substr(embedding_provider_model, strpos(embedding_provider_model, ':') + 1) as "modelId"
       from workspace_setting
       where embedding_provider_model is not null
         and split_part(embedding_provider_model, ':', 1) = $1`,
      [providerId]
    )
    const usedBound = bound.rows
      .map(row => row.modelId)
      .filter(modelId => !incomingIds.has(modelId))
    if (usedBound.length) {
      const error = new Error(`以下模型仍被向量化配置或模型池使用，无法移除：${usedBound.join('、')}`)
      Object.assign(error, { statusCode: 409, statusMessage: '模型仍被向量化配置或模型池使用' })
      throw error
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
      await client.query(
        `insert into provider_model
           (provider_id, model_id, name, context_window, max_output, caps, price)
         values ($1, $2, $3, $4, $5, $6::jsonb, $7)
         on conflict (provider_id, model_id) do update set
           name = excluded.name,
           context_window = excluded.context_window,
           max_output = excluded.max_output,
           caps = excluded.caps,
           price = excluded.price,
           updated_at = now()`,
        [
          providerId,
          item.id,
          item.name.trim() || item.id,
          item.contextWindow,
          item.maxOutput,
          JSON.stringify(item.caps),
          item.price
        ]
      )
    }
    const removed = previous.rows
      .map(model => model.modelId)
      .filter(modelId => !seen.has(modelId))
    if (removed.length) {
      await client.query(
        'delete from provider_model where provider_id = $1 and model_id = any($2::text[])',
        [providerId, removed]
      )
    }
    if (lostEmbeddingModels.size) {
      const setting = await client.query<{ providerModel: string | null }>(
        `select embedding_provider_model as "providerModel"
         from workspace_setting where id = 'default'`
      )
      const configuredModel = setting.rows[0]?.providerModel ?? null
      const lostKeys = new Set([...lostEmbeddingModels].map(modelId => modelGlobalId(providerId, modelId)))
      if (configuredModel && lostKeys.has(configuredModel)) {
        await client.query('delete from chapter_embedding')
        await client.query('delete from node_embedding')
      }
    }
    await client.query(
      `update provider set status = 'connected', last_synced_at = now(), updated_at = now()
       where id = $1`,
      [providerId]
    )
    await client.query('commit')
    return listProviderModels(providerId)
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}

/** 列出供应方 模型列表。
 * @param providerId - 供应方 ID
 */
async function listProviderModels(providerId: string): Promise<ModelInfo[]> {
  const result = await pool.query<ProviderModelRow>(
    `${MODEL_SELECT} where pm.provider_id = $1 order by pm.name, pm.model_id`,
    [providerId]
  )
  return result.rows.map(toModelInfo)
}

/** 列出模型列表。 */
export async function listModels(): Promise<ModelInfo[]> {
  const result = await pool.query<ProviderModelRow>(
    `${MODEL_SELECT}
     order by case pm.provider_id
       when 'openai' then 0 when 'anthropic' then 1 when 'ollama' then 2
       when 'openrouter' then 3 when 'bge-api' then 4 else 10 end,
       p.created_at, pm.name, pm.model_id`
  )
  return result.rows.map(toModelInfo)
}

/** 获取模型。
 * @param modelId - 模型 ID
 */
export async function getModel(modelId: string): Promise<ModelInfo | null> {
  let ref: { providerId: string, modelId: string }
  try {
    ref = resolveModelRef(modelId)
  } catch {
    return null
  }
  const result = await pool.query<ProviderModelRow>(
    `${MODEL_SELECT} where pm.provider_id = $1 and pm.model_id = $2`,
    [ref.providerId, ref.modelId]
  )
  return result.rows[0] ? toModelInfo(result.rows[0]) : null
}
