<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  Connection,
  Cpu,
  Document,
  MagicStick,
  RefreshLeft,
} from '@element-plus/icons-vue'
import type { ToolDefinition } from '@/core/types'
import { actionTextOf, categoryOf, isAutoRun } from '@/core/registry'
import { useToolRunner } from '@/composables/useToolRunner'
import { isBackendTool } from '@/core/backend-tools'
import { useAppStore } from '@/stores/app'
import FieldRenderer from './FieldRenderer.vue'
import ResultRenderer from './ResultRenderer.vue'
import ApiDialog from './ApiDialog.vue'

const props = defineProps<{ tool: ToolDefinition }>()

const app = useAppStore()
const apiDialog = ref(false)

const runner = ref(useToolRunner(props.tool))

watch(
  () => props.tool,
  (tool) => {
    runner.value = useToolRunner(tool)
    if (isAutoRun(tool)) void runner.value.execute()
  },
)

onMounted(() => {
  if (isAutoRun(props.tool)) void runner.value.execute()
})

const category = computed(() => categoryOf(props.tool))
const actionText = computed(() => actionTextOf(props.tool))

/** 该工具后端已实现且开关打开，才会真正发请求 */
const backendMode = computed(() => app.useBackend && isBackendTool(props.tool.id))
/** 后端失败后已经回退本地，标签要如实反映 */
const fellBack = computed(
  () => backendMode.value && runner.value.executed && runner.value.source === 'local',
)
const auto = computed(() => isAutoRun(props.tool))
const hasResults = computed(() => Object.keys(runner.value.results).length > 0)
</script>

<template>
  <div class="flex flex-col gap-4">
    <header class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <nav class="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ct-text-muted)]">
          <RouterLink to="/" class="transition-colors hover:text-brand-500">首页</RouterLink>
          <el-icon :size="11"><ArrowRight /></el-icon>
          <RouterLink
            v-if="category"
            :to="`/c/${category.id}`"
            class="transition-colors hover:text-brand-500"
          >
            {{ category.name }}
          </RouterLink>
          <el-icon :size="11"><ArrowRight /></el-icon>
          <span class="text-[var(--ct-text-secondary)]">{{ tool.name }}</span>
        </nav>
        <h1 class="text-xl font-semibold tracking-tight text-[var(--ct-text)]">{{ tool.name }}</h1>
        <p class="mt-1 text-[13px] leading-relaxed text-[var(--ct-text-secondary)]">
          {{ tool.description }}
        </p>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <el-tag
          :type="backendMode ? (fellBack ? 'danger' : 'warning') : 'success'"
          effect="light"
          size="small"
          round
          :title="backendMode ? `${tool.api.method} ${tool.api.path}` : '全部在本机浏览器内完成'"
        >
          <el-icon :size="12" class="mr-1">
            <Connection v-if="backendMode" />
            <Cpu v-else />
          </el-icon>
          {{ backendMode ? (fellBack ? '后端失败 · 已回退本地' : '后端接口计算') : '浏览器本地计算' }}
        </el-tag>
        <el-button size="small" text :icon="Document" @click="apiDialog = true">接口说明</el-button>
      </div>
    </header>

    <div v-if="tool.samples?.length" class="flex flex-wrap items-center gap-2">
      <span class="text-xs text-[var(--ct-text-muted)]">示例：</span>
      <el-button
        v-for="sample in tool.samples"
        :key="sample.label"
        size="small"
        plain
        round
        @click="runner.fillSample(sample)"
      >
        {{ sample.label }}
      </el-button>
    </div>

    <component
      :is="tool.component"
      v-if="tool.kind === 'custom' && tool.component"
      :tool="tool"
      :runner="runner"
    />

    <div v-else class="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <section class="ct-card flex flex-col gap-4 p-4 xl:sticky xl:top-[76px]">
        <div class="flex items-center justify-between">
          <h2 class="ct-section-title">输入参数</h2>
          <span v-if="auto" class="text-[11px] text-[var(--ct-text-muted)]">修改后自动执行</span>
        </div>

        <el-form label-position="top" class="tool-form" @submit.prevent>
          <el-row :gutter="14">
            <el-col v-for="field in runner.visibleFields" :key="field.key" :span="field.colSpan ?? 24">
              <el-form-item :required="field.required">
                <template #label>
                  <span class="text-[13px] font-medium text-[var(--ct-text)]">
                    {{ field.label }}
                  </span>
                </template>
                <FieldRenderer v-model="runner.values[field.key]" :field="field" />
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>

        <div class="flex flex-wrap items-center gap-2 border-t border-[var(--ct-border)] pt-3">
          <el-button
            v-if="!auto"
            type="primary"
            :icon="MagicStick"
            :loading="runner.running"
            @click="runner.execute()"
          >
            {{ actionText }}
          </el-button>
          <el-button :icon="RefreshLeft" @click="runner.reset()">重置</el-button>
          <el-button :disabled="!hasResults" @click="runner.copyAll()">复制全部结果</el-button>
        </div>
      </section>

      <section class="ct-card flex flex-col gap-4 p-4">
        <h2 class="ct-section-title">输出结果</h2>

        <el-alert
          v-if="runner.error"
          :title="runner.error"
          type="error"
          show-icon
          :closable="false"
        />
        <el-alert
          v-if="runner.warning"
          :title="runner.warning"
          type="warning"
          show-icon
          :closable="true"
        />

        <div v-loading="runner.running" class="flex min-h-[120px] flex-col gap-4">
          <el-empty
            v-if="!hasResults && !runner.error"
            description="填写左侧参数后查看结果"
            :image-size="72"
          />
          <el-row v-else :gutter="14" class="w-full">
            <el-col
              v-for="result in tool.results"
              :key="result.key"
              :span="result.colSpan ?? 24"
              class="mb-3.5"
            >
              <ResultRenderer :field="result" :value="runner.results[result.key]" />
            </el-col>
          </el-row>
        </div>
      </section>
    </div>

    <el-collapse v-if="tool.docs" class="ct-card px-4">
      <el-collapse-item title="补充说明" name="docs">
        <pre class="ct-mono whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ct-text-secondary)]">{{ tool.docs }}</pre>
      </el-collapse-item>
    </el-collapse>

    <ApiDialog v-model="apiDialog" :tool="tool" />
  </div>
</template>

<style scoped>
/* 标签换行时各列高度不一：让表单项撑满列高、控件贴底，保证同一行输入框水平对齐 */
.tool-form :deep(.el-col) {
  display: flex;
  flex-direction: column;
}

.tool-form :deep(.el-form-item) {
  display: flex;
  flex: 1;
  flex-direction: column;
  margin-bottom: 16px;
}

.tool-form :deep(.el-form-item__content) {
  margin-top: auto;
  min-height: 32px;
}

.tool-form :deep(.el-form-item__label) {
  margin-bottom: 4px !important;
  padding-right: 0;
  line-height: 1.4;
}
</style>
