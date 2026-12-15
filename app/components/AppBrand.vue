<template>
  <NuxtLink
    to="/"
    class="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
  >
    <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-inverted shadow-sm">
      <UIcon
        name="i-lucide-feather"
        class="size-4.5"
      />
    </span>
    <span class="flex flex-col leading-none">
      <span class="font-serif text-base font-semibold tracking-wide text-highlighted">墨案</span>
      <span class="mt-1 text-[10px] tracking-[0.2em] text-dimmed">NOVEL AUTHOR</span>
    </span>
  </NuxtLink>
</template>
