/** 集中定义查询缓存键。 */
/** 查询 键列表。 */
export const queryKeys = {
  novels: () => ['novels'],
  novel: (id: string) => ['novel', id],
  dashboard: () => ['dashboard'],
  chapters: (id: string) => ['novel', id, 'chapters'],
  chapterStats: (id: string) => ['novel', id, 'chapter-stats'],
  chapterPages: (id: string, volumeId?: string) => volumeId
    ? ['novel', id, 'chapter-pages', volumeId]
    : ['novel', id, 'chapter-pages'],
  chapterOptions: (id: string, query = '') => ['novel', id, 'chapter-options', query],
  continueChapter: (id: string) => ['novel', id, 'chapter-continue'],
  validationRules: (id: string) => ['novel', id, 'validation-rules'],
  toolsets: (id: string) => ['novel', id, 'toolsets'],
  chapter: (id: string) => ['chapter', id],
  chapterRelations: (id: string) => ['chapter', id, 'relations'],
  chapterPreviousCandidates: (id: string) => ['chapter', id, 'previous-candidates'],
  nodes: (id: string) => ['novel', id, 'nodes'],
  nodeTypes: (id: string) => ['novel', id, 'node-types'],
  levels: (id: string) => ['novel', id, 'levels'],
  approvals: (id: string) => ['novel', id, 'approvals'],
  tasks: (id: string) => ['novel', id, 'tasks'],
  goals: (id: string) => ['novel', id, 'goals'],
  queues: (id?: string) => id ? ['novel', id, 'queues'] : ['queues'],
  modelPool: (role?: 'planner' | 'worker' | 'checker') => role ? ['model-pool', role] : ['model-pool'],
  providers: () => ['providers'],
  models: () => ['models'],
  settings: () => ['settings'],
  callLogs: () => ['call-logs'],
  embeddings: (id: string) => ['novel', id, 'embeddings']
}
