<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { Expand, Fold, Grid, Menu as MenuIcon, Setting } from '@element-plus/icons-vue'
import type { CategoryId } from '@/core/types'
import { categories, getTool, iconMap, stats, toolsOfCategory } from '@/core/registry'

const props = defineProps<{ collapsed: boolean }>()
const emit = defineEmits<{
  'update:collapsed': [value: boolean]
  'toggle-mobile': []
}>()

const route = useRoute()
const ordered = computed(() => [...categories].sort((a, b) => a.order - b.order))

const activeToolCategory = computed<CategoryId | undefined>(() => {
  if (!route.path.startsWith('/t/')) return undefined
  return getTool(route.path.slice(3))?.category
})

function isActiveCategory(id: CategoryId): boolean {
  return route.path === `/c/${id}` || activeToolCategory.value === id
}
</script>

<template>
  <aside
    class="flex h-full flex-col border-r border-[var(--ct-border)] bg-[var(--ct-bg-elevated)] transition-[width] duration-200"
    :style="{ width: props.collapsed ? '64px' : '264px' }"
  >
    <div class="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--ct-border)] px-3">
      <el-button text :icon="MenuIcon" class="lg:!hidden" @click="emit('toggle-mobile')" />

      <RouterLink v-if="!props.collapsed" to="/" class="flex min-w-0 flex-1 items-center gap-2">
        <span
          class="grid size-7 shrink-0 place-items-center rounded-lg bg-brand-500 text-sm font-bold text-white"
        >
          云
        </span>
        <span class="truncate text-[15px] font-semibold tracking-tight">云工具集</span>
      </RouterLink>
      <div v-else class="flex w-full justify-center">
        <span
          class="grid size-7 place-items-center rounded-lg bg-brand-500 text-sm font-bold text-white"
        >
          云
        </span>
      </div>

      <el-button
        v-if="!props.collapsed"
        text
        :icon="Fold"
        class="ml-auto !hidden lg:!inline-flex"
        @click="emit('update:collapsed', true)"
      />
      <el-button
        v-else
        text
        :icon="Expand"
        class="!hidden !px-0 lg:!inline-flex"
        @click="emit('update:collapsed', false)"
      />
    </div>

    <nav class="min-h-0 flex-1 overflow-y-auto px-2 py-3">
      <RouterLink
        to="/"
        class="mb-2 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors"
        :class="
          route.path === '/'
            ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
            : 'text-[var(--ct-text-secondary)] hover:bg-[var(--ct-bg-muted)] hover:text-[var(--ct-text)]'
        "
      >
        <el-icon :size="16"><Grid /></el-icon>
        <span v-if="!props.collapsed">全部工具</span>
      </RouterLink>

      <div v-for="category in ordered" :key="category.id" class="mb-0.5">
        <RouterLink
          :to="`/c/${category.id}`"
          class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors"
          :class="
            isActiveCategory(category.id)
              ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
              : 'text-[var(--ct-text-secondary)] hover:bg-[var(--ct-bg-muted)] hover:text-[var(--ct-text)]'
          "
          :title="props.collapsed ? category.name : undefined"
        >
          <el-icon :size="16">
            <component :is="iconMap[category.icon]" />
          </el-icon>
          <span v-if="!props.collapsed" class="flex-1 truncate">{{ category.name }}</span>
          <span
            v-if="!props.collapsed"
            class="ct-mono rounded-full bg-[var(--ct-bg-muted)] px-1.5 py-0.5 text-[10px] text-[var(--ct-text-muted)]"
          >
            {{ toolsOfCategory(category.id).length }}
          </span>
        </RouterLink>

        <div
          v-if="!props.collapsed && isActiveCategory(category.id)"
          class="mb-1.5 ml-[19px] border-l border-[var(--ct-border)] pl-2"
        >
          <RouterLink
            v-for="tool in toolsOfCategory(category.id)"
            :key="tool.id"
            :to="`/t/${tool.id}`"
            class="block truncate rounded-md px-2 py-1.5 text-xs transition-colors"
            :class="
              route.path === `/t/${tool.id}`
                ? 'font-medium text-brand-600 dark:text-brand-400'
                : 'text-[var(--ct-text-muted)] hover:bg-[var(--ct-bg-muted)] hover:text-[var(--ct-text)]'
            "
          >
            {{ tool.name }}
          </RouterLink>
        </div>
      </div>

      <RouterLink
        to="/settings"
        class="mt-2 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors"
        :class="
          route.path === '/settings'
            ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400'
            : 'text-[var(--ct-text-secondary)] hover:bg-[var(--ct-bg-muted)] hover:text-[var(--ct-text)]'
        "
      >
        <el-icon :size="16"><Setting /></el-icon>
        <span v-if="!props.collapsed">运行设置</span>
      </RouterLink>
    </nav>

    <footer
      v-if="!props.collapsed"
      class="shrink-0 border-t border-[var(--ct-border)] px-4 py-2.5 text-[11px] text-[var(--ct-text-muted)]"
    >
      {{ stats.categories }} 个分类 · {{ stats.tools }} 个工具
    </footer>
  </aside>
</template>
