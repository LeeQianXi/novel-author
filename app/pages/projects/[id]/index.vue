<script setup lang="ts">
import { formatWordCount, PROJECT_STATUS_COLOR } from '~/utils/studio'

const route = useRoute()
const router = useRouter()
const store = useStudioStore()

const projectId = computed(() => String(route.params.id))
const project = computed(() => store.getProject(projectId.value))

useHead({ title: () => project.value ? `${project.value.title} · 概览` : '作品概览' })

const chapters = computed(() => store.chaptersOf(projectId.value))
const pending = computed(() => store.approvalsOf(projectId.value).filter(item => item.status === 'pending'))
const canonNodes = computed(() => store.nodesOf(projectId.value).filter(node => node.status === '正典'))
const allNodes = computed(() => store.nodesOf(projectId.value))
const storylines = computed(() => store.nodesOf(projectId.value).filter(node => node.frontier))

function typeName(typeId: string) {
  return store.nodeTypeById(typeId)?.name ?? '未分类'
}

function typeColor(typeId: string) {
  return store.nodeTypeById(typeId)?.color ?? 'neutral'
}

const progress = computed(() => {
  if (!project.value) {
    return 0
  }
  return Math.min(100, Math.round(project.value.wordCount / project.value.targetWords * 100))
})

const stats = computed(() => {
  if (!project.value) {
    return []
  }
  return [
    {
      label: '已写字数',
      value: formatWordCount(project.value.wordCount),
      hint: `${progress.value}% · 目标 ${formatWordCount(project.value.targetWords)}`,
      icon: 'i-lucide-pen-line'
    },
    {
      label: '章节',
      value: String(chapters.value.length),
      hint: `正典 ${chapters.value.filter(item => item.status === 'canon').length} 章 · 草稿 ${chapters.value.filter(item => item.status === 'draft').length} 章`,
      icon: 'i-lucide-file-text'
    },
    {
      label: '正典节点',
      value: String(canonNodes.value.length),
      hint: `共 ${allNodes.value.length} 个节点，含 ${allNodes.value.filter(node => node.status === '提议').length} 个提议`,
      icon: 'i-lucide-git-fork'
    },
    {
      label: '待审批',
      value: String(pending.value.length),
      hint: '章节提交、设定变更与状态抽取',
      icon: 'i-lucide-stamp'
    }
  ]
})

function newChapter() {
  const chapter = store.addChapter(projectId.value)
  router.push({ path: `/projects/${projectId.value}/editor`, query: { chapter: chapter.id } })
}
</script>

<template>
  <div v-if="project">
    <div class="border-b border-default bg-elevated/30">
      <div class="mx-auto max-w-5xl px-5 py-8 sm:px-8">
        <p class="flex items-center gap-2 text-[11px] tracking-[0.18em] text-dimmed">
          <UIcon
            name="i-lucide-book-open"
            class="size-3.5"
          />
          PROJECT OVERVIEW
        </p>

        <div class="mt-3 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <UBadge
                :color="PROJECT_STATUS_COLOR[project.status]"
                variant="subtle"
                size="sm"
              >
                {{ project.status }}
              </UBadge>
              <span class="text-xs text-dimmed">{{ project.genre }}</span>
              <span class="text-xs text-dimmed">· {{ project.volumes.length }} 卷</span>
            </div>
            <h1 class="mt-2 font-serif text-3xl font-semibold tracking-tight text-highlighted">
              {{ project.title }}
            </h1>
            <p class="mt-3 max-w-2xl text-sm leading-6 text-muted">
              {{ project.premise }}
            </p>
          </div>

          <div class="flex shrink-0 flex-wrap gap-2">
            <UButton
              color="neutral"
              variant="outline"
              icon="i-lucide-shapes"
              label="节点"
              :to="`/projects/${project.id}/nodes`"
            />
            <UButton
              icon="i-lucide-pen-line"
              label="继续写作"
              :to="`/projects/${project.id}/editor`"
            />
          </div>
        </div>
      </div>
    </div>

    <div class="mx-auto max-w-5xl space-y-6 px-5 py-6 sm:px-8">
      <section class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard
          v-for="stat in stats"
          :key="stat.label"
          :label="stat.label"
          :value="stat.value"
          :hint="stat.hint"
          :icon="stat.icon"
        />
      </section>

      <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section class="overflow-hidden rounded-2xl border border-default">
          <div class="flex items-center justify-between border-b border-default px-4 py-3">
            <h2 class="font-serif text-base font-semibold text-highlighted">
              章节链
            </h2>
            <UButton
              color="neutral"
              variant="ghost"
              size="xs"
              icon="i-lucide-plus"
              label="新建章节"
              @click="newChapter"
            />
          </div>

          <ul
            v-if="chapters.length"
            class="divide-y divide-default"
          >
            <li
              v-for="(chapter, index) in chapters"
              :key="chapter.id"
            >
              <NuxtLink
                :to="{ path: `/projects/${project.id}/editor`, query: { chapter: chapter.id } }"
                class="group flex gap-3 px-4 py-3 transition hover:bg-elevated"
              >
                <span class="mt-0.5 font-mono text-[11px] text-dimmed">
                  {{ String(index + 1).padStart(2, '0') }}
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <p class="truncate text-sm font-medium text-highlighted">
                      {{ chapter.title }}
                    </p>
                    <ChapterStatusBadge
                      :status="chapter.status"
                      class="ml-auto shrink-0"
                    />
                  </div>
                  <p class="mt-1 line-clamp-1 text-xs text-muted">
                    {{ chapter.summary }}
                  </p>
                  <p class="mt-1 text-[11px] text-dimmed">
                    {{ chapter.volume }} · {{ chapter.words }} 字 · {{ chapter.updatedAt }}
                  </p>
                </div>
                <UIcon
                  name="i-lucide-chevron-right"
                  class="mt-0.5 size-4 shrink-0 text-dimmed transition group-hover:translate-x-0.5 group-hover:text-primary"
                />
              </NuxtLink>
            </li>
          </ul>

          <div
            v-else
            class="px-6 py-14 text-center"
          >
            <div class="mx-auto grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
              <UIcon
                name="i-lucide-feather"
                class="size-5"
              />
            </div>
            <p class="mt-3 text-sm font-medium text-highlighted">
              还没有章节
            </p>
            <p class="mt-1 text-xs text-muted">
              建立第一章，开始把故事写成可追溯的章节链。
            </p>
            <UButton
              class="mt-4"
              icon="i-lucide-plus"
              label="新建章节"
              @click="newChapter"
            />
          </div>
        </section>

        <aside class="space-y-6">
          <section class="overflow-hidden rounded-2xl border border-default">
            <div class="flex items-center justify-between border-b border-default px-4 py-3">
              <h2 class="text-sm font-semibold text-highlighted">
                活跃剧情线
              </h2>
              <UIcon
                name="i-lucide-route"
                class="size-4 text-dimmed"
              />
            </div>

            <ul
              v-if="storylines.length"
              class="divide-y divide-default"
            >
              <li
                v-for="line in storylines"
                :key="line.id"
              >
                <NuxtLink
                  :to="{ path: `/projects/${project.id}/nodes`, query: { node: line.id } }"
                  class="block px-4 py-3 transition hover:bg-elevated"
                >
                  <div class="flex items-center gap-2">
                    <UBadge
                      :color="typeColor(line.typeId)"
                      variant="subtle"
                      size="xs"
                    >
                      {{ typeName(line.typeId) }}
                    </UBadge>
                    <span class="truncate text-sm font-medium text-highlighted">{{ line.name }}</span>
                  </div>
                  <p class="mt-1.5 text-xs leading-5 text-muted">
                    最新：{{ line.frontier?.latest }}
                  </p>
                  <p class="mt-0.5 text-xs leading-5 text-dimmed">
                    下一步：{{ line.frontier?.next }}
                  </p>
                  <div
                    v-if="line.frontier?.obligations.length"
                    class="mt-2 flex flex-wrap gap-1"
                  >
                    <span
                      v-for="item in line.frontier.obligations"
                      :key="item"
                      class="rounded bg-warning/10 px-1.5 py-0.5 text-[11px] leading-4 text-warning"
                    >
                      {{ item }}
                    </span>
                  </div>
                </NuxtLink>
              </li>
            </ul>
            <p
              v-else
              class="px-4 py-8 text-center text-sm text-dimmed"
            >
              还没有带 frontier 的剧情线。
            </p>
          </section>

          <section class="overflow-hidden rounded-2xl border border-default bg-elevated/30">
            <div class="flex items-center justify-between border-b border-default px-4 py-3">
              <h2 class="text-sm font-semibold text-highlighted">
                待审批
              </h2>
              <NuxtLink
                :to="`/projects/${project.id}/tasks?tab=approvals`"
                class="text-xs text-primary hover:underline"
              >
                全部
              </NuxtLink>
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
                  :to="`/projects/${project.id}/tasks?tab=approvals`"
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
                </NuxtLink>
              </li>
            </ul>
            <p
              v-else
              class="px-4 py-8 text-center text-sm text-dimmed"
            >
              正典状态已与章节链同步。
            </p>
          </section>
        </aside>
      </div>
    </div>
  </div>
</template>
