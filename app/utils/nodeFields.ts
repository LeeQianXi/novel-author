/** 转换和展示设定节点的字段。 */
import type { CanonNodeVo, NodeFieldRowVo, NodeTypeVo } from '~/types/vo'

/** 获取节点 字段 Rows。
 * @param nodeType - 节点类型
 * @param node - 节点
 * @param includeEmpty - includeEmpty
 */
export function getNodeFieldRows(nodeType: NodeTypeVo | undefined, node: CanonNodeVo, includeEmpty = false): NodeFieldRowVo[] {
  return (nodeType?.fields ?? [])
    .map(field => ({
      key: field.key,
      label: field.label,
      required: field.required,
      value: formatNodeFieldValue(node.data[field.key])
    }))
    .filter(row => includeEmpty || row.value !== '—')
}
