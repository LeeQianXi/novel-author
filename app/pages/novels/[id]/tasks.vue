<!-- 展示当前作品的任务与审批。 -->
<script setup lang="ts">
const route = useRoute()

const novelId = computed(() => String(route.params.id))
</script>

<template>
  <TaskApprovalWorkspace :novel-id="novelId" />
</template>
