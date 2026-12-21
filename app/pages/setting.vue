<!-- 提供工作台设置页的外壳与内容面板。 -->
<script setup lang="ts">
useHead({ title: '工作台设置' })
</script>

<template>
  <UDashboardPanel id="setting-panel">
    <template #header>
      <UDashboardNavbar title="工作台设置">
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <NuxtPage />
    </template>
  </UDashboardPanel>
</template>
