import type { ChapterInsights } from '../../app/types/studio'

const emptyInsights: ChapterInsights = {
  contextItems: [],
  assertions: [],
  issues: []
}

export default defineEventHandler(() => emptyInsights)
