import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Project } from '~/types/studio'

export const useNovelMetadataStore = defineStore('novel-metadata', () => {
  const byId = ref<Record<string, Project>>({})
  const order = ref<string[]>([])

  const list = computed(() => order.value
    .map(id => byId.value[id])
    .filter((novel): novel is Project => Boolean(novel)))

  function upsert(novel: Project) {
    byId.value[novel.id] = novel
    if (!order.value.includes(novel.id)) {
      order.value.push(novel.id)
    }
  }

  function upsertMany(novels: Project[]) {
    novels.forEach(upsert)
  }

  function setList(novels: Project[]) {
    byId.value = Object.fromEntries(novels.map(novel => [novel.id, novel]))
    order.value = novels.map(novel => novel.id)
  }

  function getNovel(id: string) {
    return byId.value[id]
  }

  function removeNovel(id: string) {
    byId.value = Object.fromEntries(
      Object.entries(byId.value).filter(([key]) => key !== id)
    )
    order.value = order.value.filter(item => item !== id)
  }

  return {
    byId,
    order,
    list,
    upsert,
    upsertMany,
    setList,
    getNovel,
    removeNovel
  }
})
