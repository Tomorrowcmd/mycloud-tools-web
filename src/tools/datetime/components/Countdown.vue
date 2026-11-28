<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { ToolDefinition } from '@/core/types'
import type { ToolRunner } from '@/composables/useToolRunner'
import { copyText } from '@/lib/common'
import { dayjs, describeDuration, WEEKDAY_CN } from '../lib'

defineProps<{ tool: ToolDefinition; runner: ToolRunner }>()

const target = ref(dayjs().add(7, 'day').format('YYYY-MM-DD HH:mm:ss'))
const start = ref(dayjs().format('YYYY-MM-DD HH:mm:ss'))
const label = ref('目标时刻')
const now = ref(Date.now())
let timer: number | undefined

onMounted(() => {
  timer = window.setInterval(() => {
    now.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  window.clearInterval(timer)
})

const targetTime = computed(() => dayjs(target.value))
const startTime = computed(() => dayjs(start.value))
const valid = computed(() => targetTime.value.isValid())

const remaining = computed(() => targetTime.value.valueOf() - now.value)
const finished = computed(() => valid.value && remaining.value <= 0)

const parts = computed(() => {
  const abs = Math.abs(remaining.value)
  return {
    days: Math.floor(abs / 86_400_000),
    hours: Math.floor((abs % 86_400_000) / 3_600_000),
    minutes: Math.floor((abs % 3_600_000) / 60_000),
    seconds: Math.floor((abs % 60_000) / 1000),
  }
})

const progress = computed(() => {
  if (!valid.value || !startTime.value.isValid()) return 0
  const total = targetTime.value.valueOf() - startTime.value.valueOf()
  if (total <= 0) return 100
  const passed = now.value - startTime.value.valueOf()
  return Math.min(100, Math.max(0, Math.round((passed / total) * 1000) / 10))
})

const summary = computed(() => {
  if (!valid.value) return '请选择有效的目标时间'
  return finished.value
    ? `${label.value}已到，已过去 ${describeDuration(-remaining.value)}`
    : `距离${label.value}还有 ${describeDuration(remaining.value)}`
})

const presets = [
  { label: '10 分钟后', minutes: 10 },
  { label: '1 小时后', minutes: 60 },
  { label: '明天此时', minutes: 1440 },
  { label: '7 天后', minutes: 10080 },
  { label: '30 天后', minutes: 43200 },
]

function applyPreset(minutes: number): void {
  target.value = dayjs().add(minutes, 'minute').format('YYYY-MM-DD HH:mm:ss')
}

function toMidnight(): void {
  target.value = dayjs().add(1, 'day').startOf('day').format('YYYY-MM-DD HH:mm:ss')
}

function toNewYear(): void {
  target.value = dayjs().add(1, 'year').startOf('year').format('YYYY-MM-DD HH:mm:ss')
}

async function copySummary(): Promise<void> {
  const ok = await copyText(summary.value)
  ElMessage[ok ? 'success' : 'error'](ok ? '已复制倒计时' : '复制失败')
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
    <section class="ct-card flex flex-col gap-4 p-4">
      <div>
        <div class="ct-section-title mb-2">事件名称</div>
        <el-input v-model="label" placeholder="例如：项目上线" />
      </div>
      <div>
        <div class="ct-section-title mb-2">目标时间</div>
        <el-date-picker
          v-model="target"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择目标时间"
          class="!w-full"
        />
        <div class="mt-2 flex flex-wrap gap-1.5">
          <el-button v-for="preset in presets" :key="preset.label" size="small" text @click="applyPreset(preset.minutes)">
            {{ preset.label }}
          </el-button>
          <el-button size="small" text @click="toMidnight">明天零点</el-button>
          <el-button size="small" text @click="toNewYear">明年元旦</el-button>
        </div>
      </div>
      <div>
        <div class="ct-section-title mb-2">起始时间（用于计算进度）</div>
        <el-date-picker
          v-model="start"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择起始时间"
          class="!w-full"
        />
      </div>
      <el-alert v-if="!valid" type="warning" :closable="false" show-icon title="目标时间格式无效" />
    </section>

    <section class="ct-card flex flex-col gap-4 p-4">
      <div class="ct-section-title">{{ label }}</div>
      <div class="grid grid-cols-4 gap-2">
        <div
          v-for="item in [
            { key: '天', value: parts.days },
            { key: '时', value: parts.hours },
            { key: '分', value: parts.minutes },
            { key: '秒', value: parts.seconds },
          ]"
          :key="item.key"
          class="flex flex-col items-center gap-1 rounded-lg border border-(--ct-border) bg-(--ct-bg) py-4"
        >
          <span class="ct-mono text-3xl font-semibold text-(--ct-text)">{{ String(item.value).padStart(2, '0') }}</span>
          <span class="text-xs text-(--ct-text-muted)">{{ item.key }}</span>
        </div>
      </div>

      <div>
        <div class="mb-1 flex items-center justify-between text-xs text-(--ct-text-muted)">
          <span>{{ finished ? '已完成' : '进度' }}</span>
          <span class="ct-mono">{{ progress }}%</span>
        </div>
        <el-progress :percentage="finished ? 100 : progress" :status="finished ? 'success' : undefined" :stroke-width="10" />
      </div>

      <div class="ct-mono rounded-md border border-(--ct-border) bg-(--ct-bg-muted) p-3 text-sm text-(--ct-text)">
        {{ summary }}
      </div>

      <div class="flex flex-wrap gap-2">
        <el-button size="small" @click="copySummary">复制文案</el-button>
        <el-button size="small" @click="now = Date.now()">立即刷新</el-button>
      </div>

      <p class="text-xs leading-5 text-(--ct-text-muted)">
        倒计时在浏览器本地每秒刷新，不依赖后端。目标时间：{{ valid ? `${targetTime.format('YYYY-MM-DD HH:mm:ss')} ${WEEKDAY_CN[targetTime.day()] ?? ''}` : '-' }}。
      </p>
    </section>
  </div>
</template>
