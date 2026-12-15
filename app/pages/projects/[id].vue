<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { COVER_CLASS } from '~/utils/studio'

const route = useRoute()
const store = useStudioStore()

const projectId = computed(() => String(route.params.id))
const project = computed(() => store.getProject(projectId.value))
const mobileOpen = ref(false)

const projectMenuItems = computed<DropdownMenuItem[]>(() => [
  ...store.projects.map(item => ({
    label: item.title,
    to: `/projects/${item.id}`,
    icon: item.id === projectId.value ? 'i-lucide-check' : 'i-lucide-book-open'
  })),
  { type: 'separator' },
  { label: '返回工作台', icon: 'i-lucide-arrow-left', to: '/' }
])
</script>

<template>
  <div
    v-if="project"
    class="flex min-h-dvh bg-default"
  >
    <aside class="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-default bg-elevated/30 lg:flex">
      <div class="px-4 py-4">
        <AppBrand />
      </div>

      <div class="px-3 pb-3">
        <UDropdownMenu
          :items="projectMenuItems"
          :content="{ align: 'start' }"
          class="w-full"
        >
          <button
            type="button"
            class="flex w-full items-center gap-2.5 rounded-lg border border-default bg-default px-2.5 py-2 text-left transition hover:bg-elevated"
          >
            <span
              :class="['grid size-8 shrink-0 place-items-center rounded-md font-serif text-sm font-semibold text-highlighted', COVER_CLASS[project.cover]]"
            >
              {{ project.title.slice(0, 1) }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium text-highlighted">{{ project.title }}</span>
              <span class="block truncate text-[11px] text-dimmed">{{ project.genre }} · {{ project.status }}</span>
            </span>
            <UIcon
              name="i-lucide-chevrons-up-down"
              class="size-3.5 shrink-0 text-dimmed"
            />
          </button>
        </UDropdownMenu>
      </div>

      <div class="flex-1 overflow-y-auto px-3 pb-4">
        <ProjectNav :project-id="projectId" />
      </div>

      <div class="border-t border-default p-3">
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
        <p class="mt-2 flex items-center gap-1.5 px-2.5 text-[11px] text-dimmed">
          <span class="size-1.5 rounded-full bg-warning" />
          本地 · 演示数据
        </p>
      </div>
    </aside>

    <USlideover
      v-model:open="mobileOpen"
      side="left"
      :ui="{ content: 'w-72 max-w-[85vw]' }"
    >
      <template #body>
        <div class="flex h-full flex-col">
          <div class="rounded-lg border border-default p-3">
            <p class="text-[11px] tracking-wider text-dimmed">
              当前作品
            </p>
            <p class="mt-1 font-serif text-lg font-semibold text-highlighted">
              {{ project.title }}
            </p>
            <p class="mt-1 text-xs text-dimmed">
              {{ project.genre }} · {{ project.status }}
            </p>
          </div>

          <div class="mt-5 flex-1">
            <ProjectNav
              :project-id="projectId"
              @navigate="mobileOpen = false"
            />
          </div>

          <NuxtLink
            to="/"
            class="mt-6 flex items-center gap-2 border-t border-default pt-3 text-sm text-muted"
            @click="mobileOpen = false"
          >
            <UIcon
              name="i-lucide-arrow-left"
              class="size-4"
            />
            返回工作台
          </NuxtLink>
        </div>
      </template>
    </USlideover>

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-default bg-default/90 px-4 backdrop-blur lg:hidden">
        <UButton
          icon="i-lucide-menu"
          color="neutral"
          variant="ghost"
          aria-label="打开导航"
          @click="mobileOpen = true"
        />
        <AppBrand />
      </header>

      <main class="min-w-0 flex-1">
        <NuxtPage />
      </main>
    </div>
  </div>

  <div
    v-else
    class="grid min-h-dvh place-items-center px-6"
  >
    <div class="text-center">
      <div class="mx-auto grid size-12 place-items-center rounded-full bg-elevated text-dimmed">
        <UIcon
          name="i-lucide-book-x"
          class="size-6"
        />
      </div>
      <h1 class="mt-4 font-serif text-xl font-semibold text-highlighted">
        找不到这部作品
      </h1>
      <p class="mt-2 text-sm text-muted">
        它可能仍未创建，或演示数据已重置。
      </p>
      <UButton
        to="/"
        class="mt-5"
        icon="i-lucide-arrow-left"
        label="返回工作台"
      />
    </div>
  </div>
</template>
