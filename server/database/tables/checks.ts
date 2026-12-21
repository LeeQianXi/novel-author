/** 数据库 CHECK 约束使用的共享 SQL 辅助函数。 */
import { sql, type SQL } from 'drizzle-orm'

/**
 * 将共享枚举值序列化为 SQL IN 列表字面量。
 * @param values - 枚举常量数组
 */
export function enumSqlValues(values: readonly string[]): SQL {
  return sql.raw(values.map(value => `'${value.replaceAll('\'', '\'\'')}'`).join(', '))
}
