<script setup lang="ts">
import { computed } from 'vue'
import type { ResultField } from '@/core/types'
import { stringifyResult } from '@/lib/common'
import CopyButton from '@/components/ui/CopyButton.vue'

const props = defineProps<{ field: ResultField; value: unknown }>()

const isEmpty = computed(() => {
  const value = props.value
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.length === 0
  if (Array.isArray(value)) return value.length === 0
  if (typeof value === 'object') return Object.keys(value as object).length === 0
  return false
})

const emptyText = computed(() => props.field.emptyText ?? '暂无结果')
const copyable = computed(() => props.field.copyable !== false && !isEmpty.value)
const plainText = computed(() => stringifyResult(props.value))

const rows = computed<Record<string, unknown>[]>(() =>
  Array.isArray(props.value)
    ? (props.value as Record<string, unknown>[]).filter(
        (row) => typeof row === 'object' && row !== null,
      )
    : [],
)

const entries = computed<[string, string][]>(() => {
  const value = props.value
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  return Object.entries(value as Record<string, unknown>).map(([key, item]) => [
    key,
    stringifyResult(item),
  ])
})

const badges = computed<string[]>(() => {
  const value = props.value
  if (Array.isArray(value)) return value.map((item) => stringifyResult(item))
  const text = stringifyResult(value)
  return text ? text.split('\n').filter(Boolean) : []
})

const listItems = computed<string[]>(() =>
  Array.isArray(props.value) ? props.value.map((item) => stringifyResult(item)) : [],
)

const meter = computed(() => {
  const value = props.value as { value?: number; label?: string } | number | undefined
  if (typeof value === 'number') return { value, label: '' }
  return { value: Number(value?.value ?? 0), label: String(value?.label ?? '') }
})

const meterColor = computed(() => {
  if (props.field.meterColor) return props.field.meterColor(meter.value.value)
  const score = meter.value.value
  if (score >= 80) return '#10b981'
  if (score >= 55) return '#f59e0b'
  return '#ef4444'
})
</script>

<template>
  <div class="flex min-w-0 flex-col gap-1.5">
    <div class="flex items-center justify-between gap-2">
      <span class="ct-section-title truncate">{{ field.label }}</span>
      <CopyButton v-if="copyable" :text="plainText" />
    </div>

    <div v-if="isEmpty" class="ct-result-block !py-3 text-center text-[var(--ct-text-muted)]">
      {{ emptyText }}
    </div>

    <template v-else>
      <div v-if="field.kind === 'text'" class="ct-result-block !py-2.5">{{ plainText }}</div>

      <pre v-else-if="field.kind === 'textarea' || field.kind === 'code'" class="ct-result-block max-h-[420px] overflow-auto !whitespace-pre-wrap">{{ plainText }}</pre>

      <!-- eslint-disable-next-line vue/no-v-html -->
      <div
        v-else-if="field.kind === 'html'"
        class="ct-prose max-h-[520px] overflow-auto rounded-[10px] border border-[var(--ct-border)] bg-[var(--ct-bg-elevated)] p-4"
        v-html="plainText"
      />

      <el-table
        v-else-if="field.kind === 'table'"
        :data="rows"
        size="small"
        border
        max-height="420"
        class="w-full"
      >
        <el-table-column
          v-for="column in field.columns ?? []"
          :key="column.key"
          :prop="column.key"
          :label="column.label"
          :width="column.width"
          :class-name="column.mono ? 'ct-mono' : ''"
          show-overflow-tooltip
        />
      </el-table>

      <div
        v-else-if="field.kind === 'kv'"
        class="divide-y divide-[var(--ct-border)] overflow-hidden rounded-[10px] border border-[var(--ct-border)] bg-[var(--ct-bg-muted)]"
      >
        <div v-for="[key, item] in entries" :key="key" class="flex items-start gap-3 px-3.5 py-2">
          <span class="w-32 shrink-0 text-xs leading-5 text-[var(--ct-text-secondary)] sm:w-40">{{ key }}</span>
          <span class="ct-mono min-w-0 flex-1 break-words text-[13px] leading-5">{{ item }}</span>
          <CopyButton :text="item" />
        </div>
      </div>

      <div v-else-if="field.kind === 'badge'" class="flex flex-wrap gap-1.5">
        <el-tag v-for="badge in badges" :key="badge" size="small" type="info" effect="plain">
          {{ badge }}
        </el-tag>
      </div>

      <div v-else-if="field.kind === 'meter'" class="ct-result-block !py-3">
        <div class="mb-1.5 flex items-center justify-between text-xs">
          <span class="text-[var(--ct-text-secondary)]">{{ meter.label }}</span>
          <span class="ct-mono font-semibold" :style="{ color: meterColor }">
            {{ meter.value }} / 100
          </span>
        </div>
        <el-progress
          :percentage="Math.max(0, Math.min(100, meter.value))"
          :color="meterColor"
          :show-text="false"
          :stroke-width="8"
        />
      </div>

      <div
        v-else-if="field.kind === 'list'"
        class="flex max-h-[420px] flex-col gap-1.5 overflow-auto"
      >
        <div
          v-for="(item, index) in listItems"
          :key="index"
          class="ct-result-block flex items-center gap-2 !py-2"
        >
          <span class="ct-mono w-6 shrink-0 text-xs text-[var(--ct-text-muted)]">{{ index + 1 }}</span>
          <span class="min-w-0 flex-1 break-all">{{ item }}</span>
          <CopyButton :text="item" />
        </div>
      </div>

      <div v-else class="ct-result-block">{{ plainText }}</div>
    </template>
  </div>
</template>
