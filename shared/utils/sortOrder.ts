/** 计算列表插入和重排时的排序值。 */
/** 排序 顺序 STEP。 */
export const SORT_ORDER_STEP = 1024

/**
 * 在相邻两个 sortOrder 之间取中值。
 * 返回 null 表示没有可用间隙，需要先重排同组记录。
 */
export function sortOrderBetween(before: number | null, after: number | null): number | null {
  if (after === null) {
    return (before ?? 0) + SORT_ORDER_STEP
  }
  const lower = before ?? 0
  if (after - lower <= 1) {
    return null
  }
  return Math.floor((lower + after) / 2)
}

/** 在末尾追加时使用的 sortOrder。 */
export function nextSortOrder(items: ReadonlyArray<{ sortOrder: number }>): number {
  return items.reduce((max, item) => Math.max(max, item.sortOrder), 0) + SORT_ORDER_STEP
}

/** 按 1024 步长重排一组记录，原地修改并保持原 sortOrder 顺序。 */
export function rebalanceSortOrders<T extends { sortOrder: number }>(items: T[]): void {
  const ordered = [...items].sort((a, b) => a.sortOrder - b.sortOrder)
  ordered.forEach((item, index) => {
    item.sortOrder = (index + 1) * SORT_ORDER_STEP
  })
}

/**
 * 在一组已排序记录中，取插入位置两侧的 sortOrder 中值。
 * 没有可用间隙时先重排这一组，再重新计算；items 不包含被移动的记录。
 */
export function sortOrderForInsertion<T extends { sortOrder: number }>(
  items: T[],
  insertIndex: number
): number {
  /** 读取顺序。 */
  const readOrder = () => sortOrderBetween(
    insertIndex > 0 ? items[insertIndex - 1]!.sortOrder : null,
    insertIndex < items.length ? items[insertIndex]!.sortOrder : null
  )
  let order = readOrder()
  if (order === null) {
    rebalanceSortOrders(items)
    order = readOrder()
  }
  if (order === null) {
    throw new Error('无法计算排序值')
  }
  return order
}
