/** 将 API 层 DTO 映射为前端 VO，并集中处理展示格式化。 */
import type {
  ApprovalVo,
  CallLogVo,
  CanonNodeVo,
  ChapterPageVo,
  ChapterPreviousCandidateVo,
  ChapterRelationsVo,
  ChapterStatsVo,
  ChapterSummaryVo,
  ChapterVo,
  DashboardVo,
  EmbeddingIndexStatusVo,
  GoalVo,
  GoalsVo,
  LevelVo,
  ModelInfoVo,
  ModelPoolEntryVo,
  NodeTypeVo,
  NovelToolsetsVo,
  NovelVo,
  ProviderVo,
  QueueOverviewVo,
  SemanticSearchResponseVo,
  TaskVo,
  ValidationRuleVo,
  VolumeVo,
  WorkspaceSettingsVo
} from '~/types/vo'

/** 将 DTO 中的 ISO 时间格式化为中文相对时间。 */
export function formatRelativeTimeLabel(
  value: string | Date | null | undefined,
  emptyFallback = '—'
): string {
  if (!value) {
    return emptyFallback
  }
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return emptyFallback
  }
  const elapsed = Math.max(0, Date.now() - date.getTime())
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

/** 将 ISO 时间格式化为「月/日 时:分」展示文案。 */
export function formatDateTimeLabel(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date)
}

/** 将可选 ISO 时间格式化为相对时间；空值保持 null。 */
export function formatOptionalRelativeTimeLabel(value: string | Date | null): string | null {
  if (!value) {
    return null
  }
  return formatRelativeTimeLabel(value, '—')
}

/* ============================== 作品 / 分卷 ============================== */

export function toVolumeVo(dto: VolumeDto): VolumeVo {
  return {
    id: dto.id,
    title: dto.title,
    description: dto.description,
    status: dto.status,
    sortOrder: dto.sortOrder
  }
}

export function toNovelVo(dto: NovelDto): NovelVo {
  return {
    id: dto.id,
    title: dto.title,
    genre: dto.genre,
    premise: dto.premise,
    status: dto.status,
    cover: dto.cover,
    targetWords: dto.targetWords,
    wordCount: dto.wordCount,
    chapterCount: dto.chapterCount,
    updatedAt: dto.updatedAt,
    updatedAtLabel: formatRelativeTimeLabel(dto.updatedAt, '刚刚'),
    volumes: dto.volumes.map(toVolumeVo)
  }
}

/* ============================== 章节 ============================== */

export function toChapterSummaryVo(dto: ChapterSummaryDto): ChapterSummaryVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    volumeId: dto.volumeId,
    volumeTitle: dto.volumeTitle,
    title: dto.title,
    status: dto.status,
    wordCount: dto.wordCount,
    updatedAt: dto.updatedAt,
    updatedAtLabel: formatRelativeTimeLabel(dto.updatedAt, '刚刚'),
    summary: dto.summary,
    sortOrder: dto.sortOrder
  }
}

export function toChapterVo(dto: ChapterDto): ChapterVo {
  return {
    ...toChapterSummaryVo(dto),
    content: dto.content
  }
}

export function toChapterPageVo(dto: ChapterPageDto): ChapterPageVo {
  return {
    total: dto.total,
    page: dto.page,
    pageSize: dto.pageSize,
    items: dto.items.map(toChapterSummaryVo)
  }
}

export function toChapterStatsVo(dto: ChapterStatsDto): ChapterStatsVo {
  return {
    total: dto.total,
    volumes: dto.volumes.map(item => ({ volumeId: item.volumeId, count: item.count }))
  }
}

export function toChapterRelationsVo(dto: ChapterRelationsDto): ChapterRelationsVo {
  return {
    chapterId: dto.chapterId,
    nodeRelations: dto.nodeRelations.map(item => ({ ...item })),
    previousChapterIds: [...dto.previousChapterIds],
    ruleRelations: dto.ruleRelations.map(item => ({ ...item }))
  }
}

export function toChapterPreviousCandidateVo(dto: ChapterPreviousCandidateDto): ChapterPreviousCandidateVo {
  return {
    id: dto.id,
    title: dto.title,
    volumeTitle: dto.volumeTitle,
    summary: dto.summary
  }
}

/* ============================== 校验规则 ============================== */

export function toValidationRuleVo(dto: ValidationRuleDto): ValidationRuleVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    name: dto.name,
    description: dto.description,
    instruction: dto.instruction,
    severity: dto.severity,
    enabled: dto.enabled,
    updatedAt: dto.updatedAt,
    updatedAtLabel: formatRelativeTimeLabel(dto.updatedAt)
  }
}

/* ============================== 工具集 ============================== */

export function toNovelToolsetsVo(dto: NovelToolsetsDto): NovelToolsetsVo {
  return {
    novelId: dto.novelId,
    groups: dto.groups.map(group => ({
      key: group.key,
      title: group.title,
      description: group.description,
      icon: group.icon,
      tools: group.tools.map(tool => ({
        name: tool.name,
        title: tool.title,
        description: tool.description,
        allowedIdentities: [...tool.allowedIdentities],
        required: tool.required,
        enabled: tool.enabled
      }))
    }))
  }
}

/* ============================== 设定 ============================== */

export function toNodeTypeVo(dto: NodeTypeDto): NodeTypeVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    type: dto.type,
    name: dto.name,
    description: dto.description,
    icon: dto.icon,
    color: dto.color,
    fields: dto.fields,
    sortOrder: dto.sortOrder,
    meta: dto.meta
  }
}

export function toLevelVo(dto: LevelDto): LevelVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    name: dto.name,
    description: dto.description,
    level: dto.level
  }
}

export function toCanonNodeVo(dto: CanonNodeDto): CanonNodeVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    nodeTypeId: dto.nodeTypeId,
    levelId: dto.levelId,
    name: dto.name,
    description: dto.description,
    data: dto.data,
    meta: dto.meta
  }
}

/* ============================== 协作 ============================== */

export function toApprovalVo(dto: ApprovalDto): ApprovalVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    ...(dto.novelTitle === undefined ? {} : { novelTitle: dto.novelTitle }),
    taskId: dto.taskId,
    kind: dto.kind,
    title: dto.title,
    description: dto.description,
    source: dto.source,
    risk: dto.risk,
    evidence: dto.evidence,
    diff: dto.diff,
    status: dto.status,
    review: dto.review,
    createdAt: dto.createdAt,
    createdAtLabel: formatDateTimeLabel(dto.createdAt),
    updatedAt: dto.updatedAt,
    updatedAtLabel: formatDateTimeLabel(dto.updatedAt)
  }
}

export function toTaskVo(dto: TaskDto): TaskVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    ...(dto.novelTitle === undefined ? {} : { novelTitle: dto.novelTitle }),
    goalId: dto.goalId,
    ...(dto.goalTitle === undefined ? {} : { goalTitle: dto.goalTitle }),
    chapterId: dto.chapterId,
    ...(dto.chapterTitle === undefined ? {} : { chapterTitle: dto.chapterTitle }),
    title: dto.title,
    status: dto.status,
    progress: dto.progress,
    createdAt: dto.createdAt,
    createdAtLabel: formatDateTimeLabel(dto.createdAt),
    updatedAt: dto.updatedAt,
    updatedAtLabel: formatDateTimeLabel(dto.updatedAt),
    summary: dto.summary
  }
}

export function toGoalVo(dto: GoalDto): GoalVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    ...(dto.novelTitle === undefined ? {} : { novelTitle: dto.novelTitle }),
    title: dto.title,
    description: dto.description,
    chapterId: dto.chapterId,
    ...(dto.chapterTitle === undefined ? {} : { chapterTitle: dto.chapterTitle }),
    ...(dto.hasTasks === undefined ? {} : { hasTasks: dto.hasTasks }),
    status: dto.status,
    createdAt: dto.createdAt,
    createdAtLabel: formatDateTimeLabel(dto.createdAt),
    updatedAt: dto.updatedAt,
    updatedAtLabel: formatDateTimeLabel(dto.updatedAt),
    summary: dto.summary
  }
}

export function toGoalsVo(dto: GoalsDto): GoalsVo {
  return {
    goals: dto.goals.map(toGoalVo),
    currentGoalId: dto.currentGoalId
  }
}

function toQueueBucketVo<TDto, TVo, S extends string>(
  bucket: QueueBucketDto<TDto, S>,
  map: (dto: TDto) => TVo
): QueueBucketVo<TVo, S> {
  return {
    items: bucket.items.map(map),
    total: bucket.total,
    statusCounts: bucket.statusCounts
  }
}

export function toQueueOverviewVo(dto: QueueOverviewDto): QueueOverviewVo {
  return {
    goals: toQueueBucketVo(dto.goals, toGoalVo),
    tasks: toQueueBucketVo(dto.tasks, toTaskVo),
    checkerApprovals: toQueueBucketVo(dto.checkerApprovals, toApprovalVo),
    userApprovals: toQueueBucketVo(dto.userApprovals, toApprovalVo)
  }
}

export function toChapterOptionVo(dto: ChapterOptionDto): ChapterOptionVo {
  return {
    id: dto.id,
    title: dto.title,
    volumeTitle: dto.volumeTitle
  }
}

export function toCallLogVo(dto: CallLogDto): CallLogVo {
  return {
    id: dto.id,
    novelId: dto.novelId,
    title: dto.title,
    identity: dto.identity,
    model: dto.model,
    inputTokens: dto.inputTokens,
    outputTokens: dto.outputTokens,
    latencyMs: dto.latencyMs,
    success: dto.success,
    createdAt: dto.createdAt,
    timeLabel: formatDateTimeLabel(dto.createdAt),
    taskTitle: dto.title ?? '—',
    tokensLabel: `${dto.inputTokens} / ${dto.outputTokens}`,
    latencyLabel: `${dto.latencyMs} ms`
  }
}

/* ============================== 模型 / 供应方 / 模型池 ============================== */

export function toProviderVo(dto: ProviderDto): ProviderVo {
  return {
    id: dto.id,
    name: dto.name,
    protocol: dto.protocol,
    baseUrl: dto.baseUrl,
    status: dto.status,
    keyHint: dto.keyHint,
    hasKey: dto.hasKey,
    modelCount: dto.modelCount,
    lastSyncedAt: dto.lastSyncedAt,
    lastSyncLabel: formatRelativeTimeLabel(dto.lastSyncedAt)
  }
}

export function toModelInfoVo(dto: ModelInfoDto): ModelInfoVo {
  return {
    id: dto.id,
    name: dto.name,
    provider: dto.provider,
    providerId: dto.providerId,
    contextWindow: dto.contextWindow,
    maxOutput: dto.maxOutput,
    caps: dto.caps,
    price: dto.price
  }
}

export function toModelPoolEntryVo(dto: ModelPoolEntryDto): ModelPoolEntryVo {
  return {
    id: dto.id,
    role: dto.role,
    providerModel: dto.providerModel,
    modelName: dto.modelName,
    providerName: dto.providerName,
    scale: dto.scale
  }
}

/* ============================== 设置 / 向量化 ============================== */

export function toWorkspaceSettingsVo(dto: WorkspaceSettingsDto): WorkspaceSettingsVo {
  return {
    defaultGenre: dto.defaultGenre,
    defaultTargetWords: dto.defaultTargetWords,
    taskRefreshSeconds: dto.taskRefreshSeconds,
    embeddingProviderModel: dto.embeddingProviderModel,
    updatedAt: dto.updatedAt
  }
}

export function toEmbeddingIndexStatusVo(dto: EmbeddingIndexStatusDto): EmbeddingIndexStatusVo {
  return {
    configured: dto.configured,
    reason: dto.reason,
    modelId: dto.modelId,
    modelName: dto.modelName,
    providerName: dto.providerName,
    dimensions: dto.dimensions,
    chunks: dto.chunks,
    chapters: dto.chapters,
    nodes: dto.nodes,
    lastIndexedAt: dto.lastIndexedAt,
    lastIndexedAtLabel: formatOptionalRelativeTimeLabel(dto.lastIndexedAt)
  }
}

export function toSemanticSearchResponseVo(dto: SemanticSearchResponseDto): SemanticSearchResponseVo {
  return {
    modelId: dto.modelId,
    results: dto.results.map(item => ({ ...item }))
  }
}

/* ============================== 工作台 ============================== */

export function toDashboardVo(dto: DashboardDto): DashboardVo {
  return {
    novels: dto.novels.map(toNovelVo),
    pendingApprovals: dto.pendingApprovals.map(toApprovalVo),
    pendingApprovalCount: dto.pendingApprovalCount,
    activeTasks: dto.activeTasks.map(toTaskVo),
    runningTaskCount: dto.runningTaskCount,
    queuedTaskCount: dto.queuedTaskCount,
    nodeCount: dto.nodeCount,
    nodeNovelCount: dto.nodeNovelCount
  }
}
