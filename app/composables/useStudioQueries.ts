/** 封装工作台各页面的服务端数据查询。 */
import type { MaybeRefOrGetter } from 'vue'
import { computed, toValue } from 'vue'
import type {
  Approval,
  CallLog,
  CanonNode,
  Chapter,
  ChapterPreviousCandidate,
  ChapterRelations,
  ChapterStats,
  ChapterSummary,
  DashboardData,
  EmbeddingIndexStatus,
  Goal,
  GoalsData,
  Level,
  ModelInfo,
  NodeType,
  Project,
  Provider,
  RoleBinding,
  Task,
  ValidationRule
} from '~/types/studio'
import type {
  SchedulingConversation,
  SchedulingGraph,
  SchedulingMemberDetail,
  SchedulingSharedData
} from '~/types/scheduling'
import { useNovelMetadataStore } from '~/stores/novels'
import { queryKeys } from '~/utils/queryKeys'

const NOVEL_STALE_TIME = 5 * 60 * 1000

/** 订阅项目 ID。
 * @param projectId - 项目 ID
 */
function useProjectId(projectId: MaybeRefOrGetter<string>) {
  return computed(() => toValue(projectId))
}

/** 订阅项目 List 查询。
 * @param projectId - 项目 ID
 * @param key - 键
 * @param url - 地址
 */
function useProjectListQuery<T>(
  projectId: MaybeRefOrGetter<string>,
  key: (id: string) => string[],
  url: (id: string) => string
) {
  const id = useProjectId(projectId)
  return useQuery({
    key: () => [...key(id.value)],
    query: () => $fetch<T[]>(url(id.value)),
    enabled: () => Boolean(id.value),
    initialData: () => [] as T[],
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说列表 查询。 */
export function useNovelsQuery() {
  const novelStore = useNovelMetadataStore()
  return useQuery({
    key: queryKeys.novels,
    query: async () => {
      const novels = await $fetch<Project[]>('/api/novels')
      novelStore.setList(novels)
      return novels
    },
    initialData: () => novelStore.list,
    initialDataUpdatedAt: 0,
    staleTime: NOVEL_STALE_TIME
  })
}

/** 订阅小说 查询。
 * @param projectId - 项目 ID
 */
export function useNovelQuery(projectId: MaybeRefOrGetter<string>) {
  const novelStore = useNovelMetadataStore()
  const id = useProjectId(projectId)
  return useQuery({
    key: () => [...queryKeys.novel(id.value)],
    query: async () => {
      const novel = await $fetch<Project>(`/api/novels/${id.value}`)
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
      const dashboard = await $fetch<DashboardData>('/api/dashboard')
      novelStore.upsertMany(dashboard.novels)
      return dashboard
    },
    initialData: () => ({
      novels: novelStore.list,
      pendingApprovals: [],
      activeTasks: [],
      runningTaskCount: 0,
      queuedTaskCount: 0,
      nodeCount: 0,
      nodeNovelCount: 0
    }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说 章节列表 查询。
 * @param projectId - 项目 ID
 */
export function useNovelChaptersQuery(projectId: MaybeRefOrGetter<string>) {
  return useProjectListQuery<Chapter>(projectId, queryKeys.chapters, id => `/api/novels/${id}/chapters`)
}

/** 订阅小说 章节 Stats 查询。
 * @param projectId - 项目 ID
 */
export function useNovelChapterStatsQuery(projectId: MaybeRefOrGetter<string>) {
  const id = useProjectId(projectId)
  return useQuery({
    key: () => queryKeys.chapterStats(id.value),
    query: () => $fetch<ChapterStats>(`/api/novels/${id.value}/chapters/stats`),
    enabled: () => Boolean(id.value),
    initialData: () => ({ total: 0, volumes: [] }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说 Continue 章节 查询。
 * @param projectId - 项目 ID
 */
export function useNovelContinueChapterQuery(projectId: MaybeRefOrGetter<string>) {
  const id = useProjectId(projectId)
  return useQuery({
    key: () => queryKeys.continueChapter(id.value),
    query: () => $fetch<ChapterSummary | null>(`/api/novels/${id.value}/chapters/continue`),
    enabled: () => Boolean(id.value),
    initialData: () => null,
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说 校验 规则列表 查询。
 * @param projectId - 项目 ID
 */
export function useNovelValidationRulesQuery(projectId: MaybeRefOrGetter<string>) {
  return useProjectListQuery<ValidationRule>(
    projectId,
    queryKeys.validationRules,
    id => `/api/novels/${id}/rules`
  )
}

/** 订阅章节 查询。
 * @param chapterId - 章节 ID
 */
export function useChapterQuery(chapterId: MaybeRefOrGetter<string>) {
  const id = computed(() => toValue(chapterId))
  return useQuery({
    key: () => queryKeys.chapter(id.value),
    query: () => $fetch<Chapter>(`/api/chapters/${id.value}`),
    enabled: () => Boolean(id.value)
  })
}

/** 订阅章节 关系集合 查询。
 * @param chapterId - 章节 ID
 */
export function useChapterRelationsQuery(chapterId: MaybeRefOrGetter<string>) {
  const id = computed(() => toValue(chapterId))
  return useQuery({
    key: () => queryKeys.chapterRelations(id.value),
    query: () => $fetch<ChapterRelations>(`/api/chapters/${id.value}/relations`),
    enabled: () => Boolean(id.value),
    initialData: () => ({
      chapterId: id.value,
      nodeRelations: [],
      previousChapterIds: [],
      ruleRelations: []
    }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅章节 前文 Candidates 查询。
 * @param chapterId - 章节 ID
 */
export function useChapterPreviousCandidatesQuery(chapterId: MaybeRefOrGetter<string>) {
  const id = computed(() => toValue(chapterId))
  return useQuery({
    key: () => queryKeys.chapterPreviousCandidates(id.value),
    query: () => $fetch<ChapterPreviousCandidate[]>(`/api/chapters/${id.value}/previous-candidates`),
    enabled: () => Boolean(id.value),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

/** 订阅小说 节点列表 查询。
 * @param projectId - 项目 ID
 */
export function useNovelNodesQuery(projectId: MaybeRefOrGetter<string>) {
  return useProjectListQuery<CanonNode>(projectId, queryKeys.nodes, id => `/api/novels/${id}/nodes`)
}

/** 订阅小说 节点 类型列表 查询。
 * @param projectId - 项目 ID
 */
export function useNovelNodeTypesQuery(projectId: MaybeRefOrGetter<string>) {
  return useProjectListQuery<NodeType>(projectId, queryKeys.nodeTypes, id => `/api/novels/${id}/node-types`)
}

/** 订阅小说 层级列表 查询。
 * @param projectId - 项目 ID
 */
export function useNovelLevelsQuery(projectId: MaybeRefOrGetter<string>) {
  return useProjectListQuery<Level>(projectId, queryKeys.levels, id => `/api/novels/${id}/levels`)
}

/** 订阅小说 审批列表 查询。
 * @param projectId - 项目 ID
 */
export function useNovelApprovalsQuery(projectId: MaybeRefOrGetter<string>) {
  return useProjectListQuery<Approval>(projectId, queryKeys.approvals, id => `/api/novels/${id}/approvals`)
}

/** 订阅小说 任务列表 查询。
 * @param projectId - 项目 ID
 */
export function useNovelTasksQuery(projectId: MaybeRefOrGetter<string>) {
  return useProjectListQuery<Task>(projectId, queryKeys.tasks, id => `/api/novels/${id}/tasks`)
}

/** 订阅小说 工单列表 查询。
 * @param projectId - 项目 ID
 */
export function useNovelGoalsQuery(projectId: MaybeRefOrGetter<string>) {
  const id = useProjectId(projectId)
  return useQuery({
    key: () => queryKeys.goals(id.value),
    query: () => $fetch<GoalsData>(`/api/novels/${id.value}/goals`),
    enabled: () => Boolean(id.value),
    initialData: () => ({ goals: [] as Goal[], currentGoalId: null }),
    initialDataUpdatedAt: 0
  })
}

const EMPTY_SCHEDULING_GRAPH: SchedulingGraph = {
  projectId: '',
  leaderId: '',
  members: [],
  edges: [],
  updatedAt: '',
  mode: 'database'
}

/** 订阅调度 查询。
 * @param projectId - 项目 ID
 */
export function useSchedulingQuery(projectId: MaybeRefOrGetter<string>) {
  const id = useProjectId(projectId)
  return useQuery({
    key: () => queryKeys.scheduling(id.value),
    query: () => $fetch<SchedulingGraph>(`/api/novels/${id.value}/scheduling`),
    enabled: () => Boolean(id.value),
    initialData: () => ({ ...EMPTY_SCHEDULING_GRAPH }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅调度 成员 查询。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 */
export function useSchedulingMemberQuery(
  projectId: MaybeRefOrGetter<string>,
  memberId: MaybeRefOrGetter<string>
) {
  const id = useProjectId(projectId)
  const member = computed(() => toValue(memberId))
  return useQuery({
    key: () => queryKeys.schedulingMember(id.value, member.value),
    query: () => $fetch<SchedulingMemberDetail>(
      `/api/novels/${id.value}/scheduling/${member.value}`
    ),
    enabled: () => Boolean(id.value && member.value),
    initialData: () => undefined,
    initialDataUpdatedAt: 0
  })
}

const EMPTY_SCHEDULING_CONVERSATION: SchedulingConversation = {
  taskId: null,
  taskTitle: null,
  goalId: null,
  messages: []
}

/** 订阅调度 Conversation 查询。
 * @param projectId - 项目 ID
 * @param memberId - 成员 ID
 */
export function useSchedulingConversationQuery(
  projectId: MaybeRefOrGetter<string>,
  memberId: MaybeRefOrGetter<string>
) {
  const id = useProjectId(projectId)
  const member = computed(() => toValue(memberId))
  return useQuery({
    key: () => queryKeys.schedulingConversation(id.value, member.value),
    query: () => $fetch<SchedulingConversation>(
      `/api/novels/${id.value}/scheduling/${member.value}/conversation`
    ),
    enabled: () => Boolean(id.value && member.value),
    initialData: () => ({ ...EMPTY_SCHEDULING_CONVERSATION }),
    initialDataUpdatedAt: 0
  })
}

const EMPTY_SCHEDULING_SHARED: SchedulingSharedData = {
  projectId: '',
  title: '',
  genre: null,
  status: 'draft',
  premise: null,
  targetWords: 0,
  wordCount: 0,
  chapterCount: 0,
  volumeCount: 0,
  nodeCount: 0,
  nodeTypeCount: 0,
  levelCount: 0,
  validationRuleCount: 0
}

/** 订阅调度 Shared 查询。
 * @param projectId - 项目 ID
 */
export function useSchedulingSharedQuery(projectId: MaybeRefOrGetter<string>) {
  const id = useProjectId(projectId)
  return useQuery({
    key: () => queryKeys.schedulingShared(id.value),
    query: () => $fetch<SchedulingSharedData>(`/api/novels/${id.value}/scheduling-shared`),
    enabled: () => Boolean(id.value),
    initialData: () => ({ ...EMPTY_SCHEDULING_SHARED }),
    initialDataUpdatedAt: 0
  })
}

/** 订阅供应方列表 查询。 */
export function useProvidersQuery() {
  return useQuery({
    key: queryKeys.providers,
    query: () => $fetch<Provider[]>('/api/providers'),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

/** 订阅模型列表 查询。 */
export function useModelsQuery() {
  return useQuery({
    key: queryKeys.models,
    query: () => $fetch<ModelInfo[]>('/api/models'),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

/** 订阅角色 绑定列表 查询。 */
export function useRoleBindingsQuery() {
  return useQuery({
    key: queryKeys.roleBindings,
    query: () => $fetch<RoleBinding[]>('/api/role-bindings'),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

/** 订阅call Logs 查询。 */
export function useCallLogsQuery() {
  return useQuery({
    key: queryKeys.callLogs,
    query: () => $fetch<CallLog[]>('/api/call-logs'),
    initialData: () => [],
    initialDataUpdatedAt: 0
  })
}

const EMPTY_EMBEDDING_STATUS: EmbeddingIndexStatus = {
  configured: false,
  reason: null,
  modelId: null,
  modelName: null,
  providerName: null,
  dimensions: 1024,
  chunks: 0,
  chapters: 0,
  nodes: 0,
  lastIndexedAt: null
}

/** 订阅向量 状态 查询。
 * @param projectId - 项目 ID
 */
export function useEmbeddingStatusQuery(projectId: MaybeRefOrGetter<string>) {
  const id = useProjectId(projectId)
  return useQuery({
    key: () => [...queryKeys.embeddings(id.value)],
    query: () => $fetch<EmbeddingIndexStatus>(`/api/novels/${id.value}/embeddings`),
    enabled: () => Boolean(id.value),
    initialData: () => ({ ...EMPTY_EMBEDDING_STATUS }),
    initialDataUpdatedAt: 0
  })
}
