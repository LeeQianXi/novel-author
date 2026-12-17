/** 转换和展示设定节点的字段。 */
import type { CanonNode, NodeType } from '~/types/studio'
import { formatNodeFieldValue } from '~/utils/studio'

/** 节点 字段 Row的数据结构。 */
export interface NodeFieldRow {
  /** 键。 */
  key: string
  /** 显示名称。 */
  label: string
  /** 是否必填。 */
  required: boolean
  /** 值。 */
  value: string
}

/** 获取节点 字段 Rows。
 * @param nodeType - 节点类型
 * @param node - 节点
 * @param includeEmpty - includeEmpty
 */
export function getNodeFieldRows(nodeType: NodeType | undefined, node: CanonNode, includeEmpty = false): NodeFieldRow[] {
  return (nodeType?.fields ?? [])
    .map(field => ({
      key: field.key,
      label: field.label,
      required: field.required,
      value: formatNodeFieldValue(node.data[field.key])
    }))
    .filter(row => includeEmpty || row.value !== '—')
}
