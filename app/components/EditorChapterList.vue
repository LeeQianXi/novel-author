<script setup lang="ts">
import type { Chapter, ChapterStatus, Volume } from '~/types/studio'
import { CHAPTER_STATUS_META, formatVolumeTitle } from '~/utils/studio'

const props = defineProps<{
  chapters: Chapter[]
  selectedId?: string
  volumes: Volume[]
}>()

const emit = defineEmits<{
  select: [id: string]
  create: []
}>()

const dotClass: Record<ChapterStatus, string> = {
  canon: 'bg-success',
  draft: 'bg-info',
  review: 'bg-warning',
  planned: 'bg-accented'
}

const groups = computed(() => {
  const map = new Map<string, Chapter[]>()
  for (const chapter of props.chapters) {
    const items = map.get(chapter.volume) ?? []
    items.push(chapter)
    map.set(chapter.volume, items)
  }
  return [...map.entries()].map(([volume, items]) => ({ volume, items }))
})

function volumeLabel(title: string) {
  const index = props.volumes.findIndex(volume => volume.title === title)
  return index >= 0 ? formatVolumeTitle(index, title) : title
}
</script>

<template>
  <div class="flex h-full flex-col">
    <div class="flex items-center justify-between px-3 py-3">
      <p class="text-xs font-medium tracking-wider text-dimmed">
        章节目录
      </p>
      <UButton
        icon="i-lucide-plus"
        color="neutral"
        variant="ghost"
        size="xs"
        aria-label="新建章节"
        @click="emit('create')"
      />
    </div>

    <div class="flex-1 space-y-4 overflow-y-auto px-2 pb-4">
      <div
        v-for="group in groups"
        :key="group.volume"
      >
        <p class="px-2 pb-1.5 text-[11px] font-medium text-dimmed">
          {{ volumeLabel(group.volume) }}
        </p>
        <ul class="space-y-0.5">
          <li
            v-for="chapter in group.items"
            :key="chapter.id"
          >
            <button
              type="button"
              class="w-full rounded-lg px-2 py-2 text-left transition"
              :class="chapter.id === selectedId ? 'bg-primary/10' : 'hover:bg-elevated'"
              @click="emit('select', chapter.id)"
            >
              <div class="flex items-center gap-2">
                <span
                  class="min-w-0 flex-1 truncate text-sm"
                  :class="chapter.id === selectedId ? 'font-medium text-primary' : 'text-default'"
                >
                  {{ chapter.title }}
                </span>
                <span
                  class="size-1.5 shrink-0 rounded-full"
                  :class="dotClass[chapter.status]"
                />
              </div>
              <div class="mt-1 flex items-center justify-between text-[11px] text-dimmed">
                <span>{{ CHAPTER_STATUS_META[chapter.status].label }}</span>
                <span>{{ chapter.words }} 字</span>
              </div>
            </button>
          </li>
        </ul>
      </div>

      <p
        v-if="!chapters.length"
        class="px-3 py-8 text-center text-xs text-dimmed"
      >
        暂无
      </p>
    </div>
  </div>
</template>
