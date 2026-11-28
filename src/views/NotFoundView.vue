<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <el-result icon="info" title="404" sub-title="页面走丢了">
    <template #extra>
      <RouterLink to="/"><el-button type="primary">返回首页</el-button></RouterLink>
    </template>
  </el-result>
</template>
