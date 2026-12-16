import { createHash } from 'node:crypto'
import type {
  CanonNode,
  Chapter,
  EmbeddingIndexStatus,
  EmbeddingRecord,
  EmbeddingSourceType,
  ModelInfo,
  Provider,
  RoleBinding,
  SemanticSearchResponse,
  SemanticSearchResult
} from '../../app/types/studio'
import { EMBEDDING_DIMENSIONS, EMBEDDING_ROLE } from '../../app/types/enums'
import {
  getProjectChapters,
  getProvider,
  getProviderCredential,
  getStudioState
} from '../mock/state'
import { providerNeedsApiKey } from './providerClient'

const CHUNK_SIZE = 1000
const CHUNK_OVERLAP = 100
const EMBEDDING_BATCH_SIZE = 32
const EMBEDDING_REQUEST_TIMEOUT = 30_000
const AUTO_INDEX_DELAY = 1500

interface EmbeddingConfig {
  provider: Provider
  model: ModelInfo
  apiKey: string | null
  binding: RoleBinding
}

interface PlannedChunk {
  index: number
  text: string
  hash: string
}

interface SourcePlan {
  sourceType: EmbeddingSourceType
  sourceId: string
  projectId: string
  title: string
  sourceHash: string
  chunks: PlannedChunk[]
}

interface SourceRef {
  sourceType: EmbeddingSourceType
  sourceId: string
}

interface EmbeddingConfigResult {
  config: EmbeddingConfig | null
  reason: string | null
}

function hashText(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

function chunkText(text: string) {
  const normalized = text.replace(/\r\n/g, '\n').trim()
  if (!normalized) {
    return []
  }
  const paragraphs = normalized.split(/\n{2,}/).map(part => part.trim()).filter(Boolean)
  const chunks: string[] = []
  let buffer = ''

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

function chapterEmbeddingText(chapter: Chapter) {
  return [chapter.title, chapter.summary, chapter.content]
    .map(part => part.trim())
    .filter(Boolean)
    .join('\n\n')
}

function chapterRecallQueryText(chapter: Chapter) {
  return [chapter.title, chapter.summary, chapter.content.slice(0, 2000)]
    .map(part => part.trim())
    .filter(Boolean)
    .join('\n\n')
}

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

function buildSourcePlan(ref: SourceRef): SourcePlan | null {
  const state = getStudioState()
  if (ref.sourceType === 'chapter') {
    const chapter = state.chapters.find(item => item.id === ref.sourceId)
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
  const node = state.nodes.find(item => item.id === ref.sourceId)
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

function tryResolveEmbeddingConfig(projectId: string): EmbeddingConfigResult {
  try {
    return { config: resolveEmbeddingConfig(projectId), reason: null }
  } catch (error) {
    return {
      config: null,
      reason: error instanceof Error ? error.message : '向量化模型配置不可用'
    }
  }
}

function resolveEmbeddingConfig(projectId: string): EmbeddingConfig {
  const state = getStudioState()
  const binding = state.roleBindings.find(item =>
    item.projectId === projectId && item.role === EMBEDDING_ROLE
  )
  if (!binding) {
    throw new Error('未配置向量化角色，请先在「模型与角色」中设置 Embedding 模型')
  }
  const model = state.models.find(item => item.id === binding.primary)
  if (!model) {
    throw new Error('向量化角色绑定的模型不存在，请重新选择模型')
  }
  if (!model.caps.includes('Embedding')) {
    throw new Error('向量化角色绑定的模型不支持 Embedding')
  }
  const provider = getProvider(model.providerId)
  if (!provider) {
    throw new Error('向量化模型所属的 Provider 不存在')
  }
  if (provider.protocol === 'anthropic') {
    throw new Error('Anthropic 暂不支持 Embedding API，请改用 OpenAI 兼容或 Ollama 模型')
  }
  if (!provider.baseUrl.trim()) {
    throw new Error('向量化 Provider 未配置 Base URL')
  }
  const apiKey = getProviderCredential(provider.id)
  if (!apiKey && providerNeedsApiKey(provider)) {
    throw new Error('向量化 Provider 未配置 API Key')
  }
  return { provider, model, apiKey, binding }
}

function embeddingEndpoint(provider: Provider) {
  const baseUrl = provider.baseUrl.trim().replace(/\/+$/, '')
  if (provider.protocol === 'ollama') {
    return `${baseUrl}/api/embed`
  }
  return `${baseUrl}/embeddings`
}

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

async function requestEmbeddings(
  config: EmbeddingConfig,
  texts: string[]
): Promise<number[][]> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), EMBEDDING_REQUEST_TIMEOUT)
  const body = (includeDimensions: boolean) => config.provider.protocol === 'ollama'
    ? {
        model: config.model.id,
        input: texts
      }
    : {
        model: config.model.id,
        input: texts,
        ...(includeDimensions ? { dimensions: EMBEDDING_DIMENSIONS } : {})
      }

  try {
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

async function createEmbeddings(config: EmbeddingConfig, texts: string[]) {
  const embeddings: number[][] = []
  for (let start = 0; start < texts.length; start += EMBEDDING_BATCH_SIZE) {
    const batch = texts.slice(start, start + EMBEDDING_BATCH_SIZE)
    embeddings.push(...await requestEmbeddings(config, batch))
  }
  return embeddings
}

function sourceKey(sourceType: EmbeddingSourceType, sourceId: string) {
  return `${sourceType}:${sourceId}`
}

async function refreshSources(
  projectId: string,
  refs: SourceRef[],
  config: EmbeddingConfig,
  replaceProject: boolean
) {
  const state = getStudioState()
  const plans = refs
    .map(ref => buildSourcePlan(ref))
    .filter((plan): plan is SourcePlan => Boolean(plan))
  const existing = state.embeddings.filter(record =>
    record.projectId === projectId && record.modelId === config.model.id
  )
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

  const records: EmbeddingRecord[] = []
  for (const plan of plans) {
    for (const chunk of plan.chunks) {
      const vector = vectorByHash.get(chunk.hash)
      if (!vector) {
        continue
      }
      records.push({
        id: `${plan.sourceType}:${plan.sourceId}:${chunk.index}:${config.model.id}`,
        projectId,
        sourceType: plan.sourceType,
        sourceId: plan.sourceId,
        title: plan.title,
        chunkIndex: chunk.index,
        chunkCount: plan.chunks.length,
        text: chunk.text,
        chunkHash: chunk.hash,
        sourceHash: plan.sourceHash,
        modelId: config.model.id,
        providerId: config.provider.id,
        dimensions: EMBEDDING_DIMENSIONS,
        vector,
        updatedAt: '刚刚'
      })
    }
  }

  if (replaceProject) {
    state.embeddings = state.embeddings.filter(record => record.projectId !== projectId)
  } else {
    const keys = new Set(plans.map(plan => sourceKey(plan.sourceType, plan.sourceId)))
    state.embeddings = state.embeddings.filter(record =>
      record.projectId !== projectId || !keys.has(sourceKey(record.sourceType, record.sourceId))
    )
  }
  state.embeddings.push(...records)
  return records
}

function cosineSimilarity(left: number[], right: number[]) {
  if (left.length !== right.length) {
    return -1
  }
  let dot = 0
  let leftNorm = 0
  let rightNorm = 0
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index]! * right[index]!
    leftNorm += left[index]! * left[index]!
    rightNorm += right[index]! * right[index]!
  }
  if (!leftNorm || !rightNorm) {
    return -1
  }
  return dot / Math.sqrt(leftNorm * rightNorm)
}

function snippet(text: string) {
  const normalized = text.replace(/\s+/g, ' ').trim()
  return normalized.length > 240 ? `${normalized.slice(0, 240)}…` : normalized
}

function resultHref(projectId: string, sourceType: EmbeddingSourceType, sourceId: string) {
  if (sourceType === 'chapter') {
    return `/projects/${projectId}/chapters/${sourceId}`
  }
  const state = getStudioState()
  const node = state.nodes.find(item => item.id === sourceId)
  const nodeType = state.nodeTypes.find(item => item.id === node?.nodeTypeId)
  return nodeType
    ? `/projects/${projectId}/${nodeType.type}`
    : `/projects/${projectId}/nodes`
}

function searchVectorRecords(
  projectId: string,
  config: EmbeddingConfig,
  queryVector: number[],
  limit: number,
  allow: (record: EmbeddingRecord) => boolean
) {
  const state = getStudioState()
  const bestBySource = new Map<string, { record: EmbeddingRecord, score: number }>()
  for (const record of state.embeddings) {
    if (
      record.projectId !== projectId
      || record.modelId !== config.model.id
      || record.vector.length !== queryVector.length
      || !allow(record)
    ) {
      continue
    }
    const score = cosineSimilarity(queryVector, record.vector)
    const key = sourceKey(record.sourceType, record.sourceId)
    const current = bestBySource.get(key)
    if (!current || score > current.score) {
      bestBySource.set(key, { record, score })
    }
  }

  return [...bestBySource.values()]
    .sort((left, right) => right.score - left.score)
    .slice(0, limit)
    .map<SemanticSearchResult>(({ record, score }) => ({
      sourceType: record.sourceType,
      sourceId: record.sourceId,
      title: record.title,
      snippet: snippet(record.text),
      score: Math.round(score * 10_000) / 10_000,
      href: resultHref(projectId, record.sourceType, record.sourceId),
      chunkIndex: record.chunkIndex
    }))
}

export function getEmbeddingIndexStatus(projectId: string): EmbeddingIndexStatus | null {
  const state = getStudioState()
  if (!state.projects.some(project => project.id === projectId)) {
    return null
  }
  const { config, reason } = tryResolveEmbeddingConfig(projectId)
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
  const records = state.embeddings.filter(record =>
    record.projectId === projectId && record.modelId === config.model.id
  )
  const chapters = new Set<string>()
  const nodes = new Set<string>()
  for (const record of records) {
    if (record.sourceType === 'chapter') {
      chapters.add(record.sourceId)
    } else {
      nodes.add(record.sourceId)
    }
  }
  return {
    ...base,
    chunks: records.length,
    chapters: chapters.size,
    nodes: nodes.size,
    lastIndexedAt: records[0]?.updatedAt ?? null
  }
}

export async function refreshEmbeddingSource(
  sourceType: EmbeddingSourceType,
  sourceId: string
) {
  const ref = { sourceType, sourceId }
  const plan = buildSourcePlan(ref)
  if (!plan) {
    return null
  }
  const config = resolveEmbeddingConfig(plan.projectId)
  const records = await refreshSources(plan.projectId, [ref], config, false)
  return { chunks: records.length }
}

export async function rebuildProjectEmbeddings(projectId: string) {
  const state = getStudioState()
  if (!state.projects.some(project => project.id === projectId)) {
    return null
  }
  const config = resolveEmbeddingConfig(projectId)
  const chapters = getProjectChapters(projectId)
  const nodes = state.nodes.filter(node => node.projectId === projectId)
  const refs: SourceRef[] = [
    ...chapters.map(chapter => ({ sourceType: 'chapter' as const, sourceId: chapter.id })),
    ...nodes.map(node => ({ sourceType: 'node' as const, sourceId: node.id }))
  ]
  await refreshSources(projectId, refs, config, true)
  return getEmbeddingIndexStatus(projectId)
}

export async function searchProjectEmbeddings(
  projectId: string,
  query: string,
  limit = 8
): Promise<SemanticSearchResponse> {
  const { config, reason } = tryResolveEmbeddingConfig(projectId)
  if (!config) {
    return { available: false, reason, modelId: null, results: [] }
  }
  const text = query.trim()
  if (!text) {
    return { available: true, reason: null, modelId: config.model.id, results: [] }
  }
  if (!getStudioState().embeddings.some(record =>
    record.projectId === projectId && record.modelId === config.model.id
  )) {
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
    results: searchVectorRecords(
      projectId,
      config,
      queryVector,
      limit,
      record => record.projectId === projectId
    )
  }
}

export async function recallChapterContext(
  chapterId: string,
  limit = 8
): Promise<SemanticSearchResponse | null> {
  const state = getStudioState()
  const chapter = state.chapters.find(item => item.id === chapterId)
  if (!chapter) {
    return null
  }
  const { config, reason } = tryResolveEmbeddingConfig(chapter.projectId)
  if (!config) {
    return { available: false, reason, modelId: null, results: [] }
  }
  const text = chapterRecallQueryText(chapter)
  if (!text) {
    return { available: true, reason: null, modelId: config.model.id, results: [] }
  }
  const orderedChapters = getProjectChapters(chapter.projectId)
  const currentIndex = orderedChapters.findIndex(item => item.id === chapterId)
  const previousChapterIds = new Set(
    orderedChapters.slice(0, Math.max(0, currentIndex)).map(item => item.id)
  )
  if (!getStudioState().embeddings.some(record =>
    record.projectId === chapter.projectId && record.modelId === config.model.id
  )) {
    return { available: true, reason: null, modelId: config.model.id, results: [] }
  }
  const [queryVector] = await createEmbeddings(config, [text])
  if (!queryVector) {
    return { available: false, reason: '未能生成查询向量', modelId: config.model.id, results: [] }
  }
  const results = searchVectorRecords(
    chapter.projectId,
    config,
    queryVector,
    limit,
    record =>
      record.sourceType === 'node'
      || (record.sourceType === 'chapter' && previousChapterIds.has(record.sourceId))
  )
  return { available: true, reason: null, modelId: config.model.id, results }
}

const pendingRefreshes = new Map<string, ReturnType<typeof setTimeout>>()

export function scheduleSourceEmbeddingRefresh(
  sourceType: EmbeddingSourceType,
  sourceId: string
) {
  const state = getStudioState()
  const projectId = sourceType === 'chapter'
    ? state.chapters.find(chapter => chapter.id === sourceId)?.projectId
    : state.nodes.find(node => node.id === sourceId)?.projectId
  if (!projectId) {
    return
  }
  const { config } = tryResolveEmbeddingConfig(projectId)
  if (!config) {
    return
  }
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
