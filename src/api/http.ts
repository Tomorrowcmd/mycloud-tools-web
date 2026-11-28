import axios, { type AxiosInstance } from 'axios'
import { ElMessage } from 'element-plus'
import type { ApiResponse } from '@/core/types'

/** 所有后端接口的统一版本前缀 */
export const API_VERSION = '/v1'

export const http: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: Number(import.meta.env.VITE_API_TIMEOUT || 20000),
  headers: { 'Content-Type': 'application/json;charset=UTF-8' },
})

http.interceptors.request.use((config) => {
  config.headers.set('X-Client', 'cloudtools-web')
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const detail =
      (error.response?.data as ApiResponse | undefined)?.message ||
      error.message ||
      '网络请求失败'
    const text = status ? `请求失败（HTTP ${status}）：${detail}` : `请求失败：${detail}`
    // 由调用方决定是否提示，这里只补充上下文，避免同一错误弹两次
    error.displayMessage = text
    return Promise.reject(error)
  },
)

/** 拆掉后端统一响应包装，非 0 的 code 视为业务错误 */
export function unwrap<T>(body: ApiResponse<T>): T {
  if (body.code !== 0) {
    throw new Error(body.message || `后端返回错误码 ${body.code}`)
  }
  return body.data
}

export function showError(text: string): void {
  ElMessage.closeAll()
  ElMessage.error(text)
}
