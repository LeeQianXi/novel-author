/** 跨层共享的非枚举常量。 */
import type { ToolsetKey } from './types/enums.ts'

/** 向量维度（BGE-M3）。 */
export const EMBEDDING_DIMENSIONS = 1024

/** 新建作品与工作台设置的默认题材。 */
export const DEFAULT_NOVEL_GENRE = '东方悬疑'

/** 题材字段长度上限，与数据库 varchar(50) 保持一致。 */
export const NOVEL_GENRE_MAX_LENGTH = 50

/** 队列接口默认返回条数（折叠展示阈值）。 */
export const DEFAULT_QUEUE_LIMIT = 5

/** 队列接口单次返回条数上限。 */
export const MAX_QUEUE_LIMIT = 50

/** 章节选项默认返回条数。 */
export const DEFAULT_CHAPTER_OPTION_LIMIT = 20

/** 章节选项单次返回条数上限。 */
export const MAX_CHAPTER_OPTION_LIMIT = 50

/** 工具集分组定义。 */
export interface ToolsetGroupDefinition {
  /** 分组键。 */
  key: ToolsetKey
  /** 分组名称。 */
  title: string
  /** 分组说明。 */
  description: string
  /** 分组图标。 */
  icon: string
}

/** 工具集分组元数据；用于动作目录与作品级开关配置页。 */
export const TOOLSET_GROUP_DEFINITIONS: readonly ToolsetGroupDefinition[] = [
  {
    key: 'goal_planning',
    title: '目标规划',
    description: '规划者读取当前目标、把目标拆解为任务、查看目标下任务并提交规划摘要。',
    icon: 'i-lucide-list-plus'
  },
  {
    key: 'task_workflow',
    title: '任务执行',
    description: '读取任务资料与章节、保存章节草稿、更新章节摘要并提交任务总结。',
    icon: 'i-lucide-pen-line'
  },
  {
    key: 'approval_review',
    title: '审批检查',
    description: '检查者提交当前审批的检查结论。',
    icon: 'i-lucide-shield-check'
  },
  {
    key: 'novel_read',
    title: '资料读取',
    description: '读取作品概览、卷与章节、章节前文与关联资料、节点类型、层级和校验规则。',
    icon: 'i-lucide-book-open-text'
  },
  {
    key: 'node_write',
    title: '节点写入',
    description: '按节点类型的字段定义新建或更新世界观节点，写入后刷新节点语义索引。',
    icon: 'i-lucide-shapes'
  },
  {
    key: 'node_type_write',
    title: '节点类型管理',
    description: '创建、编辑或删除当前作品的节点类型与字段定义；删除前需确保类型下没有节点。',
    icon: 'i-lucide-blocks'
  },
  {
    key: 'novel_search',
    title: '语义检索',
    description: '按语义检索当前作品的章节与世界观节点片段。',
    icon: 'i-lucide-search'
  }
]
