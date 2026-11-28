<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { getTool } from '@/core/registry'
import ToolPage from '@/components/tool/ToolPage.vue'

const route = useRoute()
const tool = computed(() => getTool(String(route.params['toolId'] ?? '')))
</script>

<template>
  <ToolPage v-if="tool" :key="tool.id" :tool="tool" />

  <el-result v-else icon="warning" title="工具不存在" sub-title="该工具可能已下线，请从导航重新选择">
    <template #extra>
      <RouterLink to="/"><el-button type="primary">返回首页</el-button></RouterLink>
    </template>
  </el-result>
</template>
