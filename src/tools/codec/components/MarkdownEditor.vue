<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { ToolDefinition } from '@/core/types'
import type { ToolRunner } from '@/composables/useToolRunner'
import { asBool, asString, copyText } from '@/lib/common'

const props = defineProps<{ tool: ToolDefinition; runner: ToolRunner }>()

const textarea = ref<HTMLTextAreaElement | null>(null)

const markdown = computed({
  get: () => asString(props.runner.values['markdown']),
  set: (value: string) => {
    props.runner.values['markdown'] = value
  },
})

const html = computed(() => asString(props.runner.results['html']))

const stats = computed(() => {
  const text = markdown.value
  const chars = [...text].length
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length
  const lines = text.split('\n').length
  const bytes = new Blob([text]).size
  return `${chars} 字符 · ${words} 词 · ${lines} 行 · ${bytes} B`
})

function wrapSelection(before: string, after = before, placeholder = ''): void {
  const el = textarea.value
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  const selected = markdown.value.slice(start, end) || placeholder
  const next = `${markdown.value.slice(0, start)}${before}${selected}${after}${markdown.value.slice(end)}`
  markdown.value = next
  requestAnimationFrame(() => {
    el.focus()
    el.setSelectionRange(start + before.length, start + before.length + selected.length)
  })
}

function insertLine(prefix: string): void {
  const el = textarea.value
  if (!el) return
  const start = el.selectionStart
  const lineStart = markdown.value.lastIndexOf('\n', start - 1) + 1
  const next = `${markdown.value.slice(0, lineStart)}${prefix}${markdown.value.slice(lineStart)}`
  markdown.value = next
  requestAnimationFrame(() => {
    el.focus()
    el.setSelectionRange(start + prefix.length, start + prefix.length)
  })
}

function insertBlock(block: string): void {
  const base = markdown.value
  markdown.value = base.endsWith('\n') || base === '' ? `${base}${block}` : `${base}\n\n${block}`
  requestAnimationFrame(() => textarea.value?.focus())
}

const actions: { label: string; title: string; run: () => void }[] = [
  { label: 'B', title: '加粗', run: () => wrapSelection('**', '**', '粗体') },
  { label: 'I', title: '斜体', run: () => wrapSelection('*', '*', '斜体') },
  { label: 'H1', title: '一级标题', run: () => insertLine('# ') },
  { label: 'H2', title: '二级标题', run: () => insertLine('## ') },
  { label: '“”', title: '引用', run: () => insertLine('> ') },
  { label: '•', title: '无序列表', run: () => insertLine('- ') },
  { label: '1.', title: '有序列表', run: () => insertLine('1. ') },
  { label: '</>', title: '行内代码', run: () => wrapSelection('`', '`', 'code') },
  { label: '🔗', title: '链接', run: () => wrapSelection('[', '](https://)', '链接文字') },
]

function insertCodeBlock(): void {
  insertBlock('```ts\nconst value = 1\n```\n')
}

function insertTable(): void {
  insertBlock('| 列 1 | 列 2 |\n| --- | --- |\n| 内容 | 内容 |\n')
}

async function copyHtml(): Promise<void> {
  if (!html.value) {
    ElMessage.warning('暂无可复制的 HTML')
    return
  }
  const ok = await copyText(html.value)
  ElMessage[ok ? 'success' : 'error'](ok ? '已复制 HTML' : '复制失败，请手动选择')
}

function download(): void {
  const blob = new Blob([markdown.value], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${props.tool.id}.md`
  link.click()
  URL.revokeObjectURL(url)
}

function clearAll(): void {
  markdown.value = ''
}

const breaks = computed({
  get: () => asBool(props.runner.values['breaks']),
  set: (value: boolean) => {
    props.runner.values['breaks'] = value
  },
})

onMounted(() => {
  void props.runner.execute()
})
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="ct-card flex flex-wrap items-center gap-2 p-3">
      <button
        v-for="action in actions"
        :key="action.label"
        type="button"
        :title="action.title"
        class="h-8 min-w-8 rounded-md border border-(--ct-border) bg-(--ct-bg-elevated) px-2 text-xs font-medium text-(--ct-text) transition hover:border-brand-500 hover:text-brand-600"
        @click="action.run()"
      >
        {{ action.label }}
      </button>
      <button
        type="button"
        title="代码块"
        class="h-8 rounded-md border border-(--ct-border) bg-(--ct-bg-elevated) px-2 text-xs text-(--ct-text) transition hover:border-brand-500 hover:text-brand-600"
        @click="insertCodeBlock"
      >
        代码块
      </button>
      <button
        type="button"
        title="表格"
        class="h-8 rounded-md border border-(--ct-border) bg-(--ct-bg-elevated) px-2 text-xs text-(--ct-text) transition hover:border-brand-500 hover:text-brand-600"
        @click="insertTable"
      >
        表格
      </button>
      <div class="mx-1 h-5 w-px bg-(--ct-border)" />
      <el-checkbox v-model="breaks" size="small">单换行转 br</el-checkbox>
      <div class="ml-auto flex items-center gap-2">
        <span class="ct-mono text-xs text-(--ct-text-muted)">{{ stats }}</span>
        <el-button size="small" @click="copyHtml">复制 HTML</el-button>
        <el-button size="small" @click="download">下载 .md</el-button>
        <el-button size="small" type="danger" plain @click="clearAll">清空</el-button>
      </div>
    </div>

    <el-alert v-if="runner.error" type="error" :closable="false" show-icon :title="runner.error" />

    <div class="grid grid-cols-1 gap-3 xl:grid-cols-2">
      <div class="ct-card flex min-h-[420px] flex-col p-3">
        <div class="ct-section-title mb-2">编辑</div>
        <textarea
          ref="textarea"
          v-model="markdown"
          class="ct-mono h-full min-h-[380px] w-full flex-1 resize-none rounded-md border border-(--ct-border) bg-(--ct-bg) p-3 text-sm leading-6 text-(--ct-text) outline-none focus:border-brand-500"
          spellcheck="false"
          placeholder="在此输入 Markdown…"
        />
      </div>
      <div class="ct-card flex min-h-[420px] flex-col p-3">
        <div class="ct-section-title mb-2 flex items-center justify-between">
          <span>预览</span>
          <span v-if="runner.running" class="text-xs font-normal text-(--ct-text-muted)">渲染中…</span>
        </div>
        <div class="ct-prose min-h-[380px] flex-1 overflow-auto rounded-md border border-(--ct-border) bg-(--ct-bg) p-4">
          <div v-if="html" v-html="html" />
          <p v-else class="text-sm text-(--ct-text-muted)">预览区域，输入内容后自动渲染。</p>
        </div>
      </div>
    </div>
  </div>
</template>
