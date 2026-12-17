<!-- 提供小说项目导航布局。 -->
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
    <UDashboardSidebar :default-size="15">
      <template #header>
        <AppBrand />
      </template>

      <template #default>
        <ProjectSwitcher
          :project="project"
          :projects="novelList"
        />

        <ProjectNav :project-id="projectId" />
      </template>

      <template #footer>
        <div class="sidebar-footer">
          <NuxtLink
            to="/"
            class="back-link"
          >
            <UIcon
              name="i-lucide-arrow-left"
              class="back-link__icon"
            />
            返回工作台
          </NuxtLink>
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
.sidebar-footer {
  width: 100%;
}

.back-link {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.625rem;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  color: var(--ui-text-muted);
  transition:
    color 0.16s ease,
    background-color 0.16s ease;
}

.back-link:hover {
  color: var(--ui-text-highlighted);
  background-color: var(--ui-bg-elevated);
}

.back-link__icon {
  width: 0.875rem;
  height: 0.875rem;
}

.project-missing {
  display: grid;
  min-height: 100dvh;
  padding: 0 1.5rem;
  place-items: center;
  background-color: var(--ui-bg);
}
</style>
