/** 清理开发环境的种子数据。 */
import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import pg from 'pg'

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL 环境变量未设置')
}

const seed = JSON.parse(await readFile(new URL('../server/database/seed-data.json', import.meta.url), 'utf8'))
const args = new Set(process.argv.slice(2))
const execute = args.has('--yes')
const dryRun = args.has('--dry-run')
const force = args.has('--force')

const expectedCounts = {
  novel: seed.projects.length,
  volume: seed.projects.reduce((total, project) => total + project.volumes.length, 0),
  chapter: seed.chapters.length,
  chapter_volume: seed.chapters.length,
  level: seed.levels.length,
  node_type: seed.nodeTypes.length,
  node: seed.nodes.length,
  validation_rule: seed.validationRules.length,
  provider: seed.providers.length,
  provider_model: seed.models.length,
  role_binding: seed.roleBindings.length,
  provider_credential: 0,
  chapter_node_relation: 0,
  chapter_previous: 0,
  chapter_rule_relation: 0,
  chapter_embedding: 0,
  node_embedding: 0
}

const seedProjectIds = seed.projects.map(project => project.id).sort()
const seedProviderIds = seed.providers.map(provider => provider.id).sort()
const seedModelKeys = seed.models.map(model => `${model.providerId}:${model.id}`).sort()
const seedRoleBindingIds = seed.roleBindings.map(binding => binding.id).sort()

const client = new pg.Client({ connectionString })
await client.connect()

/** 处理compare Lists。
 * @param label - 显示名称
 * @param actual - actual
 * @param expected - expected
 */
function compareLists(label, actual, expected) {
  const current = [...actual].sort()
  if (current.length === expected.length && current.every((value, index) => value === expected[index])) {
    return null
  }
  return `${label} 与种子清单不一致`
}

/** 执行种子数据脚本。 */
async function main() {
  const countSql = Object.keys(expectedCounts)
    .map(table => `(select count(*) from ${table})::int as ${table}`)
    .join(', ')
  const counts = (await client.query(`select ${countSql}`)).rows[0]
  const countMismatches = Object.entries(expectedCounts)
    .filter(([table, expected]) => counts[table] !== expected)
    .map(([table, expected]) => `${table}: 当前 ${counts[table]}，种子应为 ${expected}`)

  const projects = (await client.query('select external_id as id from novel')).rows.map(row => row.id)
  const providers = (await client.query('select id from provider')).rows.map(row => row.id)
  const models = (await client.query(
    'select provider_id || \':\' || model_id as key from provider_model'
  )).rows.map(row => row.key)
  const roleBindings = (await client.query('select id from role_binding')).rows.map(row => row.id)
  const identityMismatches = [
    compareLists('novel.external_id', projects, seedProjectIds),
    compareLists('provider.id', providers, seedProviderIds),
    compareLists('provider_model', models, seedModelKeys),
    compareLists('role_binding.id', roleBindings, seedRoleBindingIds)
  ].filter(Boolean)

  console.log('seed rows:', JSON.stringify(expectedCounts))
  if (countMismatches.length || identityMismatches.length) {
    console.error('当前数据库不完全是种子数据：')
    for (const line of [...countMismatches, ...identityMismatches]) {
      console.error(`- ${line}`)
    }
    if (!force) {
      console.error('已拒绝清理。确认要按种子 ID 强制清理时，追加 --force。')
      process.exitCode = 1
      return
    }
  } else {
    console.log('校验通过：当前数据库只包含种子数据。')
  }

  if (!execute || dryRun) {
    console.log('未执行删除。确认后运行：pnpm db:clean --yes')
    return
  }

  await client.query('BEGIN')
  const deletedNovels = await client.query(
    'delete from novel where external_id = any($1::text[]) returning id',
    [seedProjectIds]
  )
  const deletedProviders = await client.query(
    'delete from provider where id = any($1::text[]) returning id',
    [seedProviderIds]
  )
  await client.query('COMMIT')
  console.log(JSON.stringify({
    removedNovels: deletedNovels.rowCount,
    removedProviders: deletedProviders.rowCount
  }))
}

try {
  await main()
} catch (error) {
  await client.query('ROLLBACK').catch(() => {})
  throw error
} finally {
  await client.end()
}
