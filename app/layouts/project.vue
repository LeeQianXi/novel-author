<!-- 提供作品侧栏布局。 -->
<script setup lang="ts">
import { useNovelMetadataStore } from '~/stores/novels'
import { useNovelQuery, useNovelsQuery } from '~/composables/useStudioQueries'

const route = useRoute()
const novelStore = useNovelMetadataStore()

const projectId = computed(() => String(route.params.id))
const novelQuery = useNovelQuery(projectId)
const novelsQuery = useNovelsQuery()
await Promise.all([novelQuery.refresh(), novelsQuery.refresh()])

const project = computed(() => novelStore.getNovel(projectId.value) ?? novelQuery.data.value ?? null)
const novelList = computed(() => novelStore.list)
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
          :project-id="projectId"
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
    <UEmpty
      icon="i-lucide-book-x"
      title="找不到这部作品"
      variant="naked"
      size="xl"
      :actions="[{ label: '返回工作台', icon: 'i-lucide-arrow-left', to: '/' }]"
    />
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
</style>
