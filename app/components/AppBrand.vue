<!-- 应用品牌标识。 -->
<script setup lang="ts">
defineProps<{
  /** 侧栏折叠态。 */
  collapsed?: boolean
}>()
</script>

<template>
  <NuxtLink
    to="/"
    class="app-brand"
    :aria-label="collapsed ? '返回工作台' : undefined"
  >
    <span class="app-brand__mark">
      <UIcon
        name="i-lucide-feather"
        class="app-brand__glyph"
      />
    </span>
    <span
      v-if="!collapsed"
      class="app-brand__text"
    >
      <span class="app-brand__name">墨案</span>
      <span class="app-brand__tagline">NOVEL AUTHOR</span>
    </span>
  </NuxtLink>
</template>

<style scoped>
.app-brand {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  border-radius: 0.5rem;
  outline: none;
}

.app-brand:focus-visible {
  box-shadow: 0 0 0 2px color-mix(in oklab, var(--ui-primary) 40%, transparent);
}

.app-brand__mark {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.5rem;
  background-color: var(--ui-primary);
  color: var(--ui-text-inverted);
  box-shadow: 0 1px 2px color-mix(in oklab, var(--ui-text-highlighted) 18%, transparent);
}

.app-brand__glyph {
  width: 1.125rem;
  height: 1.125rem;
}

.app-brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1;
}

.app-brand__name {
  font-family: var(--font-serif);
  font-size: 1rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--ui-text-highlighted);
}

.app-brand__tagline {
  margin-top: 0.3rem;
  font-size: 0.625rem;
  letter-spacing: 0.2em;
  color: var(--ui-text-dimmed);
}
</style>
