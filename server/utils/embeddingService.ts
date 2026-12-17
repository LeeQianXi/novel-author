/** 构建、刷新和检索小说内容的向量索引。 */
import { createHash } from 'node:crypto'
import type {
  CanonNode,
  Chapter,
  EmbeddingIndexStatus,
  EmbeddingSourceType,
  ModelInfo,
  Provider,
  SemanticSearchResponse,
  SemanticSearchResult
} from '../../app/types/studio'
import { EMBEDDING_DIMENSIONS, EMBEDDING_ROLE } from '../../app/types/enums'
import {
  getEmbeddingIndexStats,
  getStoredEmbeddings,
  hasStoredEmbeddings,
  searchStoredEmbeddings,
  replaceStoredEmbeddings
} from './repository/embeddingRepository.ts'
import type { StoredEmbeddingRecord, StoredEmbeddingSearchResult } from './repository/embeddingRepository.ts'
import { getModel, getProvider, getProviderCredential, resolveModelRef } from './modelCatalog'
import { providerNeedsApiKey } from './providerClient'
import { getRoleBindingByProjectRole } from './repository/roleBindingRepository.ts'
import {
  getChapterDetail,
  getNode,
  getProjectChapters,
  listNodes,
  listNodeTypes,
  projectExists
} from './repository/worksRepository.ts'

const CHUNK_SIZE = 1000
const CHUNK_OVERLAP = 100
const EMBEDDING_BATCH_SIZE = 32
const EMBEDDING_REQUEST_TIMEOUT = 30_000
const AUTO_INDEX_DELAY = 1500

/** 向量 配置的数据结构。 */
interface EmbeddingConfig {
  /** 供应方。 */
  provider: Provider
  /** 模型。 */
  model: ModelInfo
  /** API键。 */
  apiKey: string | null
}

/** Planned Chunk的数据结构。 */
interface PlannedChunk {
  /** 索引。 */
  index: number
  /** 文本。 */
  text: string
  /** 摘要。 */
  hash: string
}

/** 来源 Plan的数据结构。 */
interface SourcePlan {
  /** 来源类型。 */
  sourceType: EmbeddingSourceType
  /** 来源ID。 */
  sourceId: string
  /** 项目ID。 */
  projectId: string
  /** 标题。 */
  title: string
  /** 来源摘要。 */
  sourceHash: string
  /** 文本分块。 */
  chunks: PlannedChunk[]
}

/** 来源 Ref的数据结构。 */
interface SourceRef {
  /** 来源类型。 */
  sourceType: EmbeddingSourceType
  /** 来源ID。 */
  sourceId: string
}

/** 向量 配置 结果的数据结构。 */
interface EmbeddingConfigResult {
  /** 配置。 */
  config: EmbeddingConfig | null
  /** 原因。 */
  reason: string | null
}

/** 计算摘要text。
 * @param value - 值
 */
function hashText(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

/** 处理chunk Text。
 * @param text - 文本
 */
function chunkText(text: string) {
  const normalized = text.replace(/\r\n/g, '\n').trim()
  if (!normalized) {
    return []
  }
  const paragraphs = normalized.split(/\n{2,}/).map(part => part.trim()).filter(Boolean)
  const chunks: string[] = []
  let buffer = ''

  /** flush。 */
  function flush() {
    const value = buffer.trim()
    if (value) {
      chunks.push(value)
    }
    buffer = ''
  }

  for (const paragraph of paragraphs) {
    if (paragraph.length > CHUNK_SIZE) {
      flush()
      let start = 0
      while (start < paragraph.length) {
        const end = Math.min(paragraph.length, start + CHUNK_SIZE)
        const chunk = paragraph.slice(start, end).trim()
        if (chunk) {
          chunks.push(chunk)
        }
        if (end >= paragraph.length) {
          break
        }
        start = Math.max(end - CHUNK_OVERLAP, start + 1)
      }
      continue
    }

    const next = buffer ? `${buffer}\n\n${paragraph}` : paragraph
    if (next.length > CHUNK_SIZE) {
      flush()
      buffer = paragraph
    } else {
      buffer = next
    }
  }
  flush()
  return chunks
}

/** 处理章节 向量 Text。
 * @param chapter - 章节
 */
function chapterEmbeddingText(chapter: Chapter) {
  return [chapter.title, chapter.summary, chapter.content]
    .map(part => part.trim())
    .filter(Boolean)
    .join('\n\n')
}

/** 处理章节 Recall 查询 Text。
 * @param chapter - 章节
 */
function chapterRecallQueryText(chapter: Chapter) {
  return [chapter.title, chapter.summary, chapter.content.slice(0, 2000)]
    .map(part => part.trim())
    .filter(Boolean)
    .join('\n\n')
}

/** 处理节点 向量 Text。
 * @param node - 节点
 */
function nodeEmbeddingText(node: CanonNode) {
  const dataLines = Object.entries(node.data)
    .map(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        return ''
      }
      return `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`
    })
    .filter(Boolean)
  return [node.name, node.description ?? '', ...dataLines]
    .map(part => part.trim())
    .filter(Boolean)
    .join('\n\n')
}

/** 处理来源 Plan From Text。
 * @param sourceType - 来源类型
 * @param sourceId - 来源 ID
 * @param projectId - 项目 ID
 * @param title - 标题
 * @param text - 文本
 */
function sourcePlanFromText(
  sourceType: EmbeddingSourceType,
  sourceId: string,
  projectId: string,
  title: string,
  text: string
): SourcePlan {
  const chunks = chunkText(text).map((chunk, index) => ({
    index,
    text: chunk,
    hash: hashText(chunk)
  }))
  return {
    sourceType,
    sourceId,
    projectId,
    title,
    sourceHash: hashText(text),
    chunks
  }
}

/** 构建来源 Plan。
 * @param ref - 引用
 */
async function buildSourcePlan(ref: SourceRef): Promise<SourcePlan | null> {
  if (ref.sourceType === 'chapter') {
    const chapter = await getChapterDetail(ref.sourceId)
    if (!chapter) {
      return null
    }
    return sourcePlanFromText(
      'chapter',
      chapter.id,
      chapter.projectId,
      chapter.title,
      chapterEmbeddingText(chapter)
    )
  }
  const node = await getNode(ref.sourceId)
  if (!node) {
    return null
  }
  return sourcePlanFromText(
    'node',
    node.id,
    node.projectId,
    node.name,
    nodeEmbeddingText(node)
  )
}

/** 处理try Resolve 向量 配置。
 * @param projectId - 项目 ID
 */
async function tryResolveEmbeddingConfig(projectId: string): Promise<EmbeddingConfigResult> {
  try {
    return { config: await resolveEmbeddingConfig(projectId), reason: null }
  } catch (error) {
    return {
      config: null,
      reason: error instanceof Error ? error.message : '向量化模型配置不可用'
    }
  }
}

/** 解析向量 配置。
 * @param projectId - 项目 ID
 */
async function resolveEmbeddingConfig(projectId: string): Promise<EmbeddingConfig> {
  const binding = await getRoleBindingByProjectRole(projectId, EMBEDDING_ROLE)
  if (!binding) {
    throw new Error('未配置向量化角色，请先在「模型与角色」中设置 Embedding 模型')
  }
  const model = await getModel(`${binding.primaryProviderId}:${binding.primaryModelId}`)
  if (!model) {
    throw new Error('向量化角色绑定的模型不存在，请重新选择模型')
  }
  if (!model.caps.includes('Embedding')) {
    throw new Error('向量化角色绑定的模型不支持 Embedding')
  }
  const provider = await getProvider(model.providerId)
  if (!provider) {
    throw new Error('向量化模型所属的 Provider 不存在')
  }
  if (provider.protocol === 'anthropic') {
    throw new Error('Anthropic 暂不支持 Embedding API，请改用 OpenAI 兼容或 Ollama 模型')
  }
  if (!provider.baseUrl.trim()) {
    throw new Error('向量化 Provider 未配置 Base URL')
  }
  const apiKey = await getProviderCredential(provider.id)
  if (!apiKey && providerNeedsApiKey(provider)) {
    throw new Error('向量化 Provider 未配置 API Key')
  }
  return { provider, model, apiKey }
}

/** 处理向量 Endpoint。
 * @param provider - 供应方
 */
function embeddingEndpoint(provider: Provider) {
  const baseUrl = provider.baseUrl.trim().replace(/\/+$/, '')
  if (provider.protocol === 'ollama') {
    return `${baseUrl}/api/embed`
  }
  return `${baseUrl}/embeddings`
}

/** 处理向量 Headers。
 * @param provider - 供应方
 * @param apiKey - API 键
 */
function embeddingHeaders(provider: Provider, apiKey: string | null) {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (provider.protocol === 'ollama') {
    return headers
  }
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`
  }
  return headers
}

/** 处理向量 错误信息 消息。
 * @param text - 文本
 * @param status - 状态
 */
function embeddingErrorMessage(text: string, status: number) {
  try {
    const payload = JSON.parse(text) as Record<string, unknown>
    const error = payload.error
    if (error && typeof error === 'object') {
      const message = (error as Record<string, unknown>).message
      if (typeof message === 'string' && message.trim()) {
        return message.trim()
      }
    }
    if (typeof payload.message === 'string' && payload.message.trim()) {
      return payload.message.trim()
    }
    if (typeof error === 'string' && error.trim()) {
      return error.trim()
    }
  } catch {
    // 使用截断后的原始响应作为兜底错误。
  }
  return text.trim().slice(0, 300) || `HTTP ${status}`
}

/** 处理request 向量列表。
 * @param config - 配置
 * @param texts - texts
 */
async function requestEmbeddings(
  config: EmbeddingConfig,
  texts: string[]
): Promise<number[][]> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), EMBEDDING_REQUEST_TIMEOUT)
  const modelId = resolveModelRef(config.model.id).modelId
  /** 处理body。 */
  const body = (includeDimensions: boolean) => config.provider.protocol === 'ollama'
    ? {
        model: modelId,
        input: texts
      }
    : {
        model: modelId,
        input: texts,
        ...(includeDimensions ? { dimensions: EMBEDDING_DIMENSIONS } : {})
      }

  try {
    /** 处理request。 */
    const request = (includeDimensions: boolean) => fetch(embeddingEndpoint(config.provider), {
      method: 'POST',
      headers: embeddingHeaders(config.provider, config.apiKey),
      body: JSON.stringify(body(includeDimensions)),
      signal: controller.signal
    })
    let response = await request(true)
    let text = await response.text()
    if (
      !response.ok
      && config.provider.protocol !== 'ollama'
      && (response.status === 400 || response.status === 422)
      && /(dimension|extra|unrecognized|unknown|additional)/i.test(text)
    ) {
      // 部分 OpenAI 兼容服务不接受 dimensions 参数；退回默认维度后再做 1024 维校验。
      response = await request(false)
      text = await response.text()
    }
    if (!response.ok) {
      throw new Error(embeddingErrorMessage(text, response.status))
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(text) as Record<string, unknown>
    } catch {
      throw new Error('Embedding Provider 返回的不是合法 JSON')
    }

    let rawEmbeddings: unknown[] = []
    if (config.provider.protocol === 'ollama') {
      if (Array.isArray(payload.embeddings)) {
        rawEmbeddings = payload.embeddings
      }
    } else if (Array.isArray(payload.data)) {
      const sorted = payload.data
        .map((item, index) => {
          const record = item && typeof item === 'object'
            ? item as Record<string, unknown>
            : {}
          return {
            index: typeof record.index === 'number' ? record.index : index,
            embedding: record.embedding
          }
        })
        .sort((a, b) => a.index - b.index)
      rawEmbeddings = sorted.map(item => item.embedding)
    }

    if (!rawEmbeddings.length || rawEmbeddings.length !== texts.length) {
      throw new Error(`Embedding 返回数量不匹配：预期 ${texts.length}，实际 ${rawEmbeddings.length}`)
    }

    return rawEmbeddings.map((item, index) => {
      if (!Array.isArray(item)) {
        throw new Error(`Embedding 第 ${index + 1} 条不是向量数组`)
      }
      const values = item.filter((value): value is number => typeof value === 'number')
      if (values.length !== item.length || values.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(
          `Embedding 第 ${index + 1} 条返回 ${item.length} 维，当前仅支持 ${EMBEDDING_DIMENSIONS} 维`
        )
      }
      return values
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Embedding 请求超时', { cause: error })
    }
    if (error instanceof Error && /^Embedding/.test(error.message)) {
      throw error
    }
    throw new Error(
      error instanceof Error ? `Embedding 调用失败：${error.message}` : 'Embedding 调用失败',
      { cause: error }
    )
  } finally {
    clearTimeout(timer)
  }
}

/** 创建向量列表。
 * @param config - 配置
 * @param texts - texts
 */
async function createEmbeddings(config: EmbeddingConfig, texts: string[]) {
  const embeddings: number[][] = []
  for (let start = 0; start < texts.length; start += EMBEDDING_BATCH_SIZE) {
    const batch = texts.slice(start, start + EMBEDDING_BATCH_SIZE)
    embeddings.push(...await requestEmbeddings(config, batch))
  }
  return embeddings
}

/** 处理来源 键。
 * @param sourceType - 来源类型
 * @param sourceId - 来源 ID
 */
function sourceKey(sourceType: EmbeddingSourceType, sourceId: string) {
  return `${sourceType}:${sourceId}`
}

/** 刷新sources。
 * @param projectId - 项目 ID
 * @param refs - 引用列表
 * @param config - 配置
 * @param replaceProject - replace 项目
 */
async function refreshSources(
  projectId: string,
  refs: SourceRef[],
  config: EmbeddingConfig,
  replaceProject: boolean
) {
  const plans = (await Promise.all(refs.map(ref => buildSourcePlan(ref))))
    .filter((plan): plan is SourcePlan => Boolean(plan))
  const providerId = config.provider.id
  const { modelId } = resolveModelRef(config.model.id)
  const existing = await getStoredEmbeddings(projectId, providerId, modelId)
  const vectorByHash = new Map<string, number[]>()
  for (const record of existing) {
    if (record.vector.length === EMBEDDING_DIMENSIONS) {
      vectorByHash.set(record.chunkHash, record.vector)
    }
  }

  const newTexts = new Map<string, string>()
  for (const plan of plans) {
    for (const chunk of plan.chunks) {
      if (!vectorByHash.has(chunk.hash)) {
        newTexts.set(chunk.hash, chunk.text)
      }
    }
  }

  if (newTexts.size) {
    const texts = [...newTexts.entries()]
    const embeddings = await createEmbeddings(config, texts.map(([, text]) => text))
    texts.forEach(([hash], index) => {
      vectorByHash.set(hash, embeddings[index]!)
    })
  }

  const records: StoredEmbeddingRecord[] = []
  for (const plan of plans) {
    for (const chunk of plan.chunks) {
      const vector = vectorByHash.get(chunk.hash)
      if (!vector) {
        continue
      }
      records.push({
        sourceType: plan.sourceType,
        sourceId: plan.sourceId,
        title: plan.title,
        chunkIndex: chunk.index,
        text: chunk.text,
        chunkHash: chunk.hash,
        sourceHash: plan.sourceHash,
        vector
      })
    }
  }

  await replaceStoredEmbeddings(projectId, providerId, modelId, records, {
    replaceProject,
    sourceRefs: plans.map(plan => ({
      sourceType: plan.sourceType,
      sourceId: plan.sourceId
    }))
  })
  return records
}

/** 处理snippet。
 * @param text - 文本
 */
function snippet(text: string) {
  const normalized = text.replace(/\s+/g, ' ').trim()
  return normalized.length > 240 ? `${normalized.slice(0, 240)}…` : normalized
}

/** 处理结果 Href。
 * @param projectId - 项目 ID
 * @param sourceType - 来源类型
 * @param sourceId - 来源 ID
 */
async function resultHref(projectId: string, sourceType: EmbeddingSourceType, sourceId: string) {
  if (sourceType === 'chapter') {
    return `/projects/${projectId}/chapters/${sourceId}`
  }
  const node = await getNode(sourceId)
  const nodeTypes = await listNodeTypes(projectId)
  const nodeType = nodeTypes.find(item => item.id === node?.nodeTypeId)
  return nodeType
    ? `/projects/${projectId}/${nodeType.type}`
    : `/projects/${projectId}/nodes`
}

/** 检索vector Records。
 * @param projectId - 项目 ID
 * @param config - 配置
 * @param queryVector - 查询 Vector
 * @param limit - 数量上限
 * @param options - 选项
 */
async function searchVectorRecords(
  projectId: string,
  config: EmbeddingConfig,
  queryVector: number[],
  limit: number,
  options: { chapterIds?: string[] } = {}
): Promise<SemanticSearchResult[]> {
  const { modelId } = resolveModelRef(config.model.id)
  const records = await searchStoredEmbeddings(
    projectId,
    config.provider.id,
    modelId,
    queryVector,
    { limit, chapterIds: options.chapterIds }
  )
  const bestBySource = new Map<string, StoredEmbeddingSearchResult>()
  for (const record of records) {
    const key = sourceKey(record.sourceType, record.sourceId)
    const current = bestBySource.get(key)
    if (!current || record.score > current.score) {
      bestBySource.set(key, record)
    }
  }

  return Promise.all([...bestBySource.values()]
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map(async record => ({
      sourceType: record.sourceType,
      sourceId: record.sourceId,
      title: record.title,
      snippet: snippet(record.text),
      score: Math.round(record.score * 10_000) / 10_000,
      href: await resultHref(projectId, record.sourceType, record.sourceId),
      chunkIndex: record.chunkIndex
    })))
}

/** 格式化索引 时间。
 * @param value - 值
 */
function formatIndexTime(value: Date | null) {
  if (!value) {
    return null
  }
  const elapsed = Math.max(0, Date.now() - value.getTime())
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

/** 获取向量 索引 状态。
 * @param projectId - 项目 ID
 */
export async function getEmbeddingIndexStatus(projectId: string): Promise<EmbeddingIndexStatus | null> {
  if (!(await projectExists(projectId))) {
    return null
  }
  const { config, reason } = await tryResolveEmbeddingConfig(projectId)
  const base: EmbeddingIndexStatus = {
    configured: Boolean(config),
    reason,
    modelId: config?.model.id ?? null,
    modelName: config?.model.name ?? null,
    providerName: config?.provider.name ?? null,
    dimensions: EMBEDDING_DIMENSIONS,
    chunks: 0,
    chapters: 0,
    nodes: 0,
    lastIndexedAt: null
  }
  if (!config) {
    return base
  }
  const { modelId } = resolveModelRef(config.model.id)
  const stats = await getEmbeddingIndexStats(projectId, config.provider.id, modelId)
  return {
    ...base,
    chunks: stats.chunks,
    chapters: stats.chapters,
    nodes: stats.nodes,
    lastIndexedAt: formatIndexTime(stats.lastIndexedAt)
  }
}

/** 刷新向量 来源。
 * @param sourceType - 来源类型
 * @param sourceId - 来源 ID
 */
export async function refreshEmbeddingSource(
  sourceType: EmbeddingSourceType,
  sourceId: string
) {
  const ref = { sourceType, sourceId }
  const plan = await buildSourcePlan(ref)
  if (!plan) {
    return null
  }
  const config = await resolveEmbeddingConfig(plan.projectId)
  const records = await refreshSources(plan.projectId, [ref], config, false)
  return { chunks: records.length }
}

/** 重建项目 向量列表。
 * @param projectId - 项目 ID
 */
export async function rebuildProjectEmbeddings(projectId: string) {
  if (!(await projectExists(projectId))) {
    return null
  }
  const config = await resolveEmbeddingConfig(projectId)
  const chapters = await getProjectChapters(projectId)
  const nodes = await listNodes(projectId)
  const refs: SourceRef[] = [
    ...chapters.map(chapter => ({ sourceType: 'chapter' as const, sourceId: chapter.id })),
    ...nodes.map(node => ({ sourceType: 'node' as const, sourceId: node.id }))
  ]
  await refreshSources(projectId, refs, config, true)
  return getEmbeddingIndexStatus(projectId)
}

/** 检索项目 向量列表。
 * @param projectId - 项目 ID
 * @param query - 查询
 * @param limit - 数量上限
 */
export async function searchProjectEmbeddings(
  projectId: string,
  query: string,
  limit = 8
): Promise<SemanticSearchResponse> {
  const { config, reason } = await tryResolveEmbeddingConfig(projectId)
  if (!config) {
    return { available: false, reason, modelId: null, results: [] }
  }
  const text = query.trim()
  if (!text) {
    return { available: true, reason: null, modelId: config.model.id, results: [] }
  }
  const { modelId } = resolveModelRef(config.model.id)
  if (!(await hasStoredEmbeddings(projectId, config.provider.id, modelId))) {
    return { available: true, reason: null, modelId: config.model.id, results: [] }
  }
  const [queryVector] = await createEmbeddings(config, [text])
  if (!queryVector) {
    return { available: false, reason: '未能生成查询向量', modelId: config.model.id, results: [] }
  }
  return {
    available: true,
    reason: null,
    modelId: config.model.id,
    results: await searchVectorRecords(
      projectId,
      config,
      queryVector,
      limit
    )
  }
}

/** 处理recall 章节 上下文。
 * @param chapterId - 章节 ID
 * @param limit - 数量上限
 */
export async function recallChapterContext(
  chapterId: string,
  limit = 8
): Promise<SemanticSearchResponse | null> {
  const chapter = await getChapterDetail(chapterId)
  if (!chapter) {
    return null
  }
  const { config, reason } = await tryResolveEmbeddingConfig(chapter.projectId)
  if (!config) {
    return { available: false, reason, modelId: null, results: [] }
  }
  const text = chapterRecallQueryText(chapter)
  if (!text) {
    return { available: true, reason: null, modelId: config.model.id, results: [] }
  }
  const orderedChapters = await getProjectChapters(chapter.projectId)
  const currentIndex = orderedChapters.findIndex(item => item.id === chapterId)
  const previousChapterIds = new Set(
    orderedChapters.slice(0, Math.max(0, currentIndex)).map(item => item.id)
  )
  const { modelId } = resolveModelRef(config.model.id)
  if (!(await hasStoredEmbeddings(chapter.projectId, config.provider.id, modelId))) {
    return { available: true, reason: null, modelId: config.model.id, results: [] }
  }
  const [queryVector] = await createEmbeddings(config, [text])
  if (!queryVector) {
    return { available: false, reason: '未能生成查询向量', modelId: config.model.id, results: [] }
  }
  const results = await searchVectorRecords(
    chapter.projectId,
    config,
    queryVector,
    limit,
    { chapterIds: [...previousChapterIds] }
  )
  return { available: true, reason: null, modelId: config.model.id, results }
}

const pendingRefreshes = new Map<string, ReturnType<typeof setTimeout>>()

/** 安排来源 向量 Refresh。
 * @param sourceType - 来源类型
 * @param sourceId - 来源 ID
 */
export function scheduleSourceEmbeddingRefresh(
  sourceType: EmbeddingSourceType,
  sourceId: string
) {
  const key = sourceKey(sourceType, sourceId)
  const existing = pendingRefreshes.get(key)
  if (existing) {
    clearTimeout(existing)
  }
  const timer = setTimeout(() => {
    pendingRefreshes.delete(key)
    void refreshEmbeddingSource(sourceType, sourceId).catch(() => undefined)
  }, AUTO_INDEX_DELAY)
  timer.unref?.()
  pendingRefreshes.set(key, timer)
}
