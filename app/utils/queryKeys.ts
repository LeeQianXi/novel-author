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
  continueChapter: (id: string) => ['novel', id, 'chapter-continue'],
  validationRules: (id: string) => ['novel', id, 'validation-rules'],
  chapter: (id: string) => ['chapter', id],
  chapterRelations: (id: string) => ['chapter', id, 'relations'],
  chapterPreviousCandidates: (id: string) => ['chapter', id, 'previous-candidates'],
  nodes: (id: string) => ['novel', id, 'nodes'],
  nodeTypes: (id: string) => ['novel', id, 'node-types'],
  levels: (id: string) => ['novel', id, 'levels'],
  approvals: (id: string) => ['novel', id, 'approvals'],
  tasks: (id: string) => ['novel', id, 'tasks'],
  goals: (id: string) => ['novel', id, 'goals'],
  scheduling: (id: string) => ['novel', id, 'scheduling'],
  schedulingMember: (id: string, memberId: string) => ['novel', id, 'scheduling', memberId],
  schedulingConversation: (id: string, memberId: string) => ['novel', id, 'scheduling', memberId, 'conversation'],
  schedulingShared: (id: string) => ['novel', id, 'scheduling-shared'],
  roleBindings: () => ['role-bindings'],
  providers: () => ['providers'],
  models: () => ['models'],
  callLogs: () => ['call-logs'],
  embeddings: (id: string) => ['novel', id, 'embeddings']
}
