<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import type { ToolDefinition } from '@/core/types'
import type { ToolRunner } from '@/composables/useToolRunner'
import { asString, copyText } from '@/lib/common'

const props = defineProps<{ tool: ToolDefinition; runner: ToolRunner }>()

function bind(key: string, fallback = '') {
  return computed({
    get: () => asString(props.runner.values[key], fallback),
    set: (value: string) => {
      props.runner.values[key] = value
    },
  })
}

const pattern = bind('pattern')
const flags = bind('flags', 'g')
const text = bind('text')
const replaceWith = bind('replaceWith')

const FLAG_OPTIONS = ['g', 'i', 'm', 's', 'u', 'y']

function toggleFlag(flag: string): void {
  const current = flags.value
  flags.value = current.includes(flag) ? current.replace(flag, '') : `${current}${flag}`
}

const PRESETS: { label: string; pattern: string; flags: string }[] = [
  { label: '邮箱', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', flags: 'gi' },
  { label: '手机号', pattern: '1[3-9]\\d{9}', flags: 'g' },
  { label: 'URL', pattern: 'https?://[\\w\\-./?%&=:#@]+', flags: 'gi' },
  { label: 'IPv4', pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b', flags: 'g' },
  { label: '身份证', pattern: '\\b\\d{17}[\\dXx]\\b', flags: 'g' },
  { label: '中文', pattern: '[\\u4e00-\\u9fa5]+', flags: 'g' },
  { label: '日期', pattern: '\\d{4}[-/]\\d{1,2}[-/]\\d{1,2}', flags: 'g' },
  { label: 'HTML 标签', pattern: '<\\/?[a-zA-Z][^>]*>', flags: 'g' },
]

function applyPreset(preset: { pattern: string; flags: string }): void {
  pattern.value = preset.pattern
  flags.value = preset.flags
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const highlighted = computed(() => {
  if (!pattern.value) return escapeHtml(text.value)
  let regex: RegExp
  try {
    regex = new RegExp(pattern.value, flags.value.includes('g') ? flags.value : `${flags.value}g`)
  } catch {
    return escapeHtml(text.value)
  }
  let output = ''
  let cursor = 0
  let guard = 0
  for (const item of text.value.matchAll(regex)) {
    if (guard++ > 500) break
    const start = item.index ?? 0
    output += escapeHtml(text.value.slice(cursor, start))
    output += `<mark class="rounded bg-brand-200 px-0.5 text-brand-900 dark:bg-brand-500/40 dark:text-brand-100">${escapeHtml(item[0])}</mark>`
    cursor = start + item[0].length
    if (item[0] === '') cursor++
  }
  output += escapeHtml(text.value.slice(cursor))
  return output
})

const matches = computed(() => (props.runner.results['matches'] as Record<string, string>[] | undefined) ?? [])
const count = computed(() => asString(props.runner.results['count'], '没有匹配'))
const replaced = computed(() => asString(props.runner.results['replaced']))

async function copyReplaced(): Promise<void> {
  if (!replaced.value) {
    ElMessage.warning('请先填写替换内容')
    return
  }
  const ok = await copyText(replaced.value)
  ElMessage[ok ? 'success' : 'error'](ok ? '已复制替换结果' : '复制失败')
}

onMounted(() => {
  void props.runner.execute()
})
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
    <section class="ct-card flex flex-col gap-4 p-4">
      <div>
        <div class="ct-section-title mb-2">正则表达式</div>
        <div class="flex items-center gap-1 rounded-md border border-(--ct-border) bg-(--ct-bg) px-2 focus-within:border-brand-500">
          <span class="ct-mono text-sm text-(--ct-text-muted)">/</span>
          <input
            v-model="pattern"
            class="ct-mono flex-1 bg-transparent py-2 text-sm text-(--ct-text) outline-none"
            placeholder="输入正则表达式，无需首尾斜杠"
            spellcheck="false"
          />
          <span class="ct-mono text-sm text-(--ct-text-muted)">/</span>
          <input
            v-model="flags"
            class="ct-mono w-16 bg-transparent py-2 text-sm text-(--ct-text) outline-none"
            placeholder="flags"
            spellcheck="false"
          />
        </div>
        <div class="mt-2 flex flex-wrap items-center gap-1.5">
          <button
            v-for="flag in FLAG_OPTIONS"
            :key="flag"
            type="button"
            class="ct-mono h-6 w-7 rounded border text-xs transition"
            :class="
              flags.includes(flag)
                ? 'border-brand-500 bg-brand-500/15 text-brand-600 dark:text-brand-300'
                : 'border-(--ct-border) bg-(--ct-bg-elevated) text-(--ct-text-muted)'
            "
            @click="toggleFlag(flag)"
          >
            {{ flag }}
          </button>
          <span class="ml-2 text-xs text-(--ct-text-muted)">常用：</span>
          <el-button v-for="preset in PRESETS" :key="preset.label" size="small" text @click="applyPreset(preset)">
            {{ preset.label }}
          </el-button>
        </div>
      </div>

      <div>
        <div class="ct-section-title mb-2">测试文本</div>
        <el-input v-model="text" type="textarea" :rows="7" resize="vertical" placeholder="粘贴待匹配的文本" />
      </div>

      <div>
        <div class="ct-section-title mb-2">替换为（可选）</div>
        <el-input v-model="replaceWith" placeholder="支持 $1 $2 引用分组，留空则不替换" clearable />
      </div>
    </section>

    <section class="ct-card flex flex-col gap-4 p-4">
      <el-alert v-if="runner.error" type="error" :closable="false" show-icon :title="runner.error" />
      <div class="flex items-center justify-between">
        <span class="ct-section-title">匹配结果</span>
        <span class="ct-mono text-xs text-(--ct-text-secondary)">{{ count }}</span>
      </div>

      <div>
        <div class="ct-section-title mb-2">高亮预览</div>
        <div
          class="ct-mono max-h-52 overflow-auto whitespace-pre-wrap rounded-md border border-(--ct-border) bg-(--ct-bg) p-3 text-sm leading-6 text-(--ct-text)"
          v-html="highlighted"
        />
      </div>

      <div v-if="matches.length > 0">
        <div class="ct-section-title mb-2">分组明细</div>
        <el-table :data="matches" size="small" border max-height="260">
          <el-table-column prop="index" label="#" width="56" />
          <el-table-column prop="match" label="匹配内容" min-width="140">
            <template #default="{ row }">
              <span class="ct-mono">{{ row.match }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="range" label="位置" width="100">
            <template #default="{ row }">
              <span class="ct-mono text-xs">{{ row.range }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="groups" label="分组" min-width="160">
            <template #default="{ row }">
              <span class="ct-mono text-xs">{{ row.groups }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <div v-if="replaced">
        <div class="ct-section-title mb-2 flex items-center justify-between">
          <span>替换结果</span>
          <el-button size="small" @click="copyReplaced">复制</el-button>
        </div>
        <div class="ct-mono max-h-40 overflow-auto whitespace-pre-wrap rounded-md border border-(--ct-border) bg-(--ct-bg) p-3 text-sm text-(--ct-text)">
          {{ replaced }}
        </div>
      </div>
    </section>
  </div>
</template>
