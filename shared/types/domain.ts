/** 跨层共享的领域值对象类型。 */
import type { NodeFieldType } from './enums'

/** 节点类型字段定义。 */
export interface NodeTypeField {
  key: string
  label: string
  type: NodeFieldType
  required: boolean
  default?: unknown
  options?: string[]
  description?: string
}

/** 审批差异等场景使用的键值对。 */
export interface NodeField {
  label: string
  value: string
}
