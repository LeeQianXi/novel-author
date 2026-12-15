import type { CanonNode, NodeType } from '~/types/studio'
import { formatNodeFieldValue } from '~/utils/studio'

export interface NodeFieldRow {
  key: string
  label: string
  required: boolean
  value: string
}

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
