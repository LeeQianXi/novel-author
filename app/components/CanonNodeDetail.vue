<script setup lang="ts">
import type { CanonNode } from '~/types/studio'
import { EDGE_CLASS_META } from '~/utils/studio'

const props = defineProps<{ node: CanonNode }>()
const store = useStudioStore()

const nodeType = computed(() => store.nodeTypeById(props.node.typeId))

const relations = computed(() => props.node.relations.map(relation => ({
  ...relation,
  target: store.nodeById(relation.targetId)?.name ?? relation.targetId
})))
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center gap-2">
      <UIcon
        v-if="nodeType"
        :name="nodeType.icon"
        class="size-4 text-dimmed"
      />
      <UBadge
        :color="nodeType?.color ?? 'neutral'"
        variant="subtle"
      >
        {{ nodeType?.name ?? '未分类' }}
      </UBadge>
      <UBadge
        :color="node.status === '正典' ? 'success' : 'warning'"
        variant="outline"
      >
        {{ node.status }}
      </UBadge>
      <span class="text-xs text-dimmed">v{{ node.version }} · 作用域 {{ node.scope }}</span>
    </div>

    <p class="text-sm leading-6 text-muted">
      {{ node.summary }}
    </p>

    <section v-if="node.frontier">
      <h4 class="mb-3 text-xs font-semibold tracking-wider text-dimmed">
        剧情线 FRONTIER
      </h4>
      <div class="rounded-lg border border-default bg-elevated/60 p-3">
        <div class="grid gap-2 text-sm">
          <div class="flex gap-3">
            <span class="w-16 shrink-0 text-xs text-dimmed">最新推进</span>
            <span class="text-default">{{ node.frontier.latest }}</span>
          </div>
          <div class="flex gap-3">
            <span class="w-16 shrink-0 text-xs text-dimmed">下一步</span>
            <span class="text-default">{{ node.frontier.next }}</span>
          </div>
        </div>
        <div
          v-if="node.frontier.obligations.length"
          class="mt-3 border-t border-default pt-3"
        >
          <p class="text-xs text-dimmed">
            未满足义务
          </p>
          <ul class="mt-1.5 space-y-1 text-sm text-default">
            <li
              v-for="item in node.frontier.obligations"
              :key="item"
              class="flex gap-2"
            >
              <UIcon
                name="i-lucide-circle-dashed"
                class="mt-0.5 size-3.5 shrink-0 text-warning"
              />
              <span>{{ item }}</span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section v-if="node.stateFields?.length">
      <h4 class="mb-3 text-xs font-semibold tracking-wider text-dimmed">
        动态状态
      </h4>
      <dl class="grid gap-2 sm:grid-cols-2">
        <div
          v-for="field in node.stateFields"
          :key="field.label"
          class="rounded-lg bg-elevated/60 px-3 py-2"
        >
          <dt class="text-xs text-dimmed">
            {{ field.label }}
          </dt>
          <dd class="mt-0.5 text-sm text-default">
            {{ field.value }}
          </dd>
        </div>
      </dl>
    </section>

    <section v-if="node.staticFields?.length">
      <h4 class="mb-3 text-xs font-semibold tracking-wider text-dimmed">
        静态设定
      </h4>
      <dl class="space-y-2">
        <div
          v-for="field in node.staticFields"
          :key="field.label"
          class="flex gap-3 text-sm"
        >
          <dt class="w-14 shrink-0 text-dimmed">
            {{ field.label }}
          </dt>
          <dd class="text-default">
            {{ field.value }}
          </dd>
        </div>
      </dl>
    </section>

    <section v-if="relations.length">
      <h4 class="mb-3 text-xs font-semibold tracking-wider text-dimmed">
        关系
      </h4>
      <ul class="space-y-2">
        <li
          v-for="relation in relations"
          :key="`${relation.type}-${relation.targetId}`"
          class="flex items-center gap-2 rounded-lg border border-default px-3 py-2 text-sm"
        >
          <UBadge
            :color="EDGE_CLASS_META[relation.edgeClass].color"
            variant="subtle"
            size="sm"
          >
            {{ EDGE_CLASS_META[relation.edgeClass].label }}
          </UBadge>
          <span class="shrink-0 text-muted">{{ relation.label }}</span>
          <UIcon
            name="i-lucide-arrow-right"
            class="size-3.5 shrink-0 text-dimmed"
          />
          <span class="truncate text-default">{{ relation.target }}</span>
          <code class="ml-auto hidden text-[11px] text-dimmed sm:inline">{{ relation.type }}</code>
        </li>
      </ul>
    </section>

    <section v-if="node.evidence.length">
      <h4 class="mb-3 text-xs font-semibold tracking-wider text-dimmed">
        证据
      </h4>
      <div class="space-y-3">
        <blockquote
          v-for="item in node.evidence"
          :key="item.chapterTitle + item.quote"
          class="rounded-lg border-l-2 border-primary/50 bg-elevated/60 px-3 py-2"
        >
          <p class="text-sm leading-6 text-default">
            {{ item.quote }}
          </p>
          <footer class="mt-1 text-xs text-dimmed">
            {{ item.chapterTitle }}
            <template v-if="item.revision">
              · revision {{ item.revision }}
            </template>
          </footer>
        </blockquote>
      </div>
    </section>
  </div>
</template>
