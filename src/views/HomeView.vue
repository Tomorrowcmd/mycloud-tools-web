<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight } from '@element-plus/icons-vue'
import { categories, iconMap, stats, tools, toolsOfCategory } from '@/core/registry'
import { useAppStore } from '@/stores/app'

const app = useAppStore()
const ordered = computed(() => [...categories].sort((a, b) => a.order - b.order))

const highlights = computed(() =>
  ['amount-to-cn-uppercase', 'password-generator', 'json-format', 'timestamp-to-date'].flatMap(
    (id) => {
      const tool = tools.find((item) => item.id === id)
      return tool ? [tool] : []
    },
  ),
)
</script>

<template>
  <div class="flex flex-col gap-6">
    <section class="ct-card relative overflow-hidden p-6 lg:p-8">
      <div
        class="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full opacity-[0.14] blur-2xl"
        style="background: radial-gradient(circle, #3378ff 0%, transparent 70%)"
      />
      <h1 class="text-2xl font-bold tracking-tight lg:text-3xl">云工具集 CloudTools</h1>
      <p class="mt-2 max-w-2xl text-[13px] leading-relaxed text-[var(--ct-text-secondary)] lg:text-sm">
        面向日常开发与办公场景的在线工具箱，覆盖数字转换、随机生成、编解码、文本处理、时间日期、加密哈希、网络诊断与各类计算器。
        全部工具默认在浏览器本地计算，数据不出本机；也可一键切换到 Go 后端接口模式。
      </p>

      <div class="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div>
          <div class="ct-mono text-2xl font-semibold text-brand-500">{{ stats.tools }}</div>
          <div class="text-xs text-[var(--ct-text-muted)]">工具总数</div>
        </div>
        <div>
          <div class="ct-mono text-2xl font-semibold text-brand-500">{{ stats.categories }}</div>
          <div class="text-xs text-[var(--ct-text-muted)]">功能分类</div>
        </div>
        <div>
          <div class="ct-mono text-2xl font-semibold text-brand-500">{{ stats.tools }}</div>
          <div class="text-xs text-[var(--ct-text-muted)]">后端接口数</div>
        </div>
        <el-tag :type="app.useBackend ? 'warning' : 'success'" effect="light" round>
          {{ app.useBackend ? '后端接口模式' : '浏览器本地模式' }}
        </el-tag>
      </div>

      <div v-if="highlights.length" class="mt-6 flex flex-wrap gap-2">
        <span class="text-xs leading-7 text-[var(--ct-text-muted)]">常用：</span>
        <RouterLink v-for="tool in highlights" :key="tool.id" :to="`/t/${tool.id}`">
          <el-button size="small" plain round>{{ tool.name }}</el-button>
        </RouterLink>
      </div>
    </section>

    <section class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <RouterLink
        v-for="category in ordered"
        :key="category.id"
        :to="`/c/${category.id}`"
        class="ct-card group flex flex-col gap-3 p-5 transition-all hover:-translate-y-0.5 hover:border-brand-400"
      >
        <div class="flex items-start justify-between">
          <span
            class="grid size-10 place-items-center rounded-xl text-white transition-transform group-hover:scale-105"
            :style="{ backgroundColor: category.accent }"
          >
            <el-icon :size="20">
              <component :is="iconMap[category.icon]" />
            </el-icon>
          </span>
          <el-icon
            :size="15"
            class="mt-1 text-[var(--ct-text-muted)] transition-all group-hover:translate-x-0.5 group-hover:text-brand-500"
          >
            <ArrowRight />
          </el-icon>
        </div>
        <div>
          <h2 class="text-[15px] font-semibold">{{ category.name }}</h2>
          <p class="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ct-text-secondary)]">
            {{ category.description }}
          </p>
        </div>
        <div class="mt-auto flex flex-wrap gap-1.5 pt-1">
          <el-tag
            v-for="tool in toolsOfCategory(category.id).slice(0, 3)"
            :key="tool.id"
            size="small"
            type="info"
            effect="plain"
          >
            {{ tool.name }}
          </el-tag>
          <el-tag v-if="toolsOfCategory(category.id).length > 3" size="small" type="info" effect="plain">
            +{{ toolsOfCategory(category.id).length - 3 }}
          </el-tag>
        </div>
      </RouterLink>
    </section>
  </div>
</template>
