/** 封装工作台各页面的服务端数据查询。 */
import {
  DEFAULT_CHAPTER_OPTION_LIMIT,
  MAX_QUEUE_LIMIT
} from '#shared/constants'
import type {
  ApprovalVo,
  CanonNodeVo,
  ChapterRelationsVo,
  ChapterOptionVo,
  ChapterStatsVo,
  ChapterVo,
  EmbeddingIndexStatusVo,
  GoalVo,
  LevelVo,
  NodeTypeVo,
  NovelToolsetsVo,
  QueueOverviewVo,
  TaskVo,
  ValidationRuleVo
} from '~/types/vo'

const NOVEL_STALE_TIME = 5 * 60 * 1000

/** 将请求错误转换为 Nuxt 错误对象，走框架的错误序列化与信息提取。
 * @param error - 原始请求错误
 */
function toQueryError(error: unknown) {
  return createError({
    statusCode: getErrorStatusCode(error) ?? 500,
    message: getErrorMessage(error, '请求失败')
  })
}

/** 请求接口并将失败错误转换为 Nuxt 错误对象。
 * @param url - 请求地址
 * @param options - 请求选项
 */
export async function queryFetch<T>(
  url: string,
  options: { query?: Record<string, string | number> } = {}
): Promise<T> {
  try {
    return await $fetch(url, options) as T
  } catch (error) {
    throw toQueryError(error)
  }
}

/** 订阅项目 ID。
 * @param novelId - 项目 ID
 */
function useNovelId(novelId: MaybeRefOrGetter<string>) {
  return computed(() => toValue(novelId))
}

/** 订阅项目 List 查询。
 * @param novelId - 项目 ID
 * @param key - 键
 * @param url - 地址
 */
function useNovelListQuery<Dto, Vo>(
  novelId: MaybeRefOrGetter<string>,
  key: (id: string) => string[],
  url: (id: string) => string,
  map: (dto: Dto) => Vo
) {
  const id = useNovelId(novelId)
  return useQuery({
    key: () => [...key(id.value)],
    query: async () => (await queryFetch<Dto[]>(url(id.value))).map(map),
    enabled: () => Boolean(id.value),
    initialData: () => [] as Vo[],
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说列表 查询。 */
export function useNovelsQuery() {
  const novelStore = useNovelMetadataStore()
  return useQuery({
    key: queryKeys.novels,
    query: async () => {
      const novels = (await queryFetch<NovelDto[]>('/api/novels')).map(toNovelVo)
      novelStore.setList(novels)
      return novels
    },
    initialData: () => novelStore.list,
    initialDataUpdatedAt: 0,
    staleTime: NOVEL_STALE_TIME
  })
}

/** 订阅小说 查询。
 * @param novelId - 项目 ID
 */
export function useNovelQuery(novelId: MaybeRefOrGetter<string>) {
  const novelStore = useNovelMetadataStore()
  const id = useNovelId(novelId)
  return useQuery({
    key: () => [...queryKeys.novel(id.value)],
    query: async () => {
      const novel = toNovelVo(await queryFetch<NovelDto>(`/api/novels/${id.value}`))
      novelStore.upsert(novel)
      return novel
    },
    enabled: () => Boolean(id.value),
    initialData: () => novelStore.getNovel(id.value),
    initialDataUpdatedAt: 0,
    staleTime: NOVEL_STALE_TIME
  })
}

/** 订阅dashboard 查询。 */
export function useDashboardQuery() {
  const novelStore = useNovelMetadataStore()
  return useQuery({
    key: queryKeys.dashboard,
    query: async () => {
      const dashboard = toDashboardVo(await queryFetch<DashboardDto>('/api/dashboard'))
      novelStore.upsertMany(dashboard.novels)
      return dashboard
    },
    initialData: () => ({
      novels: novelStore.list,
      pendingApprovals: [],
      pendingApprovalCount: 0,
      activeTasks: [],
      runningTaskCount: 0,
      queuedTaskCount: 0,
      nodeCount: 0,
      nodeNovelCount: 0
    }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅章节选项查询，按关键词远程搜索并限制返回数量。
 * @param novelId - 项目 ID
 * @param query - 标题关键词
 * @param enabled - 是否启用查询
 */
export function useChapterOptionsQuery(
  novelId: MaybeRefOrGetter<string>,
  query: MaybeRefOrGetter<string>,
  enabled?: MaybeRefOrGetter<boolean>
) {
  const id = useNovelId(novelId)
  const keyword = computed(() => toValue(query).trim())
  return useQuery({
    key: () => queryKeys.chapterOptions(id.value, keyword.value),
    query: async () => (await queryFetch<ChapterOptionDto[]>(`/api/novels/${id.value}/chapters/options`, {
      query: { query: keyword.value, limit: DEFAULT_CHAPTER_OPTION_LIMIT }
    })).map(toChapterOptionVo),
    enabled: () => Boolean(id.value) && (enabled === undefined || toValue(enabled)),
    initialData: () => [] as ChapterOptionVo[],
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说 章节列表 查询。
 * @param novelId - 项目 ID
 */
export function useNovelChaptersQuery(novelId: MaybeRefOrGetter<string>) {
  return useNovelListQuery<ChapterDto, ChapterVo>(novelId, queryKeys.chapters, id => `/api/novels/${id}/chapters`, toChapterVo)
}

/** 订阅小说 章节 Stats 查询。
 * @param novelId - 项目 ID
 */
export function useNovelChapterStatsQuery(novelId: MaybeRefOrGetter<string>) {
  const id = useNovelId(novelId)
  return useQuery({
    key: () => queryKeys.chapterStats(id.value),
    query: async () => toChapterStatsVo(await queryFetch<ChapterStatsDto>(`/api/novels/${id.value}/chapters/stats`)),
    enabled: () => Boolean(id.value),
    initialData: () => ({ total: 0, volumes: [] as ChapterStatsVo['volumes'] }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说 Continue 章节 查询。
 * @param novelId - 项目 ID
 */
export function useNovelContinueChapterQuery(novelId: MaybeRefOrGetter<string>) {
  const id = useNovelId(novelId)
  return useQuery({
    key: () => queryKeys.continueChapter(id.value),
    query: async () => {
      const chapter = await queryFetch<ChapterSummaryDto | null>(`/api/novels/${id.value}/chapters/continue`)
      return chapter ? toChapterSummaryVo(chapter) : null
    },
    enabled: () => Boolean(id.value),
    initialData: () => null,
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说 校验 规则列表 查询。
 * @param novelId - 项目 ID
 */
export function useNovelValidationRulesQuery(novelId: MaybeRefOrGetter<string>) {
  return useNovelListQuery<ValidationRuleDto, ValidationRuleVo>(
    novelId,
    queryKeys.validationRules,
    id => `/api/novels/${id}/rules`,
    toValidationRuleVo
  )
}

/** 订阅小说 工具集配置 查询。
 * @param novelId - 项目 ID
 */
export function useNovelToolsetsQuery(novelId: MaybeRefOrGetter<string>) {
  const id = useNovelId(novelId)
  return useQuery({
    key: () => queryKeys.toolsets(id.value),
    query: async () => toNovelToolsetsVo(await queryFetch<NovelToolsetsDto>(`/api/novels/${id.value}/toolsets`)),
    enabled: () => Boolean(id.value),
    initialData: (): NovelToolsetsVo => ({ novelId: id.value, groups: [] }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅章节 查询。
 * @param novelId - 项目 ID
 * @param chapterId - 章节 ID
 */
export function useChapterQuery(novelId: MaybeRefOrGetter<string>, chapterId: MaybeRefOrGetter<string>) {
  const targetNovelId = computed(() => toValue(novelId))
  const id = computed(() => toValue(chapterId))
  return useQuery({
    key: () => queryKeys.chapter(id.value),
    query: async () => toChapterVo(await queryFetch<ChapterDto>(`/api/novels/${targetNovelId.value}/chapters/${id.value}`)),
    enabled: () => Boolean(targetNovelId.value && id.value)
  })
}

/** 订阅章节 关系集合 查询。
 * @param novelId - 项目 ID
 * @param chapterId - 章节 ID
 */
export function useChapterRelationsQuery(novelId: MaybeRefOrGetter<string>, chapterId: MaybeRefOrGetter<string>) {
  const targetNovelId = computed(() => toValue(novelId))
  const id = computed(() => toValue(chapterId))
  return useQuery({
    key: () => queryKeys.chapterRelations(id.value),
    query: async () => toChapterRelationsVo(await queryFetch<ChapterRelationsDto>(`/api/novels/${targetNovelId.value}/chapters/${id.value}/relations`)),
    enabled: () => Boolean(targetNovelId.value && id.value),
    initialData: (): ChapterRelationsVo => ({
      chapterId: id.value,
      nodeRelations: [],
      previousChapterIds: [],
      ruleRelations: []
    }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅章节 前文 Candidates 查询。
 * @param novelId - 项目 ID
 * @param chapterId - 章节 ID
 */
export function useChapterPreviousCandidatesQuery(novelId: MaybeRefOrGetter<string>, chapterId: MaybeRefOrGetter<string>) {
  const targetNovelId = computed(() => toValue(novelId))
  const id = computed(() => toValue(chapterId))
  return useQuery({
    key: () => queryKeys.chapterPreviousCandidates(id.value),
    query: async () => (await queryFetch<ChapterPreviousCandidateDto[]>(`/api/novels/${targetNovelId.value}/chapters/${id.value}/previous-candidates`))
      .map(toChapterPreviousCandidateVo),
    enabled: () => Boolean(targetNovelId.value && id.value),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说 节点列表 查询。
 * @param novelId - 项目 ID
 */
export function useNovelNodesQuery(novelId: MaybeRefOrGetter<string>) {
  return useNovelListQuery<CanonNodeDto, CanonNodeVo>(novelId, queryKeys.nodes, id => `/api/novels/${id}/nodes`, toCanonNodeVo)
}

/** 订阅小说 节点 类型列表 查询。
 * @param novelId - 项目 ID
 */
export function useNovelNodeTypesQuery(novelId: MaybeRefOrGetter<string>) {
  return useNovelListQuery<NodeTypeDto, NodeTypeVo>(novelId, queryKeys.nodeTypes, id => `/api/novels/${id}/node-types`, toNodeTypeVo)
}

/** 订阅小说 层级列表 查询。
 * @param novelId - 项目 ID
 */
export function useNovelLevelsQuery(novelId: MaybeRefOrGetter<string>) {
  return useNovelListQuery<LevelDto, LevelVo>(novelId, queryKeys.levels, id => `/api/novels/${id}/levels`, toLevelVo)
}

/** 订阅小说 审批列表 查询。
 * @param novelId - 项目 ID
 */
export function useNovelApprovalsQuery(novelId: MaybeRefOrGetter<string>) {
  return useNovelListQuery<ApprovalDto, ApprovalVo>(novelId, queryKeys.approvals, id => `/api/novels/${id}/approvals`, toApprovalVo)
}

/** 订阅小说 任务列表 查询。
 * @param novelId - 项目 ID
 */
export function useNovelTasksQuery(novelId: MaybeRefOrGetter<string>) {
  return useNovelListQuery<TaskDto, TaskVo>(novelId, queryKeys.tasks, id => `/api/novels/${id}/tasks`, toTaskVo)
}

/** 订阅小说 工单列表 查询。
 * @param novelId - 项目 ID
 */
export function useNovelGoalsQuery(novelId: MaybeRefOrGetter<string>) {
  const id = useNovelId(novelId)
  return useQuery({
    key: () => queryKeys.goals(id.value),
    query: async () => toGoalsVo(await queryFetch<GoalsDto>(`/api/novels/${id.value}/goals`)),
    enabled: () => Boolean(id.value),
    initialData: () => ({ goals: [] as GoalVo[], currentGoalId: null }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅任务与审批队列查询；作品 ID 为空时读取全部作品。
 * @param novelId - 可选作品 ID
 */
export function useQueuesQuery(novelId?: MaybeRefOrGetter<string | undefined>) {
  const id = computed(() => novelId === undefined ? undefined : toValue(novelId))
  return useQuery({
    key: () => queryKeys.queues(id.value),
    query: async () => toQueueOverviewVo(await queryFetch<QueueOverviewDto>(
      id.value ? `/api/novels/${id.value}/queues` : '/api/queues',
      { query: { limit: MAX_QUEUE_LIMIT } }
    )),
    initialData: (): QueueOverviewVo => ({
      goals: { items: [], total: 0, statusCounts: {} },
      tasks: { items: [], total: 0, statusCounts: {} },
      checkerApprovals: { items: [], total: 0, statusCounts: {} },
      userApprovals: { items: [], total: 0, statusCounts: {} }
    }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅模型池列表 查询，可按角色过滤。
 * @param role - 可选角色
 */
export function useModelPoolQuery(role?: MaybeRefOrGetter<AgentIdentity | undefined>) {
  const roleRef = computed(() => toValue(role))
  return useQuery({
    key: () => [...queryKeys.modelPool(roleRef.value)],
    query: async () => (await queryFetch<ModelPoolEntryDto[]>('/api/model-pool', {
      query: roleRef.value ? { role: roleRef.value } : undefined
    })).map(toModelPoolEntryVo),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

/** 订阅工作台全局设置 查询。 */
export function useWorkspaceSettingsQuery() {
  return useQuery({
    key: queryKeys.settings,
    query: async () => toWorkspaceSettingsVo(await queryFetch<WorkspaceSettingsDto>('/api/settings')),
    initialData: () => ({ ...DEFAULT_WORKSPACE_SETTINGS }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅供应方列表 查询。 */
export function useProvidersQuery() {
  return useQuery({
    key: queryKeys.providers,
    query: async () => (await queryFetch<ProviderDto[]>('/api/providers')).map(toProviderVo),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

/** 订阅模型列表 查询。 */
export function useModelsQuery() {
  return useQuery({
    key: queryKeys.models,
    query: async () => (await queryFetch<ModelInfoDto[]>('/api/models')).map(toModelInfoVo),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

/** 订阅call Logs 查询。 */
export function useCallLogsQuery() {
  return useQuery({
    key: queryKeys.callLogs,
    query: async () => (await queryFetch<CallLogDto[]>('/api/call-logs')).map(toCallLogVo),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

const EMPTY_EMBEDDING_STATUS: EmbeddingIndexStatusVo = {
  configured: false,
  reason: null,
  modelId: null,
  modelName: null,
  providerName: null,
  dimensions: 1024,
  chunks: 0,
  chapters: 0,
  nodes: 0,
  lastIndexedAt: null,
  lastIndexedAtLabel: null
}

/** 订阅向量 状态 查询。
 * @param novelId - 项目 ID
 */
export function useEmbeddingStatusQuery(novelId: MaybeRefOrGetter<string>) {
  const id = useNovelId(novelId)
  return useQuery({
    key: () => [...queryKeys.embeddings(id.value)],
    query: async () => toEmbeddingIndexStatusVo(await queryFetch<EmbeddingIndexStatusDto>(`/api/novels/${id.value}/embeddings`)),
    enabled: () => Boolean(id.value),
    initialData: () => ({ ...EMPTY_EMBEDDING_STATUS }),
    initialDataUpdatedAt: 0
  })
}
