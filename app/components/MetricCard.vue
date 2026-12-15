<script setup lang="ts">
defineProps<{
  label: string
  value: string
  hint?: string
  icon?: string
}>()
</script>

<template>
  <div class="rounded-xl border border-default bg-elevated/60 p-4">
    <div class="flex items-center justify-between gap-3">
      <span class="text-xs text-muted">{{ label }}</span>
      <UIcon
        v-if="icon"
        :name="icon"
        class="size-4 text-dimmed"
      />
    </div>
    <p class="mt-2 font-serif text-2xl font-semibold text-highlighted">
      {{ value }}
    </p>
    <p
      v-if="hint"
      class="mt-1 text-xs text-dimmed"
    >
      {{ hint }}
    </p>
  </div>
</template>
