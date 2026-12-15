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
    class="bg-default"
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
        <div class="w-full">
          <NuxtLink
            to="/"
            class="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-muted transition hover:bg-elevated hover:text-highlighted"
          >
            <UIcon
              name="i-lucide-arrow-left"
              class="size-3.5"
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
    class="grid min-h-dvh place-items-center bg-default px-6"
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
