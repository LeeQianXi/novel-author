<script setup lang="ts">
import type { Project } from '~/types/studio'
import { COVER_CLASS, formatWordCount, PROJECT_STATUS_COLOR, TASK_STATUS_META } from '~/utils/studio'

useHead({ title: '工作台' })

const store = useStudioStore()
const router = useRouter()
const toast = useToast()

const newOpen = ref(false)
const form = reactive({
  title: '',
  genre: '东方悬疑',
  premise: '',
  targetWords: 200000
})

const genreItems = ['东方悬疑', '东方奇幻', '悬疑推理', '公路奇幻', '都市', '科幻', '历史'].map(genre => ({
  label: genre,
  value: genre
}))
const targetItems = [100000, 200000, 300000, 500000].map(words => ({
  label: formatWordCount(words),
  value: words
}))

const pending = computed(() => store.approvals.filter(item => item.status === 'pending'))
const activeTasks = computed(() => store.tasks.filter(item => item.status === 'running' || item.status === 'blocked'))

const stats = computed(() => [
  {
    label: '进行中的作品',
    value: String(store.projects.filter(project => project.status !== '已完结').length),
    hint: `共 ${store.projects.length} 部作品`,
    icon: 'i-lucide-book-open-text'
  },
  {
    label: '待审批变更',
    value: String(pending.value.length),
    hint: 'AI 只提议，由你决定是否入正典',
    icon: 'i-lucide-stamp'
  },
  {
    label: 'AI 任务在运行',
    value: String(store.runningTasks.length),
    hint: `${store.tasks.filter(task => task.status === 'queued').length} 项排队中`,
    icon: 'i-lucide-workflow'
  },
  {
    label: '正典节点',
    value: String(store.nodes.filter(node => node.status === '正典').length),
    hint: `跨越 ${new Set(store.nodes.map(node => node.projectId)).size} 部作品`,
    icon: 'i-lucide-git-fork'
  }
])

function progress(project: Project) {
  return Math.min(100, Math.round(project.wordCount / project.targetWords * 100))
}

function createProject() {
  if (!form.title.trim()) {
    toast.add({ title: '请先填写作品名称', color: 'warning' })
    return
  }

  const project = store.createProject({ ...form })
  newOpen.value = false
  form.title = ''
  form.premise = ''
  toast.add({
    title: '作品已创建',
    description: '当前为演示数据，刷新页面后会重置。',
    color: 'success'
  })
  router.push(`/projects/${project.id}`)
}
</script>

<template>
  <div class="min-h-dvh bg-default">
    <header class="sticky top-0 z-40 border-b border-default bg-default/85 backdrop-blur">
      <div class="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <AppBrand />

        <nav class="hidden items-center gap-1 sm:flex">
          <UButton
            to="/"
            color="neutral"
            variant="ghost"
            size="sm"
            label="工作台"
            class="text-highlighted"
          />
          <UButton
            to="/models"
            color="neutral"
            variant="ghost"
            size="sm"
            label="模型与角色"
            class="text-muted"
          />
        </nav>

        <div class="ml-auto flex items-center gap-2">
          <UBadge
            color="neutral"
            variant="subtle"
            size="sm"
            class="hidden sm:inline-flex"
          >
            本地 · 演示数据
          </UBadge>
          <UColorModeButton
            color="neutral"
            variant="ghost"
          />
        </div>
      </div>
    </header>

    <main class="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div class="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p class="text-xs font-medium tracking-[0.2em] text-primary">
            WORKSPACE
          </p>
          <h1 class="mt-2 font-serif text-3xl font-semibold tracking-tight text-highlighted sm:text-4xl">
            工作台
          </h1>
          <p class="mt-3 max-w-2xl text-sm leading-6 text-muted sm:text-base">
            把故事拆成可追溯的断言与关系：从章节链出发，维护正典图谱，让 AI 在明确的边界里提交提议。
          </p>
        </div>

        <div class="flex shrink-0 gap-2">
          <UButton
            to="/models"
            color="neutral"
            variant="outline"
            icon="i-lucide-cpu"
            label="模型与角色"
          />
          <UButton
            icon="i-lucide-plus"
            label="新建作品"
            @click="newOpen = true"
          />
        </div>
      </div>

      <UAlert
        class="mt-6"
        color="info"
        variant="subtle"
        icon="i-lucide-layers"
        title="页面骨架阶段"
        description="当前页面使用演示数据；数据库、AI 调用、任务队列与正典审批服务将在 P0 后续阶段接入。"
      />

      <section class="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          v-for="stat in stats"
          :key="stat.label"
          :label="stat.label"
          :value="stat.value"
          :hint="stat.hint"
          :icon="stat.icon"
        />
      </section>

      <div class="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section>
          <div class="mb-3 flex items-center justify-between">
            <h2 class="font-serif text-lg font-semibold text-highlighted">
              我的作品
            </h2>
            <span class="text-xs text-dimmed">{{ store.projects.length }} 部 · 最近编辑优先</span>
          </div>

          <div
            v-if="store.projects.length"
            class="grid gap-4 sm:grid-cols-2"
          >
            <NuxtLink
              v-for="project in store.projects"
              :key="project.id"
              :to="`/projects/${project.id}`"
              class="group flex flex-col overflow-hidden rounded-2xl border border-default bg-default transition duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5"
            >
              <div :class="['relative h-28 overflow-hidden p-4', COVER_CLASS[project.cover]]">
                <div class="flex items-start justify-between">
                  <UBadge
                    :color="PROJECT_STATUS_COLOR[project.status]"
                    variant="solid"
                    size="sm"
                  >
                    {{ project.status }}
                  </UBadge>
                  <span class="text-xs font-medium tracking-wide text-default/70">{{ project.genre }}</span>
                </div>
                <div class="absolute inset-x-4 bottom-3">
                  <h3 class="font-serif text-xl font-semibold tracking-wide text-highlighted">
                    {{ project.title }}
                  </h3>
                </div>
              </div>

              <div class="flex flex-1 flex-col p-4">
                <p class="line-clamp-2 text-sm leading-6 text-muted">
                  {{ project.premise }}
                </p>

                <div class="mt-4">
                  <div class="flex items-center justify-between text-xs">
                    <span class="text-dimmed">{{ formatWordCount(project.wordCount) }} / {{ formatWordCount(project.targetWords) }}</span>
                    <span class="text-dimmed">{{ progress(project) }}%</span>
                  </div>
                  <UProgress
                    :model-value="progress(project)"
                    size="xs"
                    class="mt-2"
                  />
                </div>

                <div class="mt-4 flex items-center gap-4 border-t border-default pt-3 text-xs text-dimmed">
                  <span class="flex items-center gap-1">
                    <UIcon
                      name="i-lucide-file-text"
                      class="size-3.5"
                    />
                    {{ store.chaptersOf(project.id).length }} 章
                  </span>
                  <span class="flex items-center gap-1">
                    <UIcon
                      name="i-lucide-clock"
                      class="size-3.5"
                    />
                    {{ project.updatedAt }}
                  </span>
                  <UIcon
                    name="i-lucide-arrow-right"
                    class="ml-auto size-4 transition group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </div>
              </div>
            </NuxtLink>
          </div>

          <div
            v-else
            class="rounded-2xl border border-dashed border-default px-6 py-16 text-center"
          >
            <div class="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
              <UIcon
                name="i-lucide-book-plus"
                class="size-6"
              />
            </div>
            <p class="mt-4 font-serif text-lg font-semibold text-highlighted">
              从第一部作品开始
            </p>
            <p class="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
              给故事一个名字与方向，先建立世界的最小骨架，再开始第一章。
            </p>
            <UButton
              class="mt-5"
              icon="i-lucide-plus"
              label="新建作品"
              @click="newOpen = true"
            />
          </div>
        </section>

        <aside class="space-y-6">
          <div class="overflow-hidden rounded-2xl border border-default bg-elevated/30">
            <div class="flex items-center justify-between border-b border-default px-4 py-3">
              <h2 class="text-sm font-semibold text-highlighted">
                待我处理
              </h2>
              <UBadge
                color="warning"
                variant="subtle"
                size="sm"
              >
                {{ pending.length }}
              </UBadge>
            </div>

            <ul
              v-if="pending.length"
              class="divide-y divide-default"
            >
              <li
                v-for="item in pending.slice(0, 4)"
                :key="item.id"
              >
                <NuxtLink
                  :to="`/projects/${item.projectId}/tasks?tab=approvals`"
                  class="block px-4 py-3 transition hover:bg-elevated"
                >
                  <div class="flex items-center gap-2">
                    <UBadge
                      color="neutral"
                      variant="subtle"
                      size="xs"
                    >
                      {{ item.kind }}
                    </UBadge>
                    <span class="ml-auto text-[11px] text-dimmed">{{ item.createdAt }}</span>
                  </div>
                  <p class="mt-1.5 text-sm font-medium text-highlighted">
                    {{ item.title }}
                  </p>
                  <p class="mt-1 truncate text-xs text-muted">
                    {{ store.getProject(item.projectId)?.title }}
                  </p>
                </NuxtLink>
              </li>
            </ul>
            <p
              v-else
              class="px-4 py-8 text-center text-sm text-dimmed"
            >
              目前没有需要处理的提议。
            </p>
          </div>

          <div class="overflow-hidden rounded-2xl border border-default">
            <div class="flex items-center justify-between border-b border-default px-4 py-3">
              <h2 class="text-sm font-semibold text-highlighted">
                AI 团队 · 运行中
              </h2>
              <UIcon
                name="i-lucide-activity"
                class="size-4 text-dimmed"
              />
            </div>

            <ul
              v-if="activeTasks.length"
              class="divide-y divide-default"
            >
              <li
                v-for="task in activeTasks.slice(0, 4)"
                :key="task.id"
                class="px-4 py-3"
              >
                <div class="flex items-center gap-2">
                  <UBadge
                    :color="TASK_STATUS_META[task.status].color"
                    variant="subtle"
                    size="xs"
                  >
                    {{ TASK_STATUS_META[task.status].label }}
                  </UBadge>
                  <span class="ml-auto text-[11px] text-dimmed">{{ task.role }}</span>
                </div>
                <p class="mt-1.5 text-sm font-medium text-highlighted">
                  {{ task.title }}
                </p>
                <p class="mt-1 text-xs text-dimmed">
                  {{ store.getProject(task.projectId)?.title }} · {{ task.model }}
                </p>
                <UProgress
                  v-if="task.progress"
                  :model-value="task.progress"
                  size="xs"
                  class="mt-2"
                />
              </li>
            </ul>
            <p
              v-else
              class="px-4 py-8 text-center text-sm text-dimmed"
            >
              当前没有运行中的任务。
            </p>
          </div>

          <NuxtLink
            to="/models"
            class="group flex items-center gap-3 rounded-2xl border border-default p-4 transition hover:border-primary/50 hover:bg-elevated"
          >
            <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <UIcon
                name="i-lucide-cpu"
                class="size-5"
              />
            </span>
            <div class="min-w-0">
              <p class="text-sm font-medium text-highlighted">
                模型与角色
              </p>
              <p class="truncate text-xs text-dimmed">
                Provider、模型目录与角色绑定
              </p>
            </div>
            <UIcon
              name="i-lucide-arrow-up-right"
              class="ml-auto size-4 text-dimmed transition group-hover:text-primary"
            />
          </NuxtLink>
        </aside>
      </div>
    </main>

    <UModal
      v-model:open="newOpen"
      title="新建作品"
      description="先为作品建立一个名字与方向，之后可随时调整。"
    >
      <template #body>
        <div class="space-y-4">
          <UFormField
            label="作品名称"
            required
          >
            <UInput
              v-model="form.title"
              placeholder="例如：长夜渡灯"
              class="w-full"
            />
          </UFormField>

          <div class="grid gap-4 sm:grid-cols-2">
            <UFormField label="类型">
              <USelect
                v-model="form.genre"
                :items="genreItems"
                class="w-full"
              />
            </UFormField>
            <UFormField label="目标字数">
              <USelect
                v-model="form.targetWords"
                :items="targetItems"
                class="w-full"
              />
            </UFormField>
          </div>

          <UFormField label="一句话简介">
            <UTextarea
              v-model="form.premise"
              :rows="3"
              placeholder="这部作品想讲一个怎样的故事？"
              class="w-full"
            />
          </UFormField>
        </div>
      </template>

      <template #footer>
        <div class="flex w-full items-center justify-end gap-2">
          <UButton
            color="neutral"
            variant="ghost"
            label="取消"
            @click="newOpen = false"
          />
          <UButton
            icon="i-lucide-plus"
            label="创建作品"
            @click="createProject"
          />
        </div>
      </template>
    </UModal>
  </div>
</template>
