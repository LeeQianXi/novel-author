<script setup lang="ts">
defineProps<{
  label: string
  value: string
  icon?: string
}>()
</script>

<template>
  <UPageCard variant="soft">
    <div class="flex items-center justify-between gap-3">
      <span class="text-xs text-muted">{{ label }}</span>
      <UIcon
        v-if="icon"
        :name="icon"
        class="size-4 text-dimmed"
      />
    </div>

    <p class="mt-1.5 font-serif text-xl font-semibold text-highlighted">
      {{ value }}
    </p>
  </UPageCard>
</template>
