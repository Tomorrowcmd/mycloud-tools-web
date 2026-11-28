import { http, unwrap, API_VERSION } from './http'
import type { ApiResponse, FormValues, ResultValues, ToolDefinition } from '@/core/types'
import { BACKEND_TOOL_IDS, isBackendTool } from '@/core/backend-tools'
import { useAppStore } from '@/stores/app'

export type RunSource = 'local' | 'backend'

export interface RunOutcome {
  values: ResultValues
  source: RunSource
  /** 后端失败后回退到本地实现时给出的提示 */
  warning?: string
}

export { BACKEND_TOOL_IDS, isBackendTool }

/**
 * 后端已实现的工具白名单见 `src/core/backend-tools.ts`。
 * 这里只负责执行决策，不再维护名单。
 */

/** 该工具本次是否真的会走后端（开关 + 白名单同时成立） */
export function routesToBackend(tool: ToolDefinition): boolean {
  return useAppStore().useBackend && isBackendTool(tool.id)
}

/** 单次请求的超时覆盖：ping-test 耗时是 count × interval，最长约 20 × 5s */
const TIMEOUT_OVERRIDES: Record<string, number> = { 'ping-test': 60000 }

/**
 * 把前端语义翻译成后端语义（契约差异只在这里处理，工具本身不用改）。
 *
 * - `user-agent-parse`：前端 `useCurrent` 指"当前浏览器 UA"，后端同名参数指"本次 HTTP
 *   请求头里的 UA"（axios 默认值）。所以前端必须显式把 `navigator.userAgent` 发过去并置 false。
 * - `current-timestamp`：后端仅在收到 `clientMs` 时才计算校时偏差（`offsetText`）。
 */
function toBackendValues(tool: ToolDefinition, values: FormValues): FormValues {
  if (tool.id === 'user-agent-parse') {
    const useCurrent = values['useCurrent'] !== false
    const ua = String(values['ua'] ?? '').trim()
    // 本地实现里"UA 留空"也等同于当前浏览器，这里保持一致
    return useCurrent || ua === ''
      ? { ...values, ua: navigator.userAgent, useCurrent: false }
      : { ...values, useCurrent: false }
  }
  if (tool.id === 'current-timestamp') {
    return { ...values, clientMs: Date.now() }
  }
  return values
}

/**
 * 工具执行的唯一入口。
 *
 * - 该工具后端未实现（不在白名单）或关闭后端模式：直接调用 tool.run 的浏览器本地实现。
 * - 后端已实现且开启后端模式：按 tool.api 声明的方法与路径请求 Gin 接口。
 * - 后端不可用且允许回退时，自动降级到本地实现并在界面上给出提示。
 *
 * 因为两种模式的入参、出参结构完全一致，UI 层不需要任何映射。
 */
export async function runTool(tool: ToolDefinition, values: FormValues): Promise<RunOutcome> {
  const app = useAppStore()

  if (!app.useBackend || !isBackendTool(tool.id)) {
    return { values: await tool.run(values), source: 'local' }
  }

  const payload = toBackendValues(tool, values)
  const timeout = TIMEOUT_OVERRIDES[tool.id]

  try {
    const body =
      tool.api.method === 'GET'
        ? await http.get<ApiResponse<ResultValues>>(API_VERSION + tool.api.path, {
            params: normalizeParams(payload),
            ...(timeout ? { timeout } : {}),
          })
        : await http.post<ApiResponse<ResultValues>>(API_VERSION + tool.api.path, payload, {
            ...(timeout ? { timeout } : {}),
          })
    return { values: unwrap(body.data), source: 'backend' }
  } catch (error) {
    const message =
      (error as { displayMessage?: string }).displayMessage ||
      (error as Error).message ||
      '后端请求失败'

    if (!app.backendFallback) throw new Error(message)

    // 回退到本地实现；若本地也处理不了（例如年份超出内置数据范围），
    // 抛出后端的原始提示，因为它通常比本地错误更有指导性
    try {
      return {
        values: await tool.run(values),
        source: 'local',
        warning: `后端调用失败，已回退到浏览器本地计算。${message}`,
      }
    } catch {
      throw new Error(message)
    }
  }
}

/** GET 请求需要把数组、布尔等值序列化成后端可解析的字符串 */
function normalizeParams(values: FormValues): Record<string, string> {
  const params: Record<string, string> = {}
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) continue
    params[key] = Array.isArray(value) ? value.join(',') : String(value)
  }
  return params
}

/** 健康检查，用于界面上展示后端连通状态 */
export async function pingBackend(): Promise<boolean> {
  try {
    const { data } = await http.get<ApiResponse<{ status: string }>>(`${API_VERSION}/health`, {
      timeout: 4000,
    })
    return unwrap(data).status === 'ok'
  } catch {
    return false
  }
}
