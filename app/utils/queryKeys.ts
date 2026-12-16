export const queryKeys = {
  novels: () => ['novels'],
  novel: (id: string) => ['novel', id],
  dashboard: () => ['dashboard'],
  chapters: (id: string) => ['novel', id, 'chapters'],
  chapterStats: (id: string) => ['novel', id, 'chapter-stats'],
  chapter: (id: string) => ['chapter', id],
  nodes: (id: string) => ['novel', id, 'nodes'],
  nodeTypes: (id: string) => ['novel', id, 'node-types'],
  levels: (id: string) => ['novel', id, 'levels'],
  approvals: (id: string) => ['novel', id, 'approvals'],
  tasks: (id: string) => ['novel', id, 'tasks'],
  roleBindings: () => ['role-bindings'],
  providers: () => ['providers'],
  models: () => ['models'],
  callLogs: () => ['call-logs'],
  chapterInsights: () => ['chapter-insights']
}
