<script setup lang="ts">
const route = useRoute()
const store = useStudioStore()

const projectId = computed(() => String(route.params.id))
const typeId = computed(() => String(route.params.nodeType))
const project = computed(() => store.getProject(projectId.value))
const nodeType = computed(() => store.nodeTypeById(typeId.value))
const nodeCount = computed(() => store.nodesOf(projectId.value).filter(node => node.typeId === typeId.value).length)

useHead({
  title: () => project.value && nodeType.value
    ? `${project.value.title} · ${nodeType.value.name}`
    : '节点'
})
</script>

<template>
  <div v-if="project">
    <div
      v-if="nodeType"
      class="mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8"
    >
      <p class="text-[11px] tracking-[0.18em] text-dimmed">
        NODE TYPE
      </p>

      <div class="mt-2 flex items-center gap-3">
        <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-elevated text-muted">
          <UIcon
            :name="nodeType.icon"
            class="size-5"
          />
        </span>
        <div class="min-w-0">
          <h1 class="font-serif text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">
            {{ nodeType.name }}
          </h1>
          <p class="mt-1 text-xs text-dimmed">
            节点类型 · {{ nodeCount }} 个节点
          </p>
        </div>
      </div>

      <p class="mt-3 max-w-2xl text-sm leading-6 text-muted">
        与其它类型同构：节点可添加、可移除；字段、状态与关系由节点自己携带，类型只决定标签。
      </p>

      <NodeCollection
        :project-id="projectId"
        :type-id="typeId"
        class="mt-6"
      />
    </div>

    <div
      v-else
      class="grid min-h-[60vh] place-items-center px-6"
    >
      <div class="text-center">
        <div class="mx-auto grid size-12 place-items-center rounded-full bg-elevated text-dimmed">
          <UIcon
            name="i-lucide-shapes"
            class="size-6"
          />
        </div>
        <h1 class="mt-4 font-serif text-xl font-semibold text-highlighted">
          找不到这个节点类型
        </h1>
        <p class="mt-2 text-sm text-muted">
          它可能已被移除，或地址有误。
        </p>
        <UButton
          class="mt-5"
          icon="i-lucide-arrow-left"
          label="返回节点"
          :to="`/projects/${project.id}/nodes`"
        />
      </div>
    </div>
  </div>
</template>
