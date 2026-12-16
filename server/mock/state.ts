import type {
  CanonNode,
  Chapter,
  ChapterNodeRelation,
  ChapterPage,
  ChapterPreviousCandidate,
  ChapterRelations,
  ChapterStats,
  ChapterSummary,
  ApprovalDecision,
  ChapterOrderPosition,
  Level,
  NodeType,
  NodeTypeField,
  NodeTypeIcon,
  Project,
  ProjectGenre,
  RoleBinding,
  SemanticColor,
  ValidationRule,
  ValidationRuleSeverity,
  Volume
} from '../../app/types/studio'
import { COVER_KEYS } from '../../app/types/enums'
import { countWords } from '../../app/utils/studio'
import { createStudioSeed, DEFAULT_NODE_TYPE_SLUGS, makeLevels, makeNodeTypes, makeVolumes, roleSeed } from './seed'

let state = createStudioSeed()

export function getStudioState() {
  return state
}

export function resetStudioState() {
  state = createStudioSeed()
}

function getProject(projectId: string) {
  return state.projects.find(project => project.id === projectId)
}

function orderedProjectChapters(projectId: string) {
  const project = getProject(projectId)
  if (!project) {
    return []
  }
  const projectChapters = state.chapters.filter(chapter => chapter.projectId === projectId)
  return project.volumes.flatMap(volume =>
    projectChapters.filter(chapter => chapter.volume === volume.title)
  )
}

function nodeTypesOf(projectId: string) {
  return state.nodeTypes
    .filter(type => type.projectId === projectId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
}

export function createProject(input: { title: string, genre: ProjectGenre, premise: string, targetWords: number }): Project {
  const project: Project = {
    id: `p-${Date.now()}`,
    title: input.title.trim(),
    genre: input.genre,
    premise: input.premise.trim(),
    status: 'draft',
    cover: COVER_KEYS[state.projects.length % COVER_KEYS.length] ?? 'amber',
    targetWords: input.targetWords,
    wordCount: 0,
    chapterCount: 0,
    updatedAt: '刚刚',
    volumes: []
  }
  project.volumes = makeVolumes(project.id, [{ title: '未命名' }])
  state.projects.unshift(project)
  state.nodeTypes.push(...makeNodeTypes(project.id, DEFAULT_NODE_TYPE_SLUGS))
  state.levels.push(...makeLevels(project.id))
  roleSeed.forEach((seed, index) => {
    state.roleBindings.push({
      id: `rb-${project.id}-${index + 1}`,
      projectId: project.id,
      ...seed
    })
  })
  return project
}

export function updateProject(
  projectId: string,
  patch: Partial<Pick<Project, 'title' | 'genre' | 'premise' | 'status' | 'cover' | 'targetWords'>>
): Project | null {
  const project = getProject(projectId)
  if (!project) {
    return null
  }
  Object.assign(project, patch)
  project.updatedAt = '刚刚'
  return project
}

export function syncProjectVolumes(projectId: string, volumes: Volume[]): Project | null {
  const project = getProject(projectId)
  if (!project) {
    return null
  }

  const renamedVolumes = new Map<string, string>()
  for (const current of project.volumes) {
    const next = volumes.find(volume => volume.id === current.id)
    if (next && next.title !== current.title) {
      renamedVolumes.set(current.title, next.title)
    }
  }

  for (const chapter of state.chapters) {
    if (chapter.projectId !== projectId) {
      continue
    }
    const renamed = renamedVolumes.get(chapter.volume)
    if (renamed) {
      chapter.volume = renamed
    }
  }

  project.volumes = volumes
  project.updatedAt = '刚刚'
  return project
}

export function addLevel(input: {
  projectId: string
  name: string
  level: number
  description?: string | null
}): Level {
  const level: Level = {
    id: `l-${Date.now()}-${state.levels.length + 1}`,
    projectId: input.projectId,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    level: input.level
  }
  state.levels.push(level)
  return level
}

export function updateLevel(
  levelId: string,
  patch: Partial<Pick<Level, 'name' | 'description' | 'level'>>
): Level | null {
  const level = state.levels.find(item => item.id === levelId)
  if (!level) {
    return null
  }
  Object.assign(level, patch)
  return level
}

export function migrateLevelNodes(fromLevelId: string, toLevelId: string): number | null {
  const fromLevel = state.levels.find(level => level.id === fromLevelId)
  const toLevel = state.levels.find(level => level.id === toLevelId)
  if (!fromLevel || !toLevel || fromLevel.projectId !== toLevel.projectId) {
    return null
  }
  let migrated = 0
  for (const node of state.nodes) {
    if (node.levelId === fromLevelId) {
      node.levelId = toLevelId
      migrated += 1
    }
  }
  return migrated
}

export function migrateVolumeChapters(fromVolumeId: string, toVolumeId: string): number | null {
  const fromProject = state.projects.find(project => project.volumes.some(volume => volume.id === fromVolumeId))
  const toProject = state.projects.find(project => project.volumes.some(volume => volume.id === toVolumeId))
  const fromVolume = fromProject?.volumes.find(volume => volume.id === fromVolumeId)
  const toVolume = toProject?.volumes.find(volume => volume.id === toVolumeId)
  if (!fromProject || !toProject || fromProject.id !== toProject.id || !fromVolume || !toVolume || fromVolume.id === toVolume.id) {
    return null
  }

  let migrated = 0
  for (const chapter of state.chapters) {
    if (chapter.projectId === fromProject.id && chapter.volume === fromVolume.title) {
      chapter.volume = toVolume.title
      migrated += 1
    }
  }
  return migrated
}

export function removeLevel(levelId: string): { level: Level, removedNodes: number } | null {
  const index = state.levels.findIndex(level => level.id === levelId)
  if (index === -1) {
    return null
  }
  const [level] = state.levels.splice(index, 1)
  const before = state.nodes.length
  state.nodes = state.nodes.filter(node => node.levelId !== levelId)
  return { level: level!, removedNodes: before - state.nodes.length }
}

export function addChapter(
  projectId: string,
  input: { volumeId?: string, title?: string } = {}
): Chapter | null {
  const project = getProject(projectId)
  if (!project) {
    return null
  }
  const volume = input.volumeId
    ? project.volumes.find(item => item.id === input.volumeId)
    : project.volumes[project.volumes.length - 1]
  if (!volume) {
    return null
  }
  const chapter: Chapter = {
    id: `ch-${Date.now()}`,
    projectId,
    volume: volume.title,
    title: input.title?.trim() || '未命名章节',
    status: 'draft',
    words: 0,
    updatedAt: '刚刚',
    summary: '尚未填写摘要',
    content: ''
  }
  state.chapters.push(chapter)
  project.chapterCount += 1
  project.updatedAt = '刚刚'
  return chapter
}

export function removeChapter(chapterId: string): boolean {
  const index = state.chapters.findIndex(item => item.id === chapterId)
  if (index === -1) {
    return false
  }
  const [chapter] = state.chapters.splice(index, 1)
  const project = chapter ? getProject(chapter.projectId) : null
  if (project) {
    project.chapterCount = Math.max(0, project.chapterCount - 1)
    project.updatedAt = '刚刚'
  }
  state.chapterRelations = state.chapterRelations.filter(item => item.chapterId !== chapterId)
  for (const relations of state.chapterRelations) {
    relations.previousChapterIds = relations.previousChapterIds.filter(id => id !== chapterId)
  }
  return true
}

export function moveChapter(chapterId: string, targetVolumeId: string): Chapter | null {
  const index = state.chapters.findIndex(item => item.id === chapterId)
  if (index === -1) {
    return null
  }
  const chapter = state.chapters[index]!
  const project = getProject(chapter.projectId)
  const target = project?.volumes.find(volume => volume.id === targetVolumeId)
  if (!project || !target) {
    return null
  }

  state.chapters.splice(index, 1)
  chapter.volume = target.title
  chapter.updatedAt = '刚刚'
  state.chapters.push(chapter)
  project.updatedAt = '刚刚'
  return chapter
}

export function moveChapterOrder(
  chapterId: string,
  targetChapterId: string,
  position: ChapterOrderPosition
): boolean {
  const fromIndex = state.chapters.findIndex(item => item.id === chapterId)
  if (fromIndex === -1 || chapterId === targetChapterId) {
    return false
  }
  const chapter = state.chapters[fromIndex]!
  const target = state.chapters.find(item => item.id === targetChapterId)
  if (!target || target.projectId !== chapter.projectId || target.volume !== chapter.volume) {
    return false
  }

  state.chapters.splice(fromIndex, 1)
  const targetIndex = state.chapters.findIndex(item => item.id === targetChapterId)
  if (targetIndex === -1) {
    state.chapters.splice(fromIndex, 0, chapter)
    return false
  }
  state.chapters.splice(position === 'before' ? targetIndex : targetIndex + 1, 0, chapter)
  return true
}

function toChapterSummary(chapter: Chapter): ChapterSummary {
  const { content: _content, ...summary } = chapter
  return summary
}

export function getChapterDetail(chapterId: string): Chapter | null {
  return state.chapters.find(item => item.id === chapterId) ?? null
}

export function getChapterPage(projectId: string, volumeId: string, page: number, pageSize: number): ChapterPage | null {
  const project = getProject(projectId)
  const volume = project?.volumes.find(item => item.id === volumeId)
  if (!project || !volume) {
    return null
  }
  const chapters = state.chapters.filter(item => item.projectId === projectId && item.volume === volume.title)
  const start = (page - 1) * pageSize
  return {
    items: chapters.slice(start, start + pageSize).map(toChapterSummary),
    total: chapters.length,
    page,
    pageSize
  }
}

export function getChapterStats(projectId: string): ChapterStats | null {
  const project = getProject(projectId)
  if (!project) {
    return null
  }
  const volumes = project.volumes.map(volume => ({
    volumeId: volume.id,
    count: state.chapters.filter(chapter => chapter.projectId === projectId && chapter.volume === volume.title).length
  }))
  return {
    total: volumes.reduce((total, volume) => total + volume.count, 0),
    volumes
  }
}

export function getContinueChapter(projectId: string): ChapterSummary | null {
  const chapters = state.chapters.filter(chapter => chapter.projectId === projectId)
  const chapter = chapters.find(item => item.status === 'draft')
    ?? chapters.find(item => item.status === 'review')
    ?? [...chapters].reverse().find(item => item.status === 'canon')
    ?? chapters[0]
  return chapter ? toChapterSummary(chapter) : null
}

export function getChapterRelations(chapterId: string): ChapterRelations | null {
  const chapter = state.chapters.find(item => item.id === chapterId)
  if (!chapter) {
    return null
  }
  const existing = state.chapterRelations.find(item => item.chapterId === chapterId)
  if (existing) {
    return {
      ...existing,
      previousChapterIds: normalizePreviousChapterIds(chapterId, existing.previousChapterIds),
      ruleRelations: existing.ruleRelations ?? []
    }
  }
  return {
    chapterId,
    nodeRelations: [],
    previousChapterIds: [],
    ruleRelations: []
  }
}

export function getPreviousChapterCandidates(chapterId: string): ChapterPreviousCandidate[] | null {
  const chapter = state.chapters.find(item => item.id === chapterId)
  if (!chapter) {
    return null
  }
  const ordered = orderedProjectChapters(chapter.projectId)
  const currentIndex = ordered.findIndex(item => item.id === chapterId)
  if (currentIndex < 0) {
    return []
  }
  return ordered
    .slice(0, currentIndex)
    .map(item => ({
      id: item.id,
      title: item.title,
      volume: item.volume,
      summary: item.summary
    }))
}

function normalizePreviousChapterIds(chapterId: string, ids: string[]) {
  const candidates = getPreviousChapterCandidates(chapterId) ?? []
  const immediatePreviousId = candidates.at(-1)?.id
  const candidateOrder = new Map(candidates.map((item, index) => [item.id, index]))
  return [...new Set(ids)]
    .filter(id => candidateOrder.has(id) && id !== immediatePreviousId)
    .sort((left, right) => (candidateOrder.get(left) ?? 0) - (candidateOrder.get(right) ?? 0))
}

export function updateChapterRelations(
  chapterId: string,
  patch: {
    nodeRelations?: ChapterNodeRelation[]
    previousChapterIds?: string[]
    ruleRelations?: Array<{
      ruleId: string
      enabled?: boolean
    }>
  }
): ChapterRelations | null {
  const chapter = state.chapters.find(item => item.id === chapterId)
  if (!chapter) {
    return null
  }
  let relations = state.chapterRelations.find(item => item.chapterId === chapterId)
  if (!relations) {
    relations = {
      chapterId,
      nodeRelations: [],
      previousChapterIds: [],
      ruleRelations: []
    }
    state.chapterRelations.push(relations)
  }
  relations.ruleRelations ??= []

  if (patch.nodeRelations) {
    const seen = new Set<string>()
    relations.nodeRelations = patch.nodeRelations.flatMap((item) => {
      const node = state.nodes.find(candidate =>
        candidate.id === item.nodeId && candidate.projectId === chapter.projectId
      )
      if (!node || seen.has(node.id)) {
        return []
      }
      seen.add(node.id)
      return [{
        nodeId: node.id,
        relation: item.relation?.trim() || '关联',
        note: item.note?.trim() ?? ''
      }]
    })
  }

  relations.previousChapterIds = normalizePreviousChapterIds(
    chapterId,
    patch.previousChapterIds ?? relations.previousChapterIds
  )

  if (patch.ruleRelations) {
    const seen = new Set<string>()
    relations.ruleRelations = patch.ruleRelations.flatMap((item) => {
      const rule = state.validationRules.find(candidate =>
        candidate.id === item.ruleId && candidate.projectId === chapter.projectId
      )
      if (!rule || seen.has(rule.id)) {
        return []
      }
      seen.add(rule.id)
      return [{ ruleId: rule.id, enabled: item.enabled ?? rule.enabled }]
    })
  }

  return relations
}

export function addValidationRule(input: {
  projectId: string
  name: string
  description?: string
  instruction: string
  severity: ValidationRuleSeverity
  enabled?: boolean
}): ValidationRule | null {
  if (!getProject(input.projectId)) {
    return null
  }
  const rule: ValidationRule = {
    id: `vr-${Date.now()}-${state.validationRules.length + 1}`,
    projectId: input.projectId,
    name: input.name.trim(),
    description: input.description?.trim() ?? '',
    instruction: input.instruction.trim(),
    severity: input.severity,
    enabled: input.enabled ?? true,
    updatedAt: '刚刚'
  }
  state.validationRules.push(rule)
  return rule
}

export function updateValidationRule(
  ruleId: string,
  patch: Partial<Pick<ValidationRule, 'name' | 'description' | 'instruction' | 'severity' | 'enabled'>>
): ValidationRule | null {
  const rule = state.validationRules.find(item => item.id === ruleId)
  if (!rule) {
    return null
  }
  if (patch.name !== undefined) {
    rule.name = patch.name.trim()
  }
  if (patch.description !== undefined) {
    rule.description = patch.description.trim()
  }
  if (patch.instruction !== undefined) {
    rule.instruction = patch.instruction.trim()
  }
  if (patch.severity !== undefined) {
    rule.severity = patch.severity
  }
  if (patch.enabled !== undefined) {
    rule.enabled = patch.enabled
  }
  rule.updatedAt = '刚刚'
  return rule
}

export function removeValidationRule(ruleId: string): boolean {
  const index = state.validationRules.findIndex(item => item.id === ruleId)
  if (index === -1) {
    return false
  }
  state.validationRules.splice(index, 1)
  for (const relations of state.chapterRelations) {
    relations.ruleRelations = (relations.ruleRelations ?? []).filter(item => item.ruleId !== ruleId)
  }
  return true
}

export function updateChapter(chapterId: string, patch: { title?: string, summary?: string, content?: string }): Chapter | null {
  const chapter = state.chapters.find(item => item.id === chapterId)
  if (!chapter) {
    return null
  }
  if (patch.title !== undefined) {
    chapter.title = patch.title
  }
  if (patch.summary !== undefined) {
    chapter.summary = patch.summary
  }
  if (patch.content !== undefined) {
    chapter.content = patch.content
    chapter.words = countWords(patch.content)
  }
  chapter.updatedAt = '刚刚'
  return chapter
}

export function submitChapter(chapterId: string) {
  const chapter = state.chapters.find(item => item.id === chapterId)
  if (!chapter) {
    return false
  }
  chapter.status = 'review'
  chapter.updatedAt = '刚刚'
  return true
}

export function decideApproval(id: string, decision: ApprovalDecision): boolean {
  const approval = state.approvals.find(item => item.id === id)
  if (!approval || approval.status !== 'pending') {
    return false
  }
  approval.status = decision
  return true
}

export function updateRoleBinding(id: string, patch: Partial<Pick<RoleBinding, 'primary' | 'backup'>>): boolean {
  const binding = state.roleBindings.find(item => item.id === id)
  if (!binding) {
    return false
  }
  Object.assign(binding, patch)
  return true
}

export function addNodeType(input: {
  projectId: string
  type: string
  name: string
  description?: string | null
  color: SemanticColor
  icon?: NodeTypeIcon
  fields?: NodeTypeField[]
  sortOrder?: number
}): NodeType {
  const nodeType: NodeType = {
    id: `${input.projectId}-type-${Date.now()}`,
    projectId: input.projectId,
    type: input.type,
    name: input.name.trim(),
    description: input.description ?? null,
    color: input.color,
    icon: input.icon ?? 'i-lucide-shapes',
    fields: input.fields ?? [],
    sortOrder: input.sortOrder ?? nodeTypesOf(input.projectId).length,
    meta: {}
  }
  state.nodeTypes.push(nodeType)
  return nodeType
}

export function updateNodeType(
  typeId: string,
  patch: Partial<Pick<NodeType, 'type' | 'name' | 'description' | 'color' | 'icon' | 'fields' | 'sortOrder' | 'meta'>>
): boolean {
  const nodeType = state.nodeTypes.find(type => type.id === typeId)
  if (!nodeType) {
    return false
  }
  Object.assign(nodeType, patch)
  return true
}

export function removeNodeType(typeId: string): boolean {
  if (state.nodes.some(node => node.nodeTypeId === typeId)) {
    return false
  }
  const index = state.nodeTypes.findIndex(type => type.id === typeId)
  if (index === -1) {
    return false
  }
  state.nodeTypes.splice(index, 1)
  return true
}

export function addNode(input: {
  projectId: string
  nodeTypeId: string
  levelId: string
  name: string
  description?: string | null
  data?: Record<string, unknown>
  meta?: Record<string, unknown>
}): CanonNode {
  const node: CanonNode = {
    id: `node-${Date.now()}`,
    projectId: input.projectId,
    nodeTypeId: input.nodeTypeId,
    levelId: input.levelId,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    data: input.data ?? {},
    meta: input.meta ?? {}
  }
  state.nodes.push(node)
  return node
}

export function updateNode(
  nodeId: string,
  patch: Partial<Pick<CanonNode, 'nodeTypeId' | 'levelId' | 'name' | 'description' | 'data' | 'meta'>>
): CanonNode | null {
  const node = state.nodes.find(item => item.id === nodeId)
  if (!node) {
    return null
  }
  Object.assign(node, patch)
  return node
}

export function removeNode(nodeId: string): boolean {
  const index = state.nodes.findIndex(node => node.id === nodeId)
  if (index === -1) {
    return false
  }
  state.nodes.splice(index, 1)
  for (const relations of state.chapterRelations) {
    relations.nodeRelations = relations.nodeRelations.filter(relation => relation.nodeId !== nodeId)
  }
  state.chapterRelations = state.chapterRelations.filter(relations =>
    relations.nodeRelations.length > 0 || relations.previousChapterIds.length > 0
  )
  return true
}
