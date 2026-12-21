<!-- 提供作品侧栏布局。 -->
<script setup lang="ts">
const route = useRoute()
const novelStore = useNovelMetadataStore()

const novelId = computed(() => String(route.params.id))
const {
  data: novel,
  error: novelError,
  isLoading: novelLoading,
  refresh: refreshNovel
} = useNovelQuery(novelId)
const { data: novels } = useNovelsQuery()

const project = computed(() => novelStore.getNovel(novelId.value) ?? novel.value ?? null)
const novelList = computed(() => novels.value)
const novelNotFound = computed(() => getErrorStatusCode(novelError.value) === 404)
const novelErrorMessage = computed(() => (
  novelError.value ? getErrorMessage(novelError.value, '请稍后重试') : ''
))
</script>

<template>
  <UDashboardGroup
    v-if="project"
    storage-key="novel-project"
    unit="rem"
    class="project-layout bg-default"
  >
    <UDashboardSidebar
      id="nav"
      collapsible
      resizable
      :default-size="15"
      :collapsed-size="4"
    >
      <template #header="{ collapsed }">
        <AppBrand :collapsed="collapsed" />
      </template>

      <template #default="{ collapsed }">
        <ProjectSwitcher
          :project="project"
          :projects="novelList"
          :collapsed="collapsed"
        />

        <ProjectNav
          :novel-id="novelId"
          :collapsed="collapsed"
        />
      </template>

      <template #footer="{ collapsed }">
        <div class="flex w-full flex-col gap-1">
          <UButton
            to="/"
            color="neutral"
            variant="ghost"
            icon="i-lucide-arrow-left"
            :label="collapsed ? undefined : '返回工作台'"
            :aria-label="collapsed ? '返回工作台' : undefined"
            block
            :ui="{ base: collapsed ? 'justify-center' : 'justify-start' }"
          />
          <UButton
            to="/setting"
            color="neutral"
            variant="ghost"
            icon="i-lucide-settings"
            :label="collapsed ? undefined : '工作台设置'"
            :aria-label="collapsed ? '工作台设置' : undefined"
            block
            :ui="{ base: collapsed ? 'justify-center' : 'justify-start' }"
          />
          <div
            class="flex w-full pt-1"
            :class="collapsed ? 'justify-center' : 'justify-start'"
          >
            <UColorModeButton />
          </div>
        </div>
      </template>
    </UDashboardSidebar>

    <slot />
  </UDashboardGroup>

  <div
    v-else
    class="project-missing"
  >
    <UIcon
      v-if="novelLoading"
      name="i-lucide-loader-circle"
      class="project-missing__loading animate-spin"
    />
    <UEmpty
      v-else-if="!novelError || novelNotFound"
      icon="i-lucide-book-x"
      title="找不到这部作品"
      variant="naked"
      size="xl"
    >
      <template #actions>
        <UButton
          icon="i-lucide-arrow-left"
          label="返回工作台"
          to="/"
        />
      </template>
    </UEmpty>

    <div
      v-else
      class="project-missing__error"
    >
      <InlineError
        title="加载作品失败"
        :message="novelErrorMessage"
        @retry="refreshNovel()"
      />
      <div class="project-missing__actions">
        <UButton
          color="neutral"
          variant="outline"
          icon="i-lucide-arrow-left"
          label="返回工作台"
          to="/"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.project-missing {
  display: grid;
  min-height: 100dvh;
  padding: 0 1.5rem;
  place-items: center;
  background-color: var(--ui-bg);
}

.project-missing__error {
  width: min(100%, 28rem);
}

.project-missing__loading {
  width: 1.5rem;
  height: 1.5rem;
  color: var(--ui-text-muted);
}

.project-missing__actions {
  display: flex;
  justify-content: flex-start;
  margin-top: 0.75rem;
}
</style>
