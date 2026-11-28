import type { Component } from 'vue'

/** 工具分类 ID，与后端 API 的路径前缀一一对应 */
export type CategoryId =
  | 'number'
  | 'random'
  | 'codec'
  | 'text'
  | 'datetime'
  | 'crypto'
  | 'network'
  | 'calc'

export interface CategoryMeta {
  id: CategoryId
  /** 中文分类名 */
  name: string
  /** Element Plus 图标组件名，见 src/core/icons.ts */
  icon: string
  /** 分类简介，展示在首页卡片上 */
  description: string
  /** 主题色（Tailwind 任意值或十六进制），用于首页卡片点缀 */
  accent: string
  order: number
}

/** 表单字段原始值类型 */
export type FieldValue =
  | string
  | number
  | boolean
  | null
  | string[]
  | number[]
  | Record<string, string>

/** 表单值集合 */
export type FormValues = Record<string, FieldValue>

/** 工具执行结果集合，值可以是任意结构（表格行数组、键值对象等） */
export type ResultValues = Record<string, unknown>

export type FieldKind =
  /** 单行文本 */
  | 'text'
  /** 多行文本 */
  | 'textarea'
  /** 数字（允许小数） */
  | 'number'
  /** 整数 */
  | 'int'
  /** 下拉单选 */
  | 'select'
  /** 下拉多选 */
  | 'multiselect'
  /** 单选按钮组 */
  | 'radio'
  /** 开关 */
  | 'switch'
  /** 滑块 */
  | 'slider'
  /** 标签输入（回车分隔，得到 string[]） */
  | 'tags'
  /** 日期时间选择，得到 'YYYY-MM-DD HH:mm:ss' */
  | 'datetime'
  /** 日期选择，得到 'YYYY-MM-DD' */
  | 'date'
  /** 颜色选择，得到 '#rrggbb' */
  | 'color'

export interface FieldOption {
  label: string
  value: string | number | boolean
  tip?: string
}

export interface Field {
  /** 提交给后端的参数名，同时是 FormValues 的 key */
  key: string
  /** 界面上展示的标签 */
  label: string
  kind: FieldKind
  /** 初始值，必须与 kind 匹配 */
  default?: FieldValue
  placeholder?: string
  options?: FieldOption[]
  min?: number
  max?: number
  step?: number
  /** textarea 行数 */
  rows?: number
  /** 字段下方的灰色说明文字 */
  tip?: string
  required?: boolean
  /** el-col 的 span（24 栅格），默认 24 独占一行 */
  colSpan?: 4 | 6 | 8 | 12 | 16 | 18 | 24
  /** 动态显隐：返回 false 时该字段不渲染，且提交时会带上当前值 */
  showWhen?: (values: FormValues) => boolean
  maxlength?: number
  /** textarea / text 是否使用等宽字体 */
  mono?: boolean
  /** textarea 是否可拖拽调整高度，默认 true */
  resizable?: boolean
}

export type ResultKind =
  /** 单行短文本 */
  | 'text'
  /** 多行长文本块 */
  | 'textarea'
  /** 等宽代码块（保留换行与缩进） */
  | 'code'
  /** 直接渲染 HTML（Markdown 预览等） */
  | 'html'
  /** 表格：值为对象数组，配合 columns */
  | 'table'
  /** 键值对列表：值为普通对象 */
  | 'kv'
  /** 短标签（Tag） */
  | 'badge'
  /** 0~100 的进度条，值为 { value: number; label?: string } */
  | 'meter'
  /** 字符串数组，逐条渲染并支持单条复制 */
  | 'list'

export interface ResultColumn {
  key: string
  label: string
  width?: number
  /** 该列使用等宽字体 */
  mono?: boolean
}

export interface ResultField {
  /** run() 返回值中的 key */
  key: string
  label: string
  kind: ResultKind
  /** 是否展示复制按钮，默认 true */
  copyable?: boolean
  colSpan?: 8 | 12 | 16 | 24
  /** kind = table 时的列定义 */
  columns?: ResultColumn[]
  /** kind = meter 时的进度条颜色 */
  meterColor?: (value: number) => string
  /** 值为空时的占位文字 */
  emptyText?: string
}

/**
 * 工具的交互形态，决定使用哪个渲染模板：
 * - transform: 输入 → 输出，输入变化后自动重算
 * - generator: 点击按钮才生成结果
 * - pair:      两个对等输入（A/B）对比或组合运算
 * - lookup:    查询型，输入关键字返回表格/列表
 * - custom:    复杂交互，使用 tool.component 自定义组件
 */
export type ToolKind = 'transform' | 'generator' | 'pair' | 'lookup' | 'custom'

export interface ToolApi {
  method: 'GET' | 'POST'
  /** 相对于 VITE_API_BASE_URL（默认 /api）的接口路径，例如 /v1/number/amount-to-cn */
  path: string
  /** 接口补充说明，会写入 API 文档 */
  note?: string
}

export interface ToolSample {
  label: string
  values: FormValues
}

export interface ToolDefinition {
  /** 全局唯一，同时作为路由 /t/:toolId 和后端接口名 */
  id: string
  name: string
  category: CategoryId
  /** 一句话功能说明 */
  description: string
  /** 搜索/联想用的别名关键词 */
  keywords?: string[]
  kind: ToolKind
  api: ToolApi
  fields: Field[]
  results: ResultField[]
  /**
   * 本地实现。开启后端模式时不会被调用，改由 axios 请求 api.path，
   * 因此本地实现的入参/出参必须与后端接口完全一致。
   */
  run: (values: FormValues) => ResultValues | Promise<ResultValues>
  /** kind = custom 时必填 */
  component?: Component
  /** 示例数据，展示为快捷填充按钮 */
  samples?: ToolSample[]
  /** transform / lookup 默认 true：字段变化后自动执行 */
  autoRun?: boolean
  /** 主按钮文字，默认按 kind 推导 */
  actionText?: string
  /** 补充说明，展示在页面底部的折叠面板中，支持 Markdown */
  docs?: string
}

/** 统一的后端响应包装 */
export interface ApiResponse<T = unknown> {
  code: number
  message: string
  data: T
}
