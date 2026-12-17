/** 向空数据库导入种子数据。 */
import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import pg from 'pg'

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL 环境变量未设置')
}

const seed = JSON.parse(await readFile(new URL('../server/database/seed-data.json', import.meta.url), 'utf8'))
const client = new pg.Client({ connectionString })
await client.connect()

/** 执行种子数据脚本。 */
async function main() {
  const existing = await client.query('select (select count(*) from novel)::int as novels, (select count(*) from provider)::int as providers')
  if (existing.rows[0].novels > 0 || existing.rows[0].providers > 0) {
    throw new Error('数据库已有作品或 Provider 数据，拒绝覆盖；请先确认是否为空白数据库')
  }

  await client.query('BEGIN')
  const modelById = new Map(seed.models.map(model => [model.id, model]))

  for (const provider of seed.providers) {
    await client.query(
      `insert into provider (id, name, protocol, base_url, status, key_hint, last_synced_at)
       values ($1, $2, $3, $4, $5, $6, null)`,
      [provider.id, provider.name, provider.protocol, provider.baseUrl, provider.status, provider.keyHint]
    )
  }

  for (const model of seed.models) {
    await client.query(
      `insert into provider_model
         (provider_id, model_id, name, context_window, max_output, caps, price)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7)`,
      [
        model.providerId,
        model.id,
        model.name,
        model.contextWindow,
        model.maxOutput,
        JSON.stringify(model.caps),
        model.price
      ]
    )
  }

  const novelIdByExternalId = new Map()
  const volumeIdByLegacyId = new Map()
  for (const project of seed.projects) {
    const inserted = await client.query(
      `insert into novel
         (external_id, title, cover, summary, genre, status, target_words, word_count, chapter_count)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       returning id`,
      [
        project.id,
        project.title,
        project.cover,
        project.premise,
        project.genre,
        project.status,
        project.targetWords,
        project.wordCount,
        project.chapterCount
      ]
    )
    const novelId = inserted.rows[0].id
    novelIdByExternalId.set(project.id, novelId)

    for (const volume of project.volumes) {
      const insertedVolume = await client.query(
        `insert into volume (novel_id, title, description, status, sort_order)
         values ($1, $2, $3, $4, $5)
         returning id`,
        [novelId, volume.title, volume.description, volume.status, volume.sortOrder]
      )
      volumeIdByLegacyId.set(`${project.id}:${volume.title}`, insertedVolume.rows[0].id)
    }
  }

  const nodeTypeIdByLegacyId = new Map()
  for (const nodeType of seed.nodeTypes) {
    const inserted = await client.query(
      `insert into node_type
         (novel_id, type, name, description, icon, color, fields, sort_order, meta)
       values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9::jsonb)
       returning id`,
      [
        novelIdByExternalId.get(nodeType.projectId),
        nodeType.type,
        nodeType.name,
        nodeType.description,
        nodeType.icon,
        nodeType.color,
        JSON.stringify(nodeType.fields ?? []),
        nodeType.sortOrder,
        JSON.stringify(nodeType.meta ?? {})
      ]
    )
    nodeTypeIdByLegacyId.set(nodeType.id, inserted.rows[0].id)
  }

  const levelIdByLegacyId = new Map()
  for (const level of seed.levels) {
    const inserted = await client.query(
      `insert into level (novel_id, name, description, level)
       values ($1, $2, $3, $4)
       returning id`,
      [
        novelIdByExternalId.get(level.projectId),
        level.name,
        level.description,
        level.level
      ]
    )
    levelIdByLegacyId.set(level.id, inserted.rows[0].id)
  }

  for (const node of seed.nodes) {
    await client.query(
      `insert into node
         (novel_id, node_type_id, level_id, name, description, data, meta)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)`,
      [
        novelIdByExternalId.get(node.projectId),
        nodeTypeIdByLegacyId.get(node.nodeTypeId),
        levelIdByLegacyId.get(node.levelId),
        node.name,
        node.description,
        JSON.stringify(node.data ?? {}),
        JSON.stringify(node.meta ?? {})
      ]
    )
  }

  for (const chapter of seed.chapters) {
    const novelId = novelIdByExternalId.get(chapter.projectId)
    const inserted = await client.query(
      `insert into chapter
         (novel_id, title, summary, content, status, word_count)
       values ($1, $2, $3, $4, $5, $6)
       returning id`,
      [
        novelId,
        chapter.title,
        chapter.summary,
        chapter.content,
        chapter.status,
        chapter.words
      ]
    )
    const chapterId = inserted.rows[0].id
    const volumeId = volumeIdByLegacyId.get(`${chapter.projectId}:${chapter.volume}`)
    if (!volumeId) {
      throw new Error(`找不到章节 ${chapter.id} 所属的卷 ${chapter.volume}`)
    }
    await client.query(
      `insert into chapter_volume (novel_id, chapter_id, volume_id, sort_order)
       values ($1, $2, $3, $4)`,
      [novelId, chapterId, volumeId, chapter.sortOrder]
    )
  }

  for (const rule of seed.validationRules) {
    await client.query(
      `insert into validation_rule
         (novel_id, name, description, instruction, severity, enabled)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        novelIdByExternalId.get(rule.projectId),
        rule.name,
        rule.description,
        rule.instruction,
        rule.severity,
        rule.enabled
      ]
    )
  }

  for (const binding of seed.roleBindings) {
    const primary = modelById.get(binding.primary)
    const backup = modelById.get(binding.backup)
    if (!primary || !backup) {
      throw new Error(`角色绑定 ${binding.id} 引用的模型不存在`)
    }
    await client.query(
      `insert into role_binding
         (id, novel_id, role, primary_provider_id, primary_model_id,
          backup_provider_id, backup_model_id, output, permission)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        binding.id,
        novelIdByExternalId.get(binding.projectId),
        binding.role,
        primary.providerId,
        primary.id,
        backup.providerId,
        backup.id,
        binding.output,
        binding.permission
      ]
    )
  }

  await client.query('COMMIT')
  console.log(JSON.stringify({
    novels: seed.projects.length,
    chapters: seed.chapters.length,
    nodeTypes: seed.nodeTypes.length,
    levels: seed.levels.length,
    nodes: seed.nodes.length,
    validationRules: seed.validationRules.length,
    providers: seed.providers.length,
    models: seed.models.length,
    roleBindings: seed.roleBindings.length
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
