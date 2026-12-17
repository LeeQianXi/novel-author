<!-- 展示角色模型配置。 -->
<script setup lang="ts">
import { computed } from 'vue'
import type { RoleBinding } from '~/types/studio'
import { EMBEDDING_DIMENSIONS, EMBEDDING_ROLE } from '~/types/enums'
import { ROLE_LABELS } from '~/utils/studio'

const props = defineProps<{
  /** 绑定。 */
  binding: RoleBinding
  /** 模型条目列表。 */
  modelItems: { label: string, value: string }[]
}>()

const emit = defineEmits<{ patch: [patch: { primary?: string, backup?: string }] }>()

const isEmbedding = computed(() => props.binding.role === EMBEDDING_ROLE)
</script>

<template>
  <UPageCard
    :title="ROLE_LABELS[binding.role]"
    :description="binding.output"
    :ui="{ header: 'w-full' }"
  >
    <template #header>
      <div class="flex w-full items-center justify-between gap-2">
        <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <UIcon
            name="i-lucide-bot"
            class="size-4"
          />
        </span>
        <UBadge
          color="neutral"
          variant="subtle"
          size="xs"
        >
          {{ binding.permission }}
        </UBadge>
      </div>
    </template>

    <template #footer>
      <div
        class="grid w-full gap-3"
        :class="isEmbedding ? 'grid-cols-1' : 'grid-cols-2'"
      >
        <UFormField label="主模型">
          <USelect
            :model-value="binding.primary"
            :items="modelItems"
            class="w-full"
            @update:model-value="value => emit('patch', { primary: String(value) })"
          />
        </UFormField>
        <UFormField
          v-if="!isEmbedding"
          label="备用模型"
        >
          <USelect
            :model-value="binding.backup"
            :items="modelItems"
            class="w-full"
            @update:model-value="value => emit('patch', { backup: String(value) })"
          />
        </UFormField>
      </div>
      <p
        v-if="isEmbedding"
        class="mt-3 text-xs text-dimmed"
      >
        向量化只绑定一个主模型，固定输出 {{ EMBEDDING_DIMENSIONS }} 维向量。
      </p>
    </template>
  </UPageCard>
</template>
