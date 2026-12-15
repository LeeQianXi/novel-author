import type {
  Approval,
  CanonNode,
  Chapter,
  CoverKey,
  NodeType,
  NodeTypeField,
  Project,
  RoleBinding,
  SemanticColor
} from '../../app/types/studio'
import { countWords } from '../../app/utils/studio'
import { createStudioSeed, DEFAULT_NODE_TYPE_SLUGS, makeLevels, makeNodeTypes, roleSeed } from './seed'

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

function nodeTypesOf(projectId: string) {
  return state.nodeTypes
    .filter(type => type.projectId === projectId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
}

export function createProject(input: { title: string, genre: string, premise: string, targetWords: number }): Project {
  const covers: CoverKey[] = ['amber', 'jade', 'indigo', 'rose']
  const project: Project = {
    id: `p-${Date.now()}`,
    title: input.title.trim(),
    genre: input.genre,
    premise: input.premise.trim(),
    status: 'draft',
    cover: covers[state.projects.length % covers.length] ?? 'amber',
    targetWords: input.targetWords,
    wordCount: 0,
    chapterCount: 0,
    updatedAt: '刚刚',
    volumes: ['第一卷 未命名']
  }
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

export function addChapter(projectId: string): Chapter {
  const project = getProject(projectId)
  const chapter: Chapter = {
    id: `ch-${Date.now()}`,
    projectId,
    volume: project?.volumes[project.volumes.length - 1] ?? '未命名卷',
    title: '未命名章节',
    status: 'draft',
    words: 0,
    updatedAt: '刚刚',
    summary: '尚未填写摘要',
    content: ''
  }
  state.chapters.push(chapter)
  if (project) {
    project.chapterCount += 1
    project.updatedAt = '刚刚'
  }
  return chapter
}

export function updateChapter(chapterId: string, patch: { title?: string, content?: string }): Chapter | null {
  const chapter = state.chapters.find(item => item.id === chapterId)
  if (!chapter) {
    return null
  }
  if (patch.title !== undefined) {
    chapter.title = patch.title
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

export function decideApproval(id: string, decision: Approval['status']): boolean {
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
  icon?: string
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
  return true
}
