<!-- 展示小说封面。 -->
<script setup lang="ts">
import type { Project } from '~/types/studio'
import { COVER_CLASS, PROJECT_GENRE_LABELS, PROJECT_STATUS_META } from '~/utils/studio'

const props = withDefaults(defineProps<{
  /** 项目。 */
  project: Pick<Project, 'title' | 'genre' | 'cover' | 'status'>
  /** 大小。 */
  size?: 'sm' | 'md' | 'lg'
  /** compact。 */
  compact?: boolean
}>(), {
  size: 'md',
  compact: false
})

const coverClass = computed(() => COVER_CLASS[props.project.cover])
const statusLabel = computed(() => PROJECT_STATUS_META[props.project.status]?.label)
const initial = computed(() => props.project.title.trim().slice(0, 1) || '书')
</script>

<template>
  <div
    class="book-cover"
    :class="[coverClass, `book-cover--${size}`, { 'book-cover--compact': compact }]"
    :style="compact ? { width: '1.85rem', aspectRatio: '3 / 4', flexShrink: 0 } : undefined"
    :aria-hidden="compact ? 'true' : undefined"
  >
    <span
      class="book-cover__spine"
      aria-hidden="true"
    />

    <div class="book-cover__face">
      <span
        v-if="compact"
        class="book-cover__initial"
      >
        {{ initial }}
      </span>

      <template v-else>
        <div class="book-cover__top">
          <span class="book-cover__genre">{{ PROJECT_GENRE_LABELS[project.genre] }}</span>
          <span
            v-if="statusLabel"
            class="book-cover__status"
          >
            {{ statusLabel }}
          </span>
        </div>

        <p class="book-cover__title">
          {{ project.title }}
        </p>

        <div class="book-cover__brand">
          <span
            class="book-cover__rule"
            aria-hidden="true"
          />
          <span>墨案</span>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.book-cover {
  --book-pad: 0.7rem;
  --book-spine: 0.7rem;
  --book-title: 0.95rem;
  --book-meta: 0.55rem;

  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  border-radius: 0.2rem 0.55rem 0.55rem 0.2rem;
  box-shadow:
    1px 1px 0 0 var(--book-page),
    2px 2px 0 0 color-mix(in oklab, var(--book-page) 82%, black),
    0 12px 22px -8px var(--book-shadow);
  isolation: isolate;
}

.book-cover::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  background:
    linear-gradient(118deg, rgb(255 255 255 / 20%), transparent 36%),
    linear-gradient(0deg, rgb(0 0 0 / 8%), transparent 45%);
  pointer-events: none;
}

.book-cover--sm {
  --book-pad: 0.45rem;
  --book-spine: 0.45rem;
  --book-title: 0.7rem;
  --book-meta: 0.45rem;
}

.book-cover--lg {
  --book-pad: 1rem;
  --book-spine: 0.85rem;
  --book-title: 1.35rem;
  --book-meta: 0.65rem;
}

.book-cover__spine {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: 2;
  width: var(--book-spine);
  background: linear-gradient(
    90deg,
    rgb(0 0 0 / 26%),
    rgb(255 255 255 / 18%) 46%,
    rgb(0 0 0 / 10%) 72%,
    transparent
  );
  box-shadow: inset -1px 0 1px rgb(255 255 255 / 18%);
}

.book-cover__face {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 100%;
  padding: var(--book-pad) var(--book-pad) var(--book-pad) calc(var(--book-spine) + 0.45rem);
}

.book-cover__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.25rem;
}

.book-cover__genre {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--book-meta);
  font-weight: 500;
  letter-spacing: 0.08em;
  color: color-mix(in oklab, var(--ui-text) 80%, transparent);
}

.book-cover__status {
  flex-shrink: 0;
  padding: 0.1rem 0.3rem;
  border: 1px solid color-mix(in oklab, var(--ui-text-highlighted) 18%, transparent);
  border-radius: 999px;
  background-color: color-mix(in oklab, var(--ui-bg) 34%, transparent);
  font-size: calc(var(--book-meta) - 0.05rem);
  line-height: 1.35;
  color: var(--ui-text-highlighted);
  white-space: nowrap;
}

.book-cover__title {
  display: -webkit-box;
  margin-top: 0.35rem;
  overflow: hidden;
  font-family: var(--font-serif);
  font-size: var(--book-title);
  font-weight: 600;
  line-height: 1.45;
  letter-spacing: 0.02em;
  color: var(--ui-text-highlighted);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

@media (min-width: 640px) {
  .book-cover--md {
    --book-title: 1rem;
  }
}

.book-cover__brand {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  font-size: var(--book-meta);
  letter-spacing: 0.24em;
  color: color-mix(in oklab, var(--ui-text-highlighted) 76%, transparent);
}

.book-cover__rule {
  display: block;
  width: 100%;
  height: 1px;
  background-color: color-mix(in oklab, var(--ui-text-highlighted) 24%, transparent);
}

.book-cover__initial {
  font-family: var(--font-serif);
  font-size: calc(var(--book-title) * 1.1);
  font-weight: 600;
  color: var(--ui-text-highlighted);
}

.book-cover--compact .book-cover__face {
  align-items: center;
  justify-content: center;
  padding: 0.3rem;
  text-align: center;
}

.book-cover--compact {
  flex-shrink: 0;
  width: 1.85rem;
}
</style>
