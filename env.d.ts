/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 后端 API 基础路径，默认 /api */
  readonly VITE_API_BASE_URL: string
  /** 是否走后端接口计算，false 时使用浏览器本地实现 */
  readonly VITE_USE_BACKEND: string
  /** 后端请求失败时是否自动回退到本地实现 */
  readonly VITE_BACKEND_FALLBACK: string
  /** 后端请求超时时间（毫秒） */
  readonly VITE_API_TIMEOUT: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
