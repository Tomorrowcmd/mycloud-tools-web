<script setup lang="ts">
import { computed } from 'vue'
import { Moon, Sunny } from '@element-plus/icons-vue'
import { stats } from '@/core/registry'
import { useAppStore } from '@/stores/app'

const app = useAppStore()
const themeIcon = computed(() => (app.isDark ? Sunny : Moon))
</script>

<template>
  <header
    class="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-[var(--ct-border)] px-4 backdrop-blur-md lg:px-6"
    style="background-color: var(--ct-header-bg)"
  >
    <div class="min-w-0 flex-1">
      <span class="hidden text-[13px] text-[var(--ct-text-secondary)] sm:inline">
        一站式在线开发工具箱 · 共
        <b class="ct-mono text-[var(--ct-text)]">{{ stats.tools }}</b>
        个工具
      </span>
    </div>

    <el-tooltip
      :content="app.useBackend ? '当前：请求 Go 后端接口' : '当前：浏览器本地计算'"
      placement="bottom"
    >
      <RouterLink
        to="/settings"
        class="flex items-center gap-1.5 rounded-full border border-[var(--ct-border)] px-2.5 py-1 text-[11px] transition-colors hover:border-brand-400"
        :class="app.useBackend ? 'text-amber-500' : 'text-emerald-500'"
      >
        <span class="size-1.5 rounded-full" :class="app.useBackend ? 'bg-amber-500' : 'bg-emerald-500'" />
        {{ app.useBackend ? 'API 模式' : '本地模式' }}
      </RouterLink>
    </el-tooltip>

    <el-tooltip :content="app.isDark ? '切换到亮色主题' : '切换到暗色主题'" placement="bottom">
      <el-button text circle :icon="themeIcon" @click="app.toggleTheme()" />
    </el-tooltip>
  </header>
</template>
