<script setup lang="ts">
import { computed } from 'vue'
import { API_VERSION } from '@/api/http'
import type { Field, ResultField, ToolDefinition } from '@/core/types'
import CopyButton from '@/components/ui/CopyButton.vue'

const props = defineProps<{ tool: ToolDefinition }>()
const visible = defineModel<boolean>({ default: false })

const base = import.meta.env.VITE_API_BASE_URL || '/api'
const fullPath = computed(() => `${base}${API_VERSION}${props.tool.api.path}`)

/** 字段 kind → 后端 JSON 类型，用于生成接口文档 */
function jsonTypeOf(field: Field): string {
  switch (field.kind) {
    case 'number':
      return 'number'
    case 'int':
    case 'slider':
      return 'integer'
    case 'switch':
      return 'boolean'
    case 'multiselect':
    case 'tags':
      return 'string[]'
    default:
      return 'string'
  }
}

function resultTypeOf(field: ResultField): string {
  switch (field.kind) {
    case 'table':
      return 'object[]'
    case 'kv':
      return 'object'
    case 'list':
    case 'badge':
      return 'string[]'
    case 'meter':
      return '{ value: number, label: string }'
    default:
      return 'string'
  }
}

function defaultValueOf(field: Field): string {
  if (field.default === undefined) return jsonTypeOf(field) === 'string' ? '""' : '-'
  return JSON.stringify(field.default)
}

const requestRows = computed(() =>
  props.tool.fields.map((field) => ({
    key: field.key,
    type: jsonTypeOf(field),
    required: field.required ? '是' : '否',
    default: defaultValueOf(field),
    desc: field.tip || field.label,
  })),
)

const responseRows = computed(() =>
  props.tool.results.map((field) => ({
    key: field.key,
    type: resultTypeOf(field),
    desc: field.label,
  })),
)

const requestBody = computed(() => {
  const sample: Record<string, unknown> = {}
  for (const field of props.tool.fields) {
    sample[field.key] = field.default ?? ''
  }
  return JSON.stringify(sample, null, 2)
})

const responseBody = computed(
  () =>
    JSON.stringify(
      { code: 0, message: 'ok', data: Object.fromEntries(responseRows.value.map((r) => [r.key, ''])) },
      null,
      2,
    ),
)

const curl = computed(
  () =>
    `curl -X ${props.tool.api.method} 'http://127.0.0.1:9020${fullPath.value}' \\\n` +
    `  -H 'Content-Type: application/json' \\\n` +
    `  -d '${requestBody.value.replace(/\n\s*/g, ' ')}'`,
)
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="`${tool.name} · 后端接口契约`"
    width="780px"
    top="6vh"
    destroy-on-close
  >
    <div class="flex flex-col gap-5">
      <div class="flex items-center gap-2">
        <el-tag :type="tool.api.method === 'GET' ? 'success' : 'primary'" effect="dark" size="small">
          {{ tool.api.method }}
        </el-tag>
        <code class="ct-mono min-w-0 flex-1 truncate text-[13px] text-[var(--ct-text)]">
          {{ fullPath }}
        </code>
        <CopyButton :text="fullPath" label="路径" size="small" />
      </div>

      <p v-if="tool.api.note" class="text-[13px] text-[var(--ct-text-secondary)]">
        {{ tool.api.note }}
      </p>

      <section>
        <h4 class="ct-section-title mb-2">请求参数（{{ tool.api.method === 'GET' ? 'Query' : 'Body' }}）</h4>
        <el-table :data="requestRows" size="small" border max-height="240">
          <el-table-column prop="key" label="参数名" width="150" class-name="ct-mono" />
          <el-table-column prop="type" label="类型" width="90" class-name="ct-mono" />
          <el-table-column prop="required" label="必填" width="60" />
          <el-table-column prop="default" label="默认值" width="110" class-name="ct-mono" />
          <el-table-column prop="desc" label="说明" show-overflow-tooltip />
        </el-table>
      </section>

      <section>
        <h4 class="ct-section-title mb-2">响应 data 字段</h4>
        <el-table :data="responseRows" size="small" border max-height="240">
          <el-table-column prop="key" label="字段名" width="180" class-name="ct-mono" />
          <el-table-column prop="type" label="类型" width="180" class-name="ct-mono" />
          <el-table-column prop="desc" label="说明" show-overflow-tooltip />
        </el-table>
      </section>

      <section class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div>
          <h4 class="ct-section-title mb-2">请求示例</h4>
          <pre class="ct-result-block max-h-52 overflow-auto text-xs">{{ requestBody }}</pre>
        </div>
        <div>
          <h4 class="ct-section-title mb-2">响应示例（统一包装）</h4>
          <pre class="ct-result-block max-h-52 overflow-auto text-xs">{{ responseBody }}</pre>
        </div>
      </section>

      <section>
        <div class="mb-2 flex items-center justify-between">
          <h4 class="ct-section-title">cURL</h4>
          <CopyButton :text="curl" label="复制" size="small" />
        </div>
        <pre class="ct-result-block max-h-40 overflow-auto text-xs">{{ curl }}</pre>
      </section>

      <el-alert type="info" :closable="false" show-icon>
        <template #title>
          所有接口统一返回 <code class="ct-mono">{ code, message, data }</code>，
          <code class="ct-mono">code = 0</code> 表示成功；非 0 时 message 为可直接展示给用户的中文错误。
        </template>
      </el-alert>
    </div>
  </el-dialog>
</template>
