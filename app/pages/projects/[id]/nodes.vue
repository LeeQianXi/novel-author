<script setup lang="ts">
const route = useRoute()
const store = useStudioStore()

const projectId = computed(() => String(route.params.id))
const project = computed(() => store.getProject(projectId.value))

useHead({ title: () => project.value ? `${project.value.title} · 节点` : '节点' })
</script>

<template>
  <div
    v-if="project"
    class="mx-auto max-w-6xl px-5 py-6 sm:px-8 sm:py-8"
  >
    <div>
      <p class="text-[11px] tracking-[0.18em] text-dimmed">
        NODES
      </p>
      <h1 class="mt-2 font-serif text-2xl font-semibold tracking-tight text-highlighted sm:text-3xl">
        节点
      </h1>
      <p class="mt-2 max-w-2xl text-sm leading-6 text-muted">
        人物、世界观、场景、事件、背景故事……本质都是同一种节点：各自携带字段、状态与关系。类型只是标签，可以随时添加或移除。
      </p>
    </div>

    <NodeCollection
      :project-id="projectId"
      class="mt-6"
    />
  </div>
</template>
