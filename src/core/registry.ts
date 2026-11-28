import type { CategoryId, CategoryMeta, Field, FormValues, ToolDefinition } from './types'
import { numberTools } from '@/tools/number'

export { iconMap } from './icons'
import { randomTools } from '@/tools/random'
import { codecTools } from '@/tools/codec'
import { textTools } from '@/tools/text'
import { datetimeTools } from '@/tools/datetime'
import { cryptoTools } from '@/tools/crypto'
import { networkTools } from '@/tools/network'
import { calcTools } from '@/tools/calc'

/**
 * 分类定义。新增一个分类只需要：
 * 1. 在这里追加一项；
 * 2. 在 src/tools/<id>/index.ts 中导出 ToolDefinition[]；
 * 3. 在下方 tools 数组中展开它。
 */
export const categories: CategoryMeta[] = [
  {
    id: 'number',
    name: '数字转换',
    icon: 'Histogram',
    description: '金额大小写、进制、罗马数字、中文数字、科学计数法与数字格式化',
    accent: '#3378ff',
    order: 1,
  },
  {
    id: 'random',
    name: '随机生成',
    icon: 'MagicStick',
    description: '密码、UUID、随机数、随机字符串、抽签分组、姓名、手机号、IP 等',
    accent: '#8b5cf6',
    order: 2,
  },
  {
    id: 'codec',
    name: '编码转换',
    icon: 'Cpu',
    description: 'JSON / XML / YAML / Base64 / URL / Unicode / JWT / 正则 / SQL / Cron',
    accent: '#0ea5e9',
    order: 3,
  },
  {
    id: 'text',
    name: '文本处理',
    icon: 'Files',
    description: '大小写、去重排序、统计替换、简繁拼音、Diff 对比、Markdown 转换',
    accent: '#10b981',
    order: 4,
  },
  {
    id: 'datetime',
    name: '时间日期',
    icon: 'Timer',
    description: '时间戳互转、日期计算、工作日、倒计时、时区、Cron、星座与年龄',
    accent: '#f59e0b',
    order: 5,
  },
  {
    id: 'crypto',
    name: '加密哈希',
    icon: 'Key',
    description: 'Base32/58/64、Hex、AES、DES、RSA、SHA、HMAC、bcrypt',
    accent: '#ef4444',
    order: 6,
  },
  {
    id: 'network',
    name: '网络工具',
    icon: 'Share',
    description: 'IP 查询、IPv4/IPv6 转换、DNS、Whois、Ping、Header、子网与端口',
    accent: '#14b8a6',
    order: 7,
  },
  {
    id: 'calc',
    name: '计算器',
    icon: 'Coin',
    description: '科学计算、BMI、房贷、个税、汇率、单位换算等常用计算',
    accent: '#f43f5e',
    order: 8,
  },
]

/**
 * 全部工具。数组顺序即侧边栏与分类页中的展示顺序。
 */
export const tools: ToolDefinition[] = [
  ...numberTools,
  ...randomTools,
  ...codecTools,
  ...textTools,
  ...datetimeTools,
  ...cryptoTools,
  ...networkTools,
  ...calcTools,
]

export const categoryIndex: Map<CategoryId, CategoryMeta> = new Map(
  categories.map((category) => [category.id, category]),
)

export const toolIndex: Map<string, ToolDefinition> = new Map(tools.map((tool) => [tool.id, tool]))

export function getTool(id: string): ToolDefinition | undefined {
  return toolIndex.get(id)
}

export function getCategory(id: CategoryId): CategoryMeta | undefined {
  return categoryIndex.get(id)
}

export function toolsOfCategory(id: CategoryId): ToolDefinition[] {
  return tools.filter((tool) => tool.category === id)
}

export function categoryOf(tool: ToolDefinition): CategoryMeta | undefined {
  return categoryIndex.get(tool.category)
}

/** 按 kind 推导主按钮文字 */
export function actionTextOf(tool: ToolDefinition): string {
  if (tool.actionText) return tool.actionText
  switch (tool.kind) {
    case 'generator':
      return '生成'
    case 'lookup':
      return '查询'
    case 'pair':
      return '计算'
    default:
      return '转换'
  }
}

/** transform / lookup 类型默认在输入变化后自动执行 */
export function isAutoRun(tool: ToolDefinition): boolean {
  return tool.autoRun ?? (tool.kind === 'transform' || tool.kind === 'lookup')
}

/** 根据字段声明构造表单初始值 */
export function buildDefaultValues(tool: ToolDefinition): FormValues {
  const values: FormValues = {}
  for (const field of tool.fields) {
    values[field.key] = field.default ?? emptyValueOf(field)
  }
  return values
}

function emptyValueOf(field: Field): FormValues[string] {
  switch (field.kind) {
    case 'switch':
      return false
    case 'number':
    case 'int':
    case 'slider':
      return field.min ?? 0
    case 'multiselect':
    case 'tags':
      return []
    default:
      return ''
  }
}

/** 关键词搜索，匹配名称、描述、id 与 keywords */
export function searchTools(keyword: string): ToolDefinition[] {
  const query = keyword.trim().toLowerCase()
  if (!query) return []
  return tools.filter((tool) => {
    const haystack = [tool.id, tool.name, tool.description, ...(tool.keywords ?? [])]
      .join(' ')
      .toLowerCase()
    return query.split(/\s+/).every((word) => haystack.includes(word))
  })
}

/**
 * 开发期自检：ID / 接口路径重复、字段与结果 key 冲突等常见配置错误。
 * 只在 dev 下执行，问题打印到控制台，不影响构建产物。
 */
export function validateRegistry(): string[] {
  const problems: string[] = []
  const ids = new Set<string>()
  const paths = new Set<string>()

  for (const tool of tools) {
    if (ids.has(tool.id)) problems.push(`工具 id 重复：${tool.id}`)
    ids.add(tool.id)

    const route = `${tool.api.method} ${tool.api.path}`
    if (paths.has(route)) problems.push(`接口路径重复：${route}（${tool.id}）`)
    paths.add(route)

    if (!categoryIndex.has(tool.category)) problems.push(`${tool.id} 指向未知分类 ${tool.category}`)
    if (tool.kind === 'custom' && !tool.component) {
      problems.push(`${tool.id} 为 custom 类型但缺少 component`)
    }

    const fieldKeys = new Set<string>()
    for (const field of tool.fields) {
      if (fieldKeys.has(field.key)) problems.push(`${tool.id} 字段 key 重复：${field.key}`)
      fieldKeys.add(field.key)
    }
    for (const result of tool.results) {
      if (fieldKeys.has(result.key)) {
        problems.push(`${tool.id} 结果 key 与字段 key 冲突：${result.key}`)
      }
      if (result.kind === 'table' && (!result.columns || result.columns.length === 0)) {
        problems.push(`${tool.id} 的表格结果 ${result.key} 缺少 columns`)
      }
    }
  }

  return problems
}

export const stats = {
  categories: categories.length,
  tools: tools.length,
}
