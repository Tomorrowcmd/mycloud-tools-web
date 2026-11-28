<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ArrowRight } from '@element-plus/icons-vue'
import type { CategoryId } from '@/core/types'
import { getCategory, iconMap, toolsOfCategory } from '@/core/registry'
import { useAppStore } from '@/stores/app'

const route = useRoute()
const app = useAppStore()

const categoryId = computed(() => route.params['categoryId'] as CategoryId)
const category = computed(() => getCategory(categoryId.value))
const list = computed(() => toolsOfCategory(categoryId.value))
</script>

<template>
  <div v-if="category" class="flex flex-col gap-5">
    <nav class="flex items-center gap-1.5 text-xs text-[var(--ct-text-muted)]">
      <RouterLink to="/" class="transition-colors hover:text-brand-500">首页</RouterLink>
      <el-icon :size="11"><ArrowRight /></el-icon>
      <span class="text-[var(--ct-text-secondary)]">{{ category.name }}</span>
    </nav>

    <header class="ct-card flex items-center gap-4 p-5">
      <span
        class="grid size-12 shrink-0 place-items-center rounded-xl text-white"
        :style="{ backgroundColor: category.accent }"
      >
        <el-icon :size="24">
          <component :is="iconMap[category.icon]" />
        </el-icon>
      </span>
      <div class="min-w-0">
        <h1 class="text-lg font-semibold">{{ category.name }}</h1>
        <p class="mt-0.5 text-[13px] text-[var(--ct-text-secondary)]">{{ category.description }}</p>
      </div>
      <el-tag class="ml-auto shrink-0" type="info" effect="plain" round>
        {{ list.length }} 个工具
      </el-tag>
    </header>

    <section class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <RouterLink v-for="tool in list" :key="tool.id" :to="`/t/${tool.id}`" class="ct-tool-card">
        <div class="flex items-center justify-between gap-2">
          <h2 class="truncate text-sm font-semibold text-[var(--ct-text)]">{{ tool.name }}</h2>
          <el-tag
            size="small"
            :type="app.useBackend ? 'warning' : 'success'"
            effect="plain"
            class="shrink-0 !px-1.5"
          >
            {{ tool.api.method }}
          </el-tag>
        </div>
        <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ct-text-secondary)]">
          {{ tool.description }}
        </p>
        <code class="ct-mono mt-2 block truncate text-[11px] text-[var(--ct-text-muted)]">
          {{ tool.api.path }}
        </code>
      </RouterLink>
    </section>
  </div>

  <el-result v-else icon="warning" title="分类不存在" sub-title="请从左侧导航选择一个分类">
    <template #extra>
      <RouterLink to="/"><el-button type="primary">返回首页</el-button></RouterLink>
    </template>
  </el-result>
</template>
