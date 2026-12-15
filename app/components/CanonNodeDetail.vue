<script setup lang="ts">
import type { CanonNode, Level, NodeType } from '~/types/studio'
import { formatNodeFieldValue } from '~/utils/studio'

const props = defineProps<{
  node: CanonNode
  nodeType?: NodeType
  level?: Level
}>()

const fieldRows = computed(() => {
  const fields = props.nodeType?.fields ?? []
  const rows = fields.map(field => ({
    key: field.key,
    label: field.label,
    required: field.required,
    value: formatNodeFieldValue(props.node.data[field.key])
  }))
  const definedKeys = new Set(fields.map(field => field.key))
  for (const [key, value] of Object.entries(props.node.data)) {
    if (!definedKeys.has(key)) {
      rows.push({
        key,
        label: key,
        required: false,
        value: formatNodeFieldValue(value)
      })
    }
  }
  return rows
})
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
        v-if="level"
        color="neutral"
        variant="subtle"
      >
        {{ level.name }} · L{{ level.level }}
      </UBadge>
      <code class="text-[11px] text-dimmed">{{ node.id }}</code>
    </div>

    <p
      v-if="node.description"
      class="text-sm leading-6 text-muted"
    >
      {{ node.description }}
    </p>

    <section v-if="fieldRows.length">
      <h4 class="mb-3 text-xs font-semibold tracking-wider text-dimmed">
        字段数据
      </h4>
      <dl class="grid gap-2 sm:grid-cols-2">
        <div
          v-for="row in fieldRows"
          :key="row.key"
          class="rounded-lg bg-elevated/60 px-3 py-2"
        >
          <dt class="flex flex-wrap items-center gap-1.5 text-xs text-dimmed">
            <span>{{ row.label }}</span>
            <span
              v-if="row.required"
              class="text-error"
            >*</span>
            <code class="text-[10px]">{{ row.key }}</code>
          </dt>
          <dd class="mt-1 whitespace-pre-wrap break-words text-sm text-default">
            {{ row.value }}
          </dd>
        </div>
      </dl>
    </section>
  </div>
</template>
