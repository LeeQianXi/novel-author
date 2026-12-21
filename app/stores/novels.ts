import type { NovelVo } from '~/types/vo'

/** use 小说 Metadata Store。 */
export const useNovelMetadataStore = defineStore('novel-metadata', () => {
  const byId = ref<Record<string, NovelVo>>({})
  const order = ref<string[]>([])

  const list = computed(() => order.value
    .map(id => byId.value[id])
    .filter((novel): novel is NovelVo => Boolean(novel)))

  /** 处理upsert。
   * @param novel - 小说
   */
  function upsert(novel: NovelVo) {
    byId.value[novel.id] = novel
    if (!order.value.includes(novel.id)) {
      order.value.push(novel.id)
    }
  }

  /** 处理upsert Many。
   * @param novels - 小说列表
   */
  function upsertMany(novels: NovelVo[]) {
    novels.forEach(upsert)
  }

  /** 设置list。
   * @param novels - 小说列表
   */
  function setList(novels: NovelVo[]) {
    byId.value = Object.fromEntries(novels.map(novel => [novel.id, novel]))
    order.value = novels.map(novel => novel.id)
  }

  /** 获取小说。
   * @param id - ID
   */
  function getNovel(id: string) {
    return byId.value[id]
  }

  /** 移除小说。
   * @param id - ID
   */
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
