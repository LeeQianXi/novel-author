<!-- 提供应用默认布局。 -->
<template>
  <div class="min-h-dvh bg-default">
    <AppHeader />
    <UMain class="min-w-0">
      <slot />
    </UMain>
  </div>
</template>
