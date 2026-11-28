<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { ToolDefinition } from '@/core/types'
import type { ToolRunner } from '@/composables/useToolRunner'
import { asString, copyText } from '@/lib/common'

const props = defineProps<{ tool: ToolDefinition; runner: ToolRunner }>()

const expression = computed<string>({
  get: () => asString(props.runner.values['expression']),
  set: (value) => {
    props.runner.values['expression'] = value
  },
})

const scientific = computed(() => asString(props.runner.values['mode']) === 'scientific')
const angle = computed<string>({
  get: () => asString(props.runner.values['angle'], 'deg'),
  set: (value) => {
    props.runner.values['angle'] = value
  },
})

const result = computed(() => asString(props.runner.results['result']))
const detail = computed(() => (props.runner.results['detail'] as Record<string, string> | undefined) ?? {})

const history = ref<{ expression: string; result: string }[]>([])
const memory = ref(0)
const lastAnswer = ref('')

function append(text: string): void {
  expression.value += text
}

function clearAll(): void {
  expression.value = ''
}

function backspace(): void {
  expression.value = expression.value.slice(0, -1)
}

async function equals(): Promise<void> {
  if (expression.value.trim() === '') return
  await props.runner.execute()
  const value = asString(props.runner.results['result'])
  if (value !== '' && !props.runner.error) {
    lastAnswer.value = value
    history.value.unshift({ expression: expression.value, result: value })
    if (history.value.length > 30) history.value.pop()
  }
}

function useAnswer(): void {
  if (lastAnswer.value !== '') append(`(${lastAnswer.value})`)
}

function useMemory(action: 'plus' | 'read' | 'clear'): void {
  if (action === 'clear') {
    memory.value = 0
    ElMessage.success('内存已清空')
    return
  }
  if (action === 'read') {
    append(memory.value === 0 ? '0' : String(memory.value))
    return
  }
  const value = Number.parseFloat(lastAnswer.value)
  if (Number.isFinite(value)) {
    memory.value += value
    ElMessage.success(`已累加到内存，当前 ${memory.value}`)
  } else {
    ElMessage.warning('请先按 = 计算出一个结果')
  }
}

async function copy(value: string): Promise<void> {
  if (value === '') return
  const ok = await copyText(value)
  ElMessage[ok ? 'success' : 'error'](ok ? '已复制' : '复制失败')
}

const BASIC_KEYS = [
  ['C', '⌫', '(', ')'],
  ['7', '8', '9', '/'],
  ['4', '5', '6', '*'],
  ['1', '2', '3', '-'],
  ['0', '.', '^', '+'],
] as const

const SCIENTIFIC_KEYS = [
  ['sin(', 'cos(', 'tan(', 'π'],
  ['asin(', 'acos(', 'atan(', 'e'],
  ['ln(', 'log(', 'sqrt(', '!'],
  ['exp(', 'abs(', '1/', '%'],
] as const

const EXTRA_FUNCTIONS = [
  { label: 'x²', insert: '^2' },
  { label: 'x³', insert: '^3' },
  { label: '10^x', insert: '10^' },
  { label: 'cbrt(', insert: 'cbrt(' },
  { label: 'floor(', insert: 'floor(' },
  { label: 'ceil(', insert: 'ceil(' },
  { label: 'round(', insert: 'round(' },
  { label: 'max(', insert: 'max(' },
  { label: 'min(', insert: 'min(' },
  { label: 'gcd(', insert: 'gcd(' },
  { label: 'lcm(', insert: 'lcm(' },
  { label: 'sinh(', insert: 'sinh(' },
  { label: 'cosh(', insert: 'cosh(' },
  { label: 'tanh(', insert: 'tanh(' },
  { label: 'log2(', insert: 'lg(' },
  { label: 'hypot(', insert: 'hypot(' },
]

function onKey(key: string): void {
  if (key === 'C') {
    clearAll()
    return
  }
  if (key === '⌫') {
    backspace()
    return
  }
  if (key === '1/') {
    append('1/')
    return
  }
  append(key)
}

function onKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && target !== document.body) {
    if (target.getAttribute('data-calc-input') !== 'true') return
  }
  if (/^[0-9]$/.test(event.key) || ['+', '-', '*', '/', '(', ')', '.', '^', '%'].includes(event.key)) {
    append(event.key)
    event.preventDefault()
    return
  }
  if (event.key === 'Enter' || event.key === '=') {
    void equals()
    event.preventDefault()
    return
  }
  if (event.key === 'Backspace') {
    backspace()
    event.preventDefault()
    return
  }
  if (event.key === 'Escape') {
    clearAll()
    event.preventDefault()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})

const presets = [
  { label: '复利', expression: '10000*(1+0.03/12)^36' },
  { label: '勾股定理', expression: 'sqrt(3^2+4^2)' },
  { label: '三角函数', expression: 'sin(30)+cos(60)' },
  { label: '阶乘', expression: '10!' },
  { label: '最大公约数', expression: 'gcd(48,180)' },
  { label: '百分比', expression: '1280*0.85' },
]

function fillPreset(expressionText: string): void {
  expression.value = expressionText
  void equals()
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
    <section class="ct-card flex flex-col gap-3 p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="ct-section-title">计算器</h2>
        <div class="flex items-center gap-2">
          <el-radio-group v-model="angle" size="small">
            <el-radio-button value="deg">角度 DEG</el-radio-button>
            <el-radio-button value="rad">弧度 RAD</el-radio-button>
          </el-radio-group>
          <el-tag size="small" type="info" effect="plain">{{ scientific ? '科学计算' : '基础计算' }}</el-tag>
        </div>
      </div>

      <div class="rounded-lg border border-(--ct-border) bg-(--ct-bg) p-3">
        <el-input
          v-model="expression"
          data-calc-input="true"
          placeholder="输入表达式，例如 (12+8)*3.5 / sin(30)"
          size="large"
          clearable
          class="ct-mono"
          @keyup.enter="equals"
        />
        <div class="mt-2 flex items-end justify-between gap-3">
          <div
            class="ct-mono min-h-[42px] flex-1 truncate text-right text-3xl font-semibold tracking-tight"
            :class="runner.error ? 'text-red-500' : 'text-(--ct-text)'"
          >
            {{ runner.error ? runner.error : result || '0' }}
          </div>
          <el-button size="small" text type="primary" :disabled="result === ''" @click="copy(result)">复制</el-button>
        </div>
      </div>

      <div v-if="scientific" class="flex flex-wrap gap-1.5">
        <el-button
          v-for="key in SCIENTIFIC_KEYS.flat()"
          :key="key"
          size="small"
          class="ct-mono"
          @click="onKey(key)"
        >
          {{ key }}
        </el-button>
        <el-button size="small" class="ct-mono" @click="append(',')">,</el-button>
        <el-button size="small" class="ct-mono" @click="append('pi')">pi</el-button>
        <el-button size="small" class="ct-mono" @click="useAnswer()">ANS</el-button>
        <el-button size="small" class="ct-mono" @click="useMemory('plus')">M+</el-button>
        <el-button size="small" class="ct-mono" @click="useMemory('read')">MR</el-button>
        <el-button size="small" class="ct-mono" @click="useMemory('clear')">MC</el-button>
      </div>

      <div v-if="scientific" class="flex flex-wrap gap-1.5 border-t border-(--ct-border) pt-2">
        <el-button
          v-for="item in EXTRA_FUNCTIONS"
          :key="item.label"
          size="small"
          text
          class="ct-mono"
          @click="append(item.insert)"
        >
          {{ item.label }}
        </el-button>
      </div>

      <div class="grid grid-cols-4 gap-2">
        <template v-for="(row, rowIndex) in BASIC_KEYS" :key="rowIndex">
          <el-button
            v-for="key in row"
            :key="key"
            class="ct-mono h-12 text-base"
            :type="key === 'C' ? 'danger' : ['/', '*', '-', '+', '^'].includes(key) ? 'primary' : 'default'"
            :plain="!['/', '*', '-', '+', '^'].includes(key)"
            @click="onKey(key)"
          >
            {{ key }}
          </el-button>
        </template>
        <el-button class="ct-mono h-12 text-base" type="success" @click="equals">=</el-button>
        <el-button class="h-12" @click="clearAll">清空</el-button>
        <el-button class="h-12" @click="backspace">退格</el-button>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 border-t border-(--ct-border) pt-2">
        <span class="text-xs text-(--ct-text-muted)">快捷算式：</span>
        <el-button
          v-for="preset in presets"
          :key="preset.label"
          size="small"
          plain
          round
          @click="fillPreset(preset.expression)"
        >
          {{ preset.label }}
        </el-button>
      </div>

      <div v-if="Object.keys(detail).length > 0" class="rounded-md border border-(--ct-border) p-3">
        <div class="ct-section-title mb-2">计算详情</div>
        <dl class="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
          <div v-for="(value, key) in detail" :key="key" class="flex items-baseline justify-between gap-3 text-xs">
            <dt class="shrink-0 text-(--ct-text-muted)">{{ key }}</dt>
            <dd class="ct-mono truncate text-(--ct-text)">{{ value }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="ct-card flex flex-col gap-2 p-4">
      <div class="flex items-center justify-between">
        <h2 class="ct-section-title">历史记录</h2>
        <el-button v-if="history.length > 0" size="small" text type="danger" @click="history = []">清空</el-button>
      </div>
      <el-empty v-if="history.length === 0" description="按 = 后记录在此" :image-size="60" />
      <div v-else class="flex max-h-[520px] flex-col gap-1.5 overflow-y-auto pr-1">
        <button
          v-for="(item, index) in history"
          :key="`${item.expression}-${index}`"
          type="button"
          class="w-full rounded-md border border-(--ct-border) px-2.5 py-2 text-left transition-colors hover:border-brand-400"
          @click="expression = item.expression"
        >
          <div class="ct-mono truncate text-[11px] text-(--ct-text-muted)">{{ item.expression }}</div>
          <div class="ct-mono truncate text-sm text-(--ct-text)">= {{ item.result }}</div>
        </button>
      </div>
      <p class="mt-2 border-t border-(--ct-border) pt-2 text-[11px] leading-relaxed text-(--ct-text-muted)">
        支持 + - * / %（取模）^（幂）!（阶乘）、括号与隐式乘法（如 3pi、2(4+5)），
        函数含 sin/cos/tan、asin/acos/atan、sinh/cosh/tanh、ln/log/log2、sqrt/cbrt/exp/abs、
        round/ceil/floor/trunc、min/max/pow/hypot/gcd/lcm/factorial。键盘可直接输入，Enter 计算。
      </p>
    </section>
  </div>
</template>
