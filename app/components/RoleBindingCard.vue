<script setup lang="ts">
import type { RoleBinding } from '~/types/studio'

defineProps<{
  binding: RoleBinding
  modelItems: { label: string, value: string }[]
}>()

const emit = defineEmits<{ patch: [patch: { primary?: string, backup?: string }] }>()
</script>

<template>
  <UPageCard
    :title="binding.role"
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
      <div class="grid w-full grid-cols-2 gap-3">
        <UFormField label="主模型">
          <USelect
            :model-value="binding.primary"
            :items="modelItems"
            class="w-full"
            @update:model-value="value => emit('patch', { primary: String(value) })"
          />
        </UFormField>
        <UFormField label="备用模型">
          <USelect
            :model-value="binding.backup"
            :items="modelItems"
            class="w-full"
            @update:model-value="value => emit('patch', { backup: String(value) })"
          />
        </UFormField>
      </div>
    </template>
  </UPageCard>
</template>
