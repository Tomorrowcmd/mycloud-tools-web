<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { ToolDefinition } from '@/core/types'
import type { ToolRunner } from '@/composables/useToolRunner'
import { isBackendTool } from '@/core/backend-tools'
import { useAppStore } from '@/stores/app'
import { copyText } from '@/lib/common'
import { dayjs, WEEKDAY_CN, zoneOffsetLabel } from '../lib'

const props = defineProps<{ tool: ToolDefinition; runner: ToolRunner }>()

const app = useAppStore()
/** 该工具后端已实现且开关打开时才做校时 */
const backendMode = computed(() => app.useBackend && isBackendTool(props.tool.id))

const now = ref(Date.now())
const paused = ref(false)
const frozen = ref(Date.now())
let timer: number | undefined

interface ServerClock {
  serverTime: string
  offsetText: string
  timestamp: string
  timezone: string
}

const syncing = ref(false)
const syncError = ref('')
const serverClock = ref<ServerClock | null>(null)

/** 请求后端取一次服务端时间，比对本机时钟偏差 */
async function syncClock(): Promise<void> {
  if (!backendMode.value) return
  syncing.value = true
  syncError.value = ''
  try {
    await props.runner.execute()
    if (props.runner.source !== 'backend') {
      serverClock.value = null
      syncError.value = props.runner.error || props.runner.warning || '后端未响应，已回退本地计算'
      return
    }
    const data = props.runner.results as Record<string, unknown>
    serverClock.value = {
      serverTime: String(data['serverTime'] ?? ''),
      offsetText: String(data['offsetText'] ?? ''),
      timestamp: String(data['timestamp'] ?? ''),
      timezone: String(data['timezone'] ?? ''),
    }
  } finally {
    syncing.value = false
  }
}

watch(backendMode, (active) => {
  if (active) void syncClock()
  else {
    serverClock.value = null
    syncError.value = ''
  }
})

function tick(): void {
  if (paused.value) return
  now.value = Date.now()
}

onMounted(() => {
  timer = window.setInterval(tick, 1000)
  if (backendMode.value) void syncClock()
})

onBeforeUnmount(() => {
  window.clearInterval(timer)
})

function togglePause(): void {
  if (!paused.value) frozen.value = now.value
  paused.value = !paused.value
  if (!paused.value) now.value = Date.now()
}

const current = computed(() => (paused.value ? frozen.value : now.value))
const zone = dayjs.tz.guess()

const rows = computed(() => {
  const time = dayjs(current.value)
  return [
    { label: 'Unix 秒', value: String(time.unix()) },
    { label: 'Unix 毫秒', value: String(time.valueOf()) },
    { label: '本地时间', value: time.format('YYYY-MM-DD HH:mm:ss') },
    { label: 'ISO 8601', value: time.format() },
    { label: 'UTC 时间', value: time.utc().format('YYYY-MM-DD HH:mm:ss') },
    { label: '星期', value: WEEKDAY_CN[time.day()] ?? '' },
    { label: '时区', value: `${zone}（${zoneOffsetLabel(zone, time)}）` },
    { label: '当年第几天', value: String(time.dayOfYear()) },
    { label: '第几周', value: String(time.isoWeek()) },
    { label: 'RFC 2822', value: time.format('ddd, DD MMM YYYY HH:mm:ss ZZ') },
  ]
})

async function copy(value: string): Promise<void> {
  const ok = await copyText(value)
  ElMessage[ok ? 'success' : 'error'](ok ? '已复制' : '复制失败')
}

const lookupInput = ref('')
const lookupResult = ref('')

function lookup(): void {
  const raw = lookupInput.value.trim()
  if (raw === '') {
    lookupResult.value = ''
    return
  }
  const numeric = /^-?\d+$/.test(raw)
  const time = numeric
    ? dayjs(raw.length > 11 ? Number(raw) : Number(raw) * 1000)
    : dayjs(raw)
  lookupResult.value = time.isValid()
    ? `${time.format('YYYY-MM-DD HH:mm:ss')} · ${WEEKDAY_CN[time.day()] ?? ''} · ${time.toISOString()}`
    : '无法识别的时间'
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <section class="ct-card flex flex-col items-center gap-3 p-6">
      <div class="ct-mono text-4xl font-semibold tracking-tight text-(--ct-text) sm:text-5xl">
        {{ String(dayjs(current).unix()) }}
      </div>
      <div class="ct-mono text-sm text-(--ct-text-secondary)">{{ dayjs(current).format('YYYY-MM-DD HH:mm:ss') }}</div>
      <div class="flex flex-wrap items-center justify-center gap-2">
        <el-button size="small" :type="paused ? 'primary' : 'default'" @click="togglePause">
          {{ paused ? '继续' : '暂停' }}
        </el-button>
        <el-button size="small" @click="copy(String(dayjs(current).unix()))">复制秒</el-button>
        <el-button size="small" @click="copy(String(current))">复制毫秒</el-button>
        <el-button size="small" @click="copy(dayjs(current).format())">复制 ISO</el-button>
      </div>
      <p class="text-xs text-(--ct-text-muted)">
        当前时区 {{ zone }}（{{ zoneOffsetLabel(zone, dayjs(current)) }}），每秒自动刷新，计时由本机时钟驱动。
      </p>
    </section>

    <section v-if="backendMode" class="ct-card flex flex-col gap-3 p-4">
      <div class="flex items-center justify-between gap-3">
        <div class="ct-section-title">服务端校时</div>
        <el-button size="small" text type="primary" :loading="syncing" @click="syncClock">
          重新校时
        </el-button>
      </div>
      <el-alert v-if="syncError" :title="syncError" type="error" :closable="false" show-icon />
      <div v-else-if="serverClock" class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <div class="text-xs text-(--ct-text-muted)">服务端时间</div>
          <div class="ct-mono mt-0.5 text-sm text-(--ct-text)">{{ serverClock.serverTime || '-' }}</div>
        </div>
        <div>
          <div class="text-xs text-(--ct-text-muted)">本机偏差</div>
          <div class="mt-0.5 text-sm text-(--ct-text)">{{ serverClock.offsetText || '无偏差数据' }}</div>
        </div>
        <div>
          <div class="text-xs text-(--ct-text-muted)">服务端时区</div>
          <div class="ct-mono mt-0.5 text-sm text-(--ct-text)">{{ serverClock.timezone || '-' }}</div>
        </div>
      </div>
      <div v-else class="text-xs text-(--ct-text-muted)">正在获取服务端时间…</div>
      <p class="text-xs text-(--ct-text-muted)">
        上方计时器仍由本机时钟每秒刷新，校时结果用于判断本机时间是否走偏（数据来自后端
        <code class="ct-mono">GET {{ tool.api.path }}</code>）。
      </p>
    </section>

    <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <section class="ct-card p-4">
        <div class="ct-section-title mb-3">各种表示形式</div>
        <div class="flex flex-col divide-y divide-(--ct-border)">
          <div v-for="row in rows" :key="row.label" class="group flex items-center gap-3 py-2">
            <span class="w-24 shrink-0 text-xs text-(--ct-text-muted)">{{ row.label }}</span>
            <span class="ct-mono flex-1 break-all text-sm text-(--ct-text)">{{ row.value }}</span>
            <el-button size="small" text type="primary" @click="copy(row.value)">复制</el-button>
          </div>
        </div>
      </section>

      <section class="ct-card flex flex-col gap-3 p-4">
        <div class="ct-section-title">时间戳反查</div>
        <el-input v-model="lookupInput" placeholder="输入 Unix 时间戳（秒或毫秒）或日期字符串" clearable @keyup.enter="lookup">
          <template #append>
            <el-button @click="lookup">查询</el-button>
          </template>
        </el-input>
        <div v-if="lookupResult" class="ct-mono rounded-md border border-(--ct-border) bg-(--ct-bg) p-3 text-sm text-(--ct-text)">
          {{ lookupResult }}
        </div>
        <div class="text-xs text-(--ct-text-muted)">
          需要更完整的转换请使用「时间戳转日期」与「日期转时间戳」工具。
        </div>
      </section>
    </div>
  </div>
</template>
