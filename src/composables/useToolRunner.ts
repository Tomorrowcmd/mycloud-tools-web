import { computed, markRaw, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { runTool, type RunSource } from '@/api/invoke'
import { buildDefaultValues, isAutoRun } from '@/core/registry'
import type { Field, FormValues, ResultValues, ToolDefinition, ToolSample } from '@/core/types'
import { copyText, stringifyResult, ToolError } from '@/lib/common'

/**
 * 工具运行态。返回 reactive 对象，属性已解包，
 * 模板中可直接写 runner.values.xxx / runner.running。
 */
export interface ToolRunner {
  tool: ToolDefinition
  values: FormValues
  results: ResultValues
  running: boolean
  error: string
  warning: string
  source: RunSource
  executed: boolean
  visibleFields: Field[]
  execute: () => Promise<void>
  reset: () => void
  fillSample: (sample: ToolSample) => Promise<void>
  copyResult: (key: string) => Promise<void>
  copyAll: () => Promise<void>
}

const DEBOUNCE_MS = 260

export function useToolRunner(tool: ToolDefinition): ToolRunner {
  const rawTool = markRaw(tool)
  const values = ref<FormValues>(buildDefaultValues(rawTool))
  const results = ref<ResultValues>({})
  const running = ref(false)
  const error = ref('')
  const warning = ref('')
  const source = ref<RunSource>('local')
  const executed = ref(false)

  const visibleFields = computed(() =>
    rawTool.fields.filter((field) => (field.showWhen ? field.showWhen(values.value) : true)),
  )

  let token = 0
  let timer: number | undefined

  async function execute(): Promise<void> {
    const current = ++token
    running.value = true
    error.value = ''
    warning.value = ''
    try {
      const outcome = await runTool(rawTool, values.value)
      if (current !== token) return
      results.value = outcome.values
      source.value = outcome.source
      executed.value = true
      if (outcome.warning) warning.value = outcome.warning
    } catch (cause) {
      if (current !== token) return
      results.value = {}
      executed.value = false
      error.value =
        cause instanceof ToolError
          ? cause.message
          : (cause as Error).message || '执行失败，请检查输入'
    } finally {
      if (current === token) running.value = false
    }
  }

  function reset(): void {
    token++
    window.clearTimeout(timer)
    values.value = buildDefaultValues(rawTool)
    results.value = {}
    error.value = ''
    warning.value = ''
    executed.value = false
    running.value = false
  }

  async function fillSample(sample: ToolSample): Promise<void> {
    values.value = { ...buildDefaultValues(rawTool), ...sample.values }
    await execute()
  }

  async function copyResult(key: string): Promise<void> {
    const ok = await copyText(stringifyResult(results.value[key]))
    ElMessage[ok ? 'success' : 'error'](ok ? '已复制到剪贴板' : '复制失败，请手动选择')
  }

  async function copyAll(): Promise<void> {
    const text = rawTool.results
      .map((result) => {
        const value = results.value[result.key]
        if (value === undefined || value === null || value === '') return ''
        return `${result.label}: ${stringifyResult(value)}`
      })
      .filter(Boolean)
      .join('\n')
    const ok = await copyText(text)
    ElMessage[ok ? 'success' : 'error'](ok ? '已复制全部结果' : '没有可复制的结果')
  }

  if (isAutoRun(rawTool)) {
    watch(
      values,
      () => {
        window.clearTimeout(timer)
        timer = window.setTimeout(() => void execute(), DEBOUNCE_MS)
      },
      { deep: true },
    )
  }

  const state = reactive({
    values,
    results,
    running,
    error,
    warning,
    source,
    executed,
    visibleFields,
    execute,
    reset,
    fillSample,
    copyResult,
    copyAll,
  })

  return Object.assign(state, { tool: rawTool }) as ToolRunner
}
