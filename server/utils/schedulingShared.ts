import type { SchedulingSharedData } from '../../app/types/scheduling'
import type { ProjectGenre, ProjectStatus } from '../../app/types/studio'
import { pool } from '../database/client'

interface SharedDataRow {
  projectId: string
  title: string
  genre: string | null
  status: string
  premise: string | null
  targetWords: number
  wordCount: number
  chapterCount: number
  volumeCount: number
  nodeCount: number
  nodeTypeCount: number
  levelCount: number
  validationRuleCount: number
}

export async function getSchedulingSharedData(
  projectId: string
): Promise<SchedulingSharedData | null> {
  const result = await pool.query<SharedDataRow>(
    `select n.external_id as "projectId", n.title, n.genre, n.status,
            n.summary as premise, n.target_words as "targetWords",
            n.word_count as "wordCount", n.chapter_count as "chapterCount",
            (select count(*) from volume v where v.novel_id = n.id)::int as "volumeCount",
            (select count(*) from node nd where nd.novel_id = n.id)::int as "nodeCount",
            (select count(*) from node_type nt where nt.novel_id = n.id)::int as "nodeTypeCount",
            (select count(*) from level l where l.novel_id = n.id)::int as "levelCount",
            (select count(*) from validation_rule r where r.novel_id = n.id)::int as "validationRuleCount"
     from novel n
     where n.external_id = $1`,
    [projectId]
  )
  const row = result.rows[0]
  if (!row) {
    return null
  }
  return {
    projectId: row.projectId,
    title: row.title,
    genre: row.genre as ProjectGenre | null,
    status: row.status as ProjectStatus,
    premise: row.premise,
    targetWords: row.targetWords,
    wordCount: row.wordCount,
    chapterCount: row.chapterCount,
    volumeCount: row.volumeCount,
    nodeCount: row.nodeCount,
    nodeTypeCount: row.nodeTypeCount,
    levelCount: row.levelCount,
    validationRuleCount: row.validationRuleCount
  }
}
