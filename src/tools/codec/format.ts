import type { ToolDefinition } from '@/core/types'
import { asBool, asInt, asString, clamp, requireString, round, ToolError } from '@/lib/common'
import { cronNextRuns, describeCronField, DOW_NAMES, MONTH_NAMES, parseCron } from '@/lib/cron'
import MarkdownEditor from './components/MarkdownEditor.vue'
import RegexTester from './components/RegexTester.vue'

const CATEGORY = '/codec'

const MARKDOWN_SAMPLE = `# 云工具集

**Markdown 编辑器**支持 *斜体*、\`行内代码\`与实时预览。

## 功能列表

- 实时渲染
- 一键复制 HTML
- 导出 .md 文件

> 提示：左侧编辑，右侧预览。

\`\`\`ts
const tools = 130
console.log(tools)
\`\`\`

| 工具 | 分类 |
| --- | --- |
| JSON 格式化 | 编码转换 |
| 正则测试 | 编码转换 |
`

/** HTTP 状态码表：code / 英文短语 / 中文含义 / 类别 / 说明 */
const HTTP_STATUS: [number, string, string, string][] = [
  [100, 'Continue', '继续', '请求已收到，请继续发送剩余部分'],
  [101, 'Switching Protocols', '切换协议', '服务器同意切换协议，如升级到 WebSocket'],
  [102, 'Processing', '处理中', '服务器已接受请求但尚未完成处理'],
  [103, 'Early Hints', '预提示', '在最终响应前返回预加载链接'],
  [200, 'OK', '请求成功', '最常见的成功响应'],
  [201, 'Created', '已创建', '请求成功并创建了新资源'],
  [202, 'Accepted', '已接受', '请求已接受但尚未处理完成（异步任务）'],
  [203, 'Non-Authoritative Information', '非授权信息', '返回的是第三方副本'],
  [204, 'No Content', '无内容', '成功但没有返回主体，常用于 DELETE'],
  [205, 'Reset Content', '重置内容', '要求客户端重置视图'],
  [206, 'Partial Content', '部分内容', '范围请求成功，断点续传'],
  [207, 'Multi-Status', '多状态', 'WebDAV 批量操作返回多个状态'],
  [300, 'Multiple Choices', '多种选择', '资源有多种表示，需客户端选择'],
  [301, 'Moved Permanently', '永久移动', '资源已永久迁移到新 URL'],
  [302, 'Found', '临时移动', '资源临时位于新 URL'],
  [303, 'See Other', '查看其他', '应使用 GET 访问新 URL'],
  [304, 'Not Modified', '未修改', '协商缓存命中，使用本地副本'],
  [307, 'Temporary Redirect', '临时重定向', '保持方法不变的临时重定向'],
  [308, 'Permanent Redirect', '永久重定向', '保持方法不变的永久重定向'],
  [400, 'Bad Request', '错误请求', '请求语法或参数有误'],
  [401, 'Unauthorized', '未授权', '缺少或无效的身份凭证'],
  [402, 'Payment Required', '需要付款', '保留状态码'],
  [403, 'Forbidden', '禁止访问', '已认证但无权限'],
  [404, 'Not Found', '未找到', '服务器上没有该资源'],
  [405, 'Method Not Allowed', '方法不允许', '请求方法不被支持'],
  [406, 'Not Acceptable', '无法接受', '无法生成符合 Accept 头的内容'],
  [407, 'Proxy Authentication Required', '需要代理认证', '需要先通过代理认证'],
  [408, 'Request Timeout', '请求超时', '服务器等待请求超时'],
  [409, 'Conflict', '冲突', '请求与资源当前状态冲突'],
  [410, 'Gone', '已失效', '资源已永久删除且无转发地址'],
  [411, 'Length Required', '需要长度', '缺少 Content-Length 头'],
  [412, 'Precondition Failed', '前置条件失败', 'If-Match 等条件不满足'],
  [413, 'Payload Too Large', '请求体过大', '上传内容超出限制'],
  [414, 'URI Too Long', 'URI 过长', '请求 URL 超出服务器限制'],
  [415, 'Unsupported Media Type', '不支持的媒体类型', 'Content-Type 不被支持'],
  [416, 'Range Not Satisfiable', '范围不满足', '请求的范围无法提供'],
  [417, 'Expectation Failed', '期望失败', 'Expect 头无法满足'],
  [418, "I'm a teapot", '我是茶壶', 'RFC 2324 彩蛋，拒绝煮咖啡'],
  [421, 'Misdirected Request', '请求指向错误', '服务器无法处理该组合'],
  [422, 'Unprocessable Entity', '无法处理的实体', '语义正确但无法处理，常见校验失败'],
  [423, 'Locked', '已锁定', '资源被锁定'],
  [424, 'Failed Dependency', '依赖失败', 'WebDAV 前置请求失败'],
  [425, 'Too Early', '为时过早', '重放风险，拒绝早期数据'],
  [426, 'Upgrade Required', '需要升级', '要求升级协议'],
  [428, 'Precondition Required', '需要前置条件', '要求带条件头'],
  [429, 'Too Many Requests', '请求过多', '触发限流'],
  [431, 'Request Header Fields Too Large', '请求头过大', '请求头字段过大'],
  [451, 'Unavailable For Legal Reasons', '因法律原因不可用', '内容因法律要求被屏蔽'],
  [500, 'Internal Server Error', '服务器内部错误', '服务端未捕获异常'],
  [501, 'Not Implemented', '未实现', '服务器不支持该功能'],
  [502, 'Bad Gateway', '网关错误', '上游服务器返回无效响应'],
  [503, 'Service Unavailable', '服务不可用', '过载或维护中'],
  [504, 'Gateway Timeout', '网关超时', '上游服务器响应超时'],
  [505, 'HTTP Version Not Supported', 'HTTP 版本不支持', '不支持的协议版本'],
  [506, 'Variant Also Negotiates', '变体也协商', '内容协商配置错误'],
  [507, 'Insufficient Storage', '存储空间不足', 'WebDAV 存储不足'],
  [508, 'Loop Detected', '检测到循环', 'WebDAV 无限循环'],
  [510, 'Not Extended', '未扩展', '需要进一步扩展'],
  [511, 'Network Authentication Required', '需要网络认证', '需通过门户认证'],
]

const MIME_TYPES: [string, string, string][] = [
  ['html', 'text/html', '网页'],
  ['htm', 'text/html', '网页'],
  ['css', 'text/css', '样式表'],
  ['js', 'text/javascript', 'JavaScript'],
  ['mjs', 'text/javascript', 'JavaScript 模块'],
  ['json', 'application/json', 'JSON 数据'],
  ['xml', 'application/xml', 'XML 数据'],
  ['txt', 'text/plain', '纯文本'],
  ['md', 'text/markdown', 'Markdown'],
  ['csv', 'text/csv', '逗号分隔值'],
  ['png', 'image/png', 'PNG 图片'],
  ['jpg', 'image/jpeg', 'JPEG 图片'],
  ['jpeg', 'image/jpeg', 'JPEG 图片'],
  ['gif', 'image/gif', 'GIF 动图'],
  ['webp', 'image/webp', 'WebP 图片'],
  ['svg', 'image/svg+xml', 'SVG 矢量图'],
  ['ico', 'image/x-icon', '网站图标'],
  ['bmp', 'image/bmp', '位图'],
  ['avif', 'image/avif', 'AVIF 图片'],
  ['mp3', 'audio/mpeg', 'MP3 音频'],
  ['wav', 'audio/wav', 'WAV 音频'],
  ['ogg', 'audio/ogg', 'OGG 音频'],
  ['aac', 'audio/aac', 'AAC 音频'],
  ['flac', 'audio/flac', 'FLAC 无损音频'],
  ['mp4', 'video/mp4', 'MP4 视频'],
  ['webm', 'video/webm', 'WebM 视频'],
  ['mov', 'video/quicktime', 'QuickTime 视频'],
  ['avi', 'video/x-msvideo', 'AVI 视频'],
  ['mkv', 'video/x-matroska', 'Matroska 视频'],
  ['pdf', 'application/pdf', 'PDF 文档'],
  ['zip', 'application/zip', 'ZIP 压缩包'],
  ['rar', 'application/vnd.rar', 'RAR 压缩包'],
  ['7z', 'application/x-7z-compressed', '7-Zip 压缩包'],
  ['gz', 'application/gzip', 'Gzip 压缩包'],
  ['tar', 'application/x-tar', 'TAR 归档'],
  ['doc', 'application/msword', 'Word 97-2003'],
  ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Word 文档'],
  ['xls', 'application/vnd.ms-excel', 'Excel 97-2003'],
  ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Excel 表格'],
  ['ppt', 'application/vnd.ms-powerpoint', 'PPT 97-2003'],
  ['pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'PPT 演示'],
  ['woff', 'font/woff', 'WOFF 字体'],
  ['woff2', 'font/woff2', 'WOFF2 字体'],
  ['ttf', 'font/ttf', 'TrueType 字体'],
  ['otf', 'font/otf', 'OpenType 字体'],
  ['eot', 'application/vnd.ms-fontobject', '嵌入式字体'],
  ['wasm', 'application/wasm', 'WebAssembly'],
  ['apk', 'application/vnd.android.package-archive', '安卓安装包'],
  ['exe', 'application/vnd.microsoft.portable-executable', 'Windows 可执行文件'],
  ['dmg', 'application/x-apple-diskimage', 'macOS 磁盘镜像'],
  ['iso', 'application/x-iso9660-image', '光盘镜像'],
  ['sql', 'application/sql', 'SQL 脚本'],
  ['yaml', 'application/yaml', 'YAML 配置'],
  ['yml', 'application/yaml', 'YAML 配置'],
  ['toml', 'application/toml', 'TOML 配置'],
  ['ini', 'text/plain', 'INI 配置'],
  ['sh', 'text/x-shellscript', 'Shell 脚本'],
  ['py', 'text/x-python', 'Python 源码'],
  ['go', 'text/x-go', 'Go 源码'],
  ['rs', 'text/x-rust', 'Rust 源码'],
  ['java', 'text/x-java-source', 'Java 源码'],
  ['ts', 'text/typescript', 'TypeScript 源码'],
  ['tsx', 'text/typescript', 'TypeScript JSX'],
  ['vue', 'text/plain', 'Vue 单文件组件'],
  ['wgt', 'application/widget', 'Widget 包'],
  ['ics', 'text/calendar', '日历事件'],
  ['vcf', 'text/vcard', '联系人名片'],
  ['rtf', 'application/rtf', '富文本'],
  ['epub', 'application/epub+zip', '电子书'],
  ['mpkg', 'application/vnd.apple.installer+xml', 'macOS 安装包'],
  ['jar', 'application/java-archive', 'Java 归档'],
  ['bin', 'application/octet-stream', '二进制流'],
  ['dat', 'application/octet-stream', '二进制数据'],
]

function categoryOfStatus(code: number): string {
  if (code < 200) return '1xx 信息'
  if (code < 300) return '2xx 成功'
  if (code < 400) return '3xx 重定向'
  if (code < 500) return '4xx 客户端错误'
  return '5xx 服务端错误'
}


async function formatJson(input: string, indent: string, sortKeys: boolean, escapeUnicode: boolean): Promise<string> {
  let parsed: unknown
  try {
    parsed = JSON.parse(input)
  } catch (error) {
    throw new ToolError(`JSON 解析失败：${(error as Error).message}`)
  }
  const walk = (value: unknown): unknown => {
    if (!sortKeys || Array.isArray(value)) {
      return Array.isArray(value) ? value.map(walk) : value
    }
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>
      const sorted: Record<string, unknown> = {}
      for (const key of Object.keys(record).sort()) sorted[key] = walk(record[key])
      return sorted
    }
    return value
  }
  const processed = walk(parsed)
  const space = indent === 'tab' ? '\t' : Number(indent)
  let text = JSON.stringify(processed, null, space) ?? ''
  if (!escapeUnicode) {
    text = text.replace(/\\u([\da-f]{4})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
  }
  return text
}

function jsonStats(input: string): Record<string, string> {
  const parsed: unknown = JSON.parse(input)
  let objects = 0
  let arrays = 0
  let keys = 0
  let maxDepth = 0
  const walk = (value: unknown, depth: number): void => {
    maxDepth = Math.max(maxDepth, depth)
    if (Array.isArray(value)) {
      arrays++
      value.forEach((item) => walk(item, depth + 1))
      return
    }
    if (value && typeof value === 'object') {
      objects++
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        keys++
        void key
        walk(item, depth + 1)
      }
    }
  }
  walk(parsed, 1)
  return {
    对象数: String(objects),
    数组数: String(arrays),
    键总数: String(keys),
    最大嵌套深度: String(maxDepth),
    原始字节: String(new Blob([input]).size),
  }
}

export const codecFormatTools: ToolDefinition[] = [
  {
    id: 'json-format',
    name: 'JSON 格式化',
    category: 'codec',
    description: 'JSON 美化与缩进，支持按键排序与中文不转义',
    keywords: ['json', '格式化', '美化', 'pretty', 'indent'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/json-format` },
    fields: [
      { key: 'input', label: 'JSON 文本', kind: 'textarea', rows: 10, default: '{"name":"云工具集","tools":130,"tags":["dev","ops"],"meta":{"version":1}}', required: true },
      {
        key: 'indent',
        label: '缩进',
        kind: 'radio',
        default: '2',
        colSpan: 8,
        options: [
          { label: '2 空格', value: '2' },
          { label: '4 空格', value: '4' },
          { label: 'Tab', value: 'tab' },
        ],
      },
      { key: 'sortKeys', label: '按键名排序', kind: 'switch', default: false, colSpan: 8 },
      { key: 'escapeUnicode', label: '转义中文为 \\uXXXX', kind: 'switch', default: false, colSpan: 8 },
    ],
    results: [
      { key: 'output', label: '格式化结果', kind: 'code' },
      { key: 'stats', label: '结构统计', kind: 'kv' },
    ],
    samples: [{ label: '嵌套对象', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', 'JSON 文本')
      const output = await formatJson(input, asString(values['indent'], '2'), asBool(values['sortKeys']), asBool(values['escapeUnicode']))
      return { output, stats: jsonStats(input) }
    },
  },

  {
    id: 'json-minify',
    name: 'JSON 压缩',
    category: 'codec',
    description: '去除 JSON 中的空格与换行，输出最小体积',
    keywords: ['json', '压缩', 'minify', 'compact'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/json-minify` },
    fields: [
      { key: 'input', label: 'JSON 文本', kind: 'textarea', rows: 10, default: '{\n  "a": 1,\n  "b": [1, 2, 3]\n}', required: true },
    ],
    results: [
      { key: 'output', label: '压缩结果', kind: 'code' },
      { key: 'ratio', label: '压缩率', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', 'JSON 文本')
      let parsed: unknown
      try {
        parsed = JSON.parse(input)
      } catch (error) {
        throw new ToolError(`JSON 解析失败：${(error as Error).message}`)
      }
      const output = JSON.stringify(parsed) ?? ''
      const before = new Blob([input]).size
      const after = new Blob([output]).size
      const saved = before === 0 ? 0 : round(((before - after) / before) * 100, 2)
      return { output, ratio: `${before} B → ${after} B，节省 ${saved}%` }
    },
  },

  {
    id: 'json-validate',
    name: 'JSON 校验',
    category: 'codec',
    description: '检测 JSON 格式错误并给出错误位置与修复建议',
    keywords: ['json', '校验', 'validate', 'lint', '错误'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/json-validate` },
    fields: [
      { key: 'input', label: 'JSON 文本', kind: 'textarea', rows: 10, default: '{"a": 1, "b": }', required: true },
    ],
    results: [
      { key: 'valid', label: '是否合法', kind: 'badge' },
      { key: 'position', label: '错误位置', kind: 'text' },
      { key: 'message', label: '错误信息', kind: 'textarea' },
      { key: 'suggestion', label: '修复建议', kind: 'textarea' },
    ],
    samples: [
      { label: '非法', values: { input: '{"a": 1, "b": }' } },
      { label: '合法', values: { input: '{"a": 1}' } },
    ],
    run(values) {
      const input = requireString(values, 'input', 'JSON 文本')
      try {
        JSON.parse(input)
        return { valid: ['合法'], position: '', message: '', suggestion: '无需修复' }
      } catch (error) {
        const message = (error as Error).message
        const posMatch = /position (\d+)/.exec(message)
        const lineMatch = /line (\d+) column (\d+)/.exec(message)
        let position = ''
        if (lineMatch) position = `第 ${lineMatch[1]} 行，第 ${lineMatch[2]} 列`
        else if (posMatch) {
          const index = Number(posMatch[1])
          const before = input.slice(0, index)
          position = `第 ${before.split('\n').length} 行，偏移 ${index}`
        }
        const suggestions: string[] = []
        if (/Unexpected end/.test(message)) suggestions.push('JSON 被截断：检查是否缺少右括号 } 或 ]。')
        if (/Unexpected token/.test(message)) suggestions.push('存在非法字符：检查逗号、引号是否成对，键名是否加了双引号。')
        if (/in JSON at position/.test(message)) suggestions.push('常见原因：尾随逗号、单引号、未加引号的键、注释。')
        suggestions.push('可先用「JSON 格式化」工具定位问题行。')
        return { valid: ['非法'], position, message, suggestion: suggestions.join('\n') }
      }
    },
  },

  {
    id: 'json-to-xml',
    name: 'JSON 转 XML',
    category: 'codec',
    description: '把 JSON 数据转换为 XML 文档',
    keywords: ['json', 'xml', '转换', 'convert'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/json-to-xml` },
    fields: [
      { key: 'input', label: 'JSON 文本', kind: 'textarea', rows: 8, default: '{"user":{"name":"tom","age":18,"tags":["a","b"]}}', required: true },
      { key: 'root', label: '根节点名', kind: 'text', default: 'root', colSpan: 12 },
      { key: 'indent', label: '缩进空格', kind: 'int', default: 2, min: 0, max: 8, colSpan: 12 },
    ],
    results: [{ key: 'output', label: 'XML', kind: 'code' }],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', 'JSON 文本')
      let parsed: unknown
      try {
        parsed = JSON.parse(input)
      } catch (error) {
        throw new ToolError(`JSON 解析失败：${(error as Error).message}`)
      }
      const { XMLBuilder } = await import('fast-xml-parser')
      const root = asString(values['root'], 'root') || 'root'
      const builder = new XMLBuilder({
        format: true,
        indentBy: ' '.repeat(clampIndent(asInt(values['indent'], 2))),
        suppressEmptyNode: false,
        attributeNamePrefix: '@_',
      })
      const xml: string = builder.build({ [root]: parsed })
      return { output: `<?xml version="1.0" encoding="UTF-8"?>\n${xml}` }
    },
  },

  {
    id: 'json-to-yaml',
    name: 'JSON 转 YAML',
    category: 'codec',
    description: '把 JSON 数据转换为 YAML 配置',
    keywords: ['json', 'yaml', '转换', 'config'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/json-to-yaml` },
    fields: [
      { key: 'input', label: 'JSON 文本', kind: 'textarea', rows: 8, default: '{"server":{"host":"0.0.0.0","port":8080},"debug":false}', required: true },
      { key: 'indent', label: '缩进空格', kind: 'int', default: 2, min: 2, max: 8, colSpan: 12 },
      { key: 'quoteKeys', label: '给键加引号', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [{ key: 'output', label: 'YAML', kind: 'code' }],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', 'JSON 文本')
      let parsed: unknown
      try {
        parsed = JSON.parse(input)
      } catch (error) {
        throw new ToolError(`JSON 解析失败：${(error as Error).message}`)
      }
      const yaml = await import('js-yaml')
      const output = yaml.dump(parsed, {
        indent: clampIndent(asInt(values['indent'], 2)),
        lineWidth: -1,
        noRefs: true,
        forceQuotes: asBool(values['quoteKeys']),
      })
      return { output }
    },
  },

  {
    id: 'xml-format',
    name: 'XML 格式化',
    category: 'codec',
    description: 'XML 美化与压缩，并校验是否合法',
    keywords: ['xml', '格式化', '美化', '压缩'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/xml-format` },
    fields: [
      { key: 'input', label: 'XML 文本', kind: 'textarea', rows: 8, default: '<root><a>1</a><b><c>2</c></b></root>', required: true },
      {
        key: 'mode',
        label: '模式',
        kind: 'radio',
        default: 'pretty',
        options: [
          { label: '美化', value: 'pretty' },
          { label: '压缩', value: 'minify' },
        ],
      },
      { key: 'indent', label: '缩进空格', kind: 'int', default: 2, min: 0, max: 8, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '结果', kind: 'code' },
      { key: 'valid', label: '是否合法', kind: 'badge' },
      { key: 'error', label: '错误信息', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', 'XML 文本')
      const { XMLParser } = await import('fast-xml-parser')
      const parser = new XMLParser({ ignoreAttributes: false })
      try {
        const parsed = parser.parse(input)
        const pretty = asString(values['mode'], 'pretty') === 'pretty'
        const indent = ' '.repeat(clampIndent(asInt(values['indent'], 2)))
        const output = pretty ? prettyXml(input, indent) : input.replace(/>\s+</g, '><').trim()
        void parsed
        return { output, valid: ['合法'], error: '' }
      } catch (error) {
        return { output: input, valid: ['非法'], error: (error as Error).message }
      }
    },
  },

  {
    id: 'yaml-format',
    name: 'YAML 校验与美化',
    category: 'codec',
    description: '校验 YAML 语法并重新美化输出，展示顶层结构',
    keywords: ['yaml', 'yml', '校验', '美化'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/yaml-format` },
    fields: [
      { key: 'input', label: 'YAML 文本', kind: 'textarea', rows: 8, default: 'server:\n  host: 0.0.0.0\n  port: 8080\nlist:\n  - a\n  - b', required: true },
      { key: 'indent', label: '缩进空格', kind: 'int', default: 2, min: 2, max: 8, colSpan: 12 },
    ],
    results: [
      { key: 'output', label: '美化结果', kind: 'code' },
      { key: 'valid', label: '是否合法', kind: 'badge' },
      { key: 'error', label: '错误信息', kind: 'text' },
      { key: 'topKeys', label: '顶层键', kind: 'kv' },
    ],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', 'YAML 文本')
      const yaml = await import('js-yaml')
      try {
        const parsed = yaml.load(input)
        const output = yaml.dump(parsed, { indent: clampIndent(asInt(values['indent'], 2)), lineWidth: -1, noRefs: true })
        const topKeys: Record<string, string> = {}
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
            topKeys[key] = Array.isArray(value) ? `数组（${value.length} 项）` : typeof value
          }
        }
        return { output, valid: ['合法'], error: '', topKeys }
      } catch (error) {
        return { output: '', valid: ['非法'], error: (error as Error).message, topKeys: {} }
      }
    },
  },

  {
    id: 'sql-format',
    name: 'SQL 格式化',
    category: 'codec',
    description: 'SQL 语句美化，关键字大小写可选',
    keywords: ['sql', '格式化', '美化', 'query'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/sql-format` },
    fields: [
      { key: 'input', label: 'SQL', kind: 'textarea', rows: 8, default: 'select id, name, age from users where age > 18 and city = \'hz\' order by age desc limit 10', required: true },
      {
        key: 'keywordCase',
        label: '关键字大小写',
        kind: 'radio',
        default: 'upper',
        options: [
          { label: '大写', value: 'upper' },
          { label: '小写', value: 'lower' },
          { label: '保持', value: 'preserve' },
        ],
      },
      { key: 'indent', label: '缩进空格', kind: 'int', default: 2, min: 1, max: 8, colSpan: 12 },
    ],
    results: [{ key: 'output', label: '格式化 SQL', kind: 'code' }],
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const input = requireString(values, 'input', 'SQL')
      const { format } = await import('sql-formatter')
      const output = format(input, {
        language: 'sql',
        keywordCase: asString(values['keywordCase'], 'upper') as 'upper' | 'lower' | 'preserve',
        tabWidth: clampIndent(asInt(values['indent'], 2)),
        useTabs: false,
      })
      return { output }
    },
  },

  {
    id: 'sql-minify',
    name: 'SQL 压缩',
    category: 'codec',
    description: '去除 SQL 注释与多余空白，压缩为单行',
    keywords: ['sql', '压缩', 'minify'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/sql-minify` },
    fields: [
      { key: 'input', label: 'SQL', kind: 'textarea', rows: 8, default: 'SELECT a, -- 注释\n b FROM t /* 块注释 */ WHERE a = 1', required: true },
    ],
    results: [
      { key: 'output', label: '压缩结果', kind: 'code' },
      { key: 'ratio', label: '压缩率', kind: 'text' },
    ],
    samples: [{ label: '示例', values: {} }],
    run(values) {
      const input = requireString(values, 'input', 'SQL')
      let output = ''
      let inSingle = false
      let inDouble = false
      for (let i = 0; i < input.length; i++) {
        const char = input[i] ?? ''
        const next = input[i + 1] ?? ''
        if (!inSingle && !inDouble) {
          if (char === '-' && next === '-') {
            while (i < input.length && input[i] !== '\n') i++
            output += ' '
            continue
          }
          if (char === '/' && next === '*') {
            i += 2
            while (i < input.length && !((input[i] ?? '') === '*' && (input[i + 1] ?? '') === '/')) i++
            i++
            output += ' '
            continue
          }
        }
        if (char === "'" && !inDouble) inSingle = !inSingle
        if (char === '"' && !inSingle) inDouble = !inDouble
        output += char
      }
      output = output.replace(/\s+/g, ' ').replace(/\s*([,()=<>])\s*/g, '$1').trim()
      const before = new Blob([input]).size
      const after = new Blob([output]).size
      return { output, ratio: `${before} B → ${after} B，节省 ${before === 0 ? 0 : round(((before - after) / before) * 100, 2)}%` }
    },
  },

  {
    id: 'cron-parse',
    name: 'Cron 表达式解析',
    category: 'codec',
    description: '把 Cron 表达式翻译成中文含义，并推算未来触发时间',
    keywords: ['cron', '定时', 'schedule', '表达式', 'quartz'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/cron-parse` },
    fields: [
      { key: 'expression', label: 'Cron 表达式', kind: 'text', default: '0 0/5 * * * ?', mono: true, required: true, tip: '支持 5 位标准与 6/7 位 Quartz（首位为秒）' },
      {
        key: 'locale',
        label: '描述语言',
        kind: 'radio',
        default: 'zh_CN',
        colSpan: 12,
        options: [
          { label: '中文', value: 'zh_CN' },
          { label: '英文', value: 'en' },
        ],
      },
      { key: 'runs', label: '未来触发次数', kind: 'int', default: 5, min: 1, max: 20, colSpan: 12 },
    ],
    results: [
      { key: 'description', label: '含义', kind: 'textarea' },
      { key: 'fields', label: '字段拆解', kind: 'kv' },
      { key: 'nextRuns', label: '未来触发时间', kind: 'list' },
    ],
    samples: [
      { label: '每 5 分钟', values: { expression: '0 0/5 * * * ?' } },
      { label: '每天 8 点', values: { expression: '0 8 * * *' } },
      { label: '工作日 9:30', values: { expression: '30 9 * * 1-5' } },
    ],
    async run(values) {
      const expression = requireString(values, 'expression', 'Cron 表达式')
      const fields = parseCron(expression)
      const locale = asString(values['locale'], 'zh_CN')
      const count = clamp(asInt(values['runs'], 5), 1, 20)

      let description = ''
      try {
        const cronstrue = (await import('cronstrue/dist/cronstrue-i18n')).default
        description = cronstrue.toString(expression, { locale })
      } catch {
        const cronstrue = (await import('cronstrue')).default
        description = cronstrue.toString(expression)
      }

      const [sec, min, hour, dom, mon, dow] = fields.parts
      const fieldTable: Record<string, string> =
        fields.parts.length === 5
          ? {
              分: describeCronField(min ?? '*', undefined, '分钟'),
              时: describeCronField(hour ?? '*', undefined, '小时'),
              日: describeCronField(dom ?? '*', undefined, '日'),
              月: describeCronField(mon ?? '*', MONTH_NAMES, '月'),
              周: describeCronField(dow ?? '*', DOW_NAMES, '周'),
            }
          : {
              秒: sec ?? '*',
              分: describeCronField(min ?? '*', undefined, '分钟'),
              时: describeCronField(hour ?? '*', undefined, '小时'),
              日: describeCronField(dom ?? '*', undefined, '日'),
              月: describeCronField(mon ?? '*', MONTH_NAMES, '月'),
              周: describeCronField(dow ?? '*', DOW_NAMES, '周'),
            }

      return {
        description,
        fields: fieldTable,
        nextRuns: cronNextRuns(fields, count, new Date()),
      }
    },
  },

  {
    id: 'http-status-lookup',
    name: 'HTTP 状态码查询',
    category: 'codec',
    description: '查询 HTTP 状态码含义，支持按码值或关键词过滤',
    keywords: ['http', '状态码', 'status', '404', '500'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/http-status-lookup`, note: 'keyword 为空时返回全部状态码' },
    fields: [
      { key: 'keyword', label: '状态码或关键词', kind: 'text', default: '', placeholder: '例如 404 或 重定向', colSpan: 24 },
    ],
    results: [
      {
        key: 'table',
        label: '状态码',
        kind: 'table',
        copyable: false,
        columns: [
          { key: 'code', label: '码值', width: 80, mono: true },
          { key: 'phrase', label: '英文短语', width: 220 },
          { key: 'chinese', label: '中文含义', width: 160 },
          { key: 'category', label: '类别', width: 130 },
          { key: 'detail', label: '说明' },
        ],
      },
    ],
    samples: [
      { label: '404', values: { keyword: '404' } },
      { label: '重定向', values: { keyword: '重定向' } },
    ],
    run(values) {
      const keyword = asString(values['keyword']).trim().toLowerCase()
      const rows = HTTP_STATUS.filter(([code, phrase, chinese, detail]) => {
        if (!keyword) return true
        return (
          String(code).includes(keyword) ||
          phrase.toLowerCase().includes(keyword) ||
          chinese.includes(keyword) ||
          detail.includes(keyword)
        )
      }).map(([code, phrase, chinese, detail]) => ({
        code: String(code),
        phrase,
        chinese,
        category: categoryOfStatus(code),
        detail,
      }))
      return { table: rows }
    },
  },

  {
    id: 'mime-lookup',
    name: 'MIME 类型查询',
    category: 'codec',
    description: '文件扩展名与 MIME 类型双向查询',
    keywords: ['mime', 'content-type', '文件类型', '扩展名'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/mime-lookup`, note: 'keyword 为空时返回全部映射' },
    fields: [{ key: 'keyword', label: '扩展名或 MIME', kind: 'text', default: '', placeholder: '例如 png 或 application/json', colSpan: 24 }],
    results: [
      {
        key: 'table',
        label: 'MIME 映射',
        kind: 'table',
        copyable: false,
        columns: [
          { key: 'ext', label: '扩展名', width: 100, mono: true },
          { key: 'mime', label: 'MIME 类型', mono: true },
          { key: 'desc', label: '说明', width: 200 },
        ],
      },
    ],
    samples: [
      { label: 'png', values: { keyword: 'png' } },
      { label: 'json', values: { keyword: 'json' } },
    ],
    run(values) {
      const keyword = asString(values['keyword']).trim().toLowerCase().replace(/^\./, '')
      const rows = MIME_TYPES.filter(([ext, mime, desc]) => {
        if (!keyword) return true
        return ext.includes(keyword) || mime.toLowerCase().includes(keyword) || desc.includes(keyword)
      }).map(([ext, mime, desc]) => ({ ext: `.${ext}`, mime, desc }))
      return { table: rows }
    },
  },

  {
    id: 'ascii-convert',
    name: 'ASCII 编码转换',
    category: 'codec',
    description: '文本与 ASCII 码值互转，支持十/十六/八/二进制',
    keywords: ['ascii', '编码', '码值', '十六进制'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/ascii-convert` },
    fields: [
      {
        key: 'mode',
        label: '转换方向',
        kind: 'radio',
        default: 'toCode',
        options: [
          { label: '文本 → 码值', value: 'toCode' },
          { label: '码值 → 文本', value: 'toText' },
        ],
      },
      { key: 'input', label: '输入', kind: 'textarea', rows: 4, default: 'Hello', required: true, tip: '码值模式支持空格/逗号分隔，自动识别进制' },
      {
        key: 'radix',
        label: '码值进制',
        kind: 'radio',
        default: '10',
        options: [
          { label: '十进制', value: '10' },
          { label: '十六进制', value: '16' },
          { label: '八进制', value: '8' },
          { label: '二进制', value: '2' },
        ],
      },
      {
        key: 'separator',
        label: '分隔符',
        kind: 'radio',
        default: 'space',
        options: [
          { label: '空格', value: 'space' },
          { label: '逗号', value: 'comma' },
          { label: '无', value: 'none' },
        ],
      },
    ],
    results: [
      { key: 'output', label: '转换结果', kind: 'code' },
      {
        key: 'table',
        label: '字符明细',
        kind: 'table',
        copyable: false,
        columns: [
          { key: 'char', label: '字符', width: 70 },
          { key: 'dec', label: '十进制', width: 90, mono: true },
          { key: 'hex', label: '十六进制', width: 90, mono: true },
          { key: 'bin', label: '二进制', mono: true },
        ],
      },
    ],
    samples: [
      { label: 'Hello', values: { mode: 'toCode', input: 'Hello' } },
      { label: '72 101', values: { mode: 'toText', input: '72 101 108 108 111' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入')
      const radix = asInt(values['radix'], 10)
      const separator = asString(values['separator'], 'space')
      const joiner = separator === 'space' ? ' ' : separator === 'comma' ? ',' : ''

      if (asString(values['mode']) === 'toCode') {
        const chars = [...input]
        const codes = chars.map((char) => char.codePointAt(0)?.toString(radix).toUpperCase() ?? '')
        return {
          output: codes.join(joiner),
          table: chars.map((char) => {
            const code = char.codePointAt(0) ?? 0
            return {
              char: char === ' ' ? '␣' : char,
              dec: String(code),
              hex: code.toString(16).toUpperCase().padStart(2, '0'),
              bin: code.toString(2).padStart(8, '0'),
            }
          }),
        }
      }

      const tokens = input.split(/[\s,]+/).filter(Boolean)
      let text = ''
      for (const token of tokens) {
        const cleaned = token.replace(/^0[xXbBoO]/, '')
        const value = Number.parseInt(cleaned, radix)
        if (Number.isNaN(value)) throw new ToolError(`无法解析的码值：${token}`)
        text += String.fromCodePoint(value)
      }
      return {
        output: text,
        table: [...text].map((char) => {
          const code = char.codePointAt(0) ?? 0
          return {
            char: char === ' ' ? '␣' : char,
            dec: String(code),
            hex: code.toString(16).toUpperCase().padStart(2, '0'),
            bin: code.toString(2).padStart(8, '0'),
          }
        }),
      }
    },
  },

  {
    id: 'markdown-editor',
    name: 'Markdown 编辑器',
    category: 'codec',
    description: '左侧编辑、右侧实时预览的 Markdown 编辑器，支持导出 .md 与复制 HTML',
    keywords: ['markdown', 'md', '编辑器', '预览', '导出'],
    kind: 'custom',
    component: MarkdownEditor,
    autoRun: true,
    api: { method: 'POST', path: `${CATEGORY}/markdown-editor` },
    fields: [
      {
        key: 'markdown',
        label: 'Markdown 源码',
        kind: 'textarea',
        rows: 16,
        default: MARKDOWN_SAMPLE,
        required: true,
      },
      { key: 'breaks', label: '单换行转 <br>', kind: 'switch', default: false },
    ],
    results: [{ key: 'html', label: '渲染 HTML', kind: 'html' }],
    async run(values) {
      const markdown = asString(values['markdown'])
      const { marked } = await import('marked')
      marked.setOptions({ gfm: true, breaks: asBool(values['breaks']) })
      const html = await marked.parse(markdown)
      return { html }
    },
  },

  {
    id: 'regex-tester',
    name: '正则表达式测试',
    category: 'codec',
    description: '实时高亮匹配结果、展示分组与索引的正则测试器',
    keywords: ['正则', 'regex', '匹配', '测试', 'regexp'],
    kind: 'custom',
    component: RegexTester,
    autoRun: true,
    api: { method: 'POST', path: `${CATEGORY}/regex-tester` },
    fields: [
      { key: 'pattern', label: '正则表达式', kind: 'text', default: '(\\d{4})-(\\d{2})-(\\d{2})', mono: true, required: true },
      { key: 'flags', label: '修饰符', kind: 'text', default: 'g', mono: true, tip: '常用 g 全局 / i 忽略大小写 / m 多行 / s 单行 / u Unicode' },
      { key: 'text', label: '测试文本', kind: 'textarea', rows: 6, default: '2026-11-15 上线，2026-12-01 复盘', required: true },
      { key: 'replaceWith', label: '替换为', kind: 'text', default: '', placeholder: '支持 $1 $2 分组引用，留空则不替换' },
    ],
    results: [
      { key: 'count', label: '匹配数量', kind: 'text' },
      {
        key: 'matches',
        label: '匹配明细',
        kind: 'table',
        copyable: false,
        columns: [
          { key: 'index', label: '#', width: 60 },
          { key: 'match', label: '匹配内容', width: 200, mono: true },
          { key: 'range', label: '位置', width: 110, mono: true },
          { key: 'groups', label: '分组' },
        ],
      },
      { key: 'replaced', label: '替换结果', kind: 'code' },
    ],
    samples: [
      { label: '日期', values: { pattern: '(\\d{4})-(\\d{2})-(\\d{2})', flags: 'g' } },
      { label: '手机号', values: { pattern: '1[3-9]\\d{9}', flags: 'g', text: '联系电话 13800138000，备用 15900000000' } },
    ],
    run(values) {
      const pattern = requireString(values, 'pattern', '正则表达式')
      const flags = asString(values['flags'], 'g')
      const text = asString(values['text'])
      const replaceWith = asString(values['replaceWith'])

      let regex: RegExp
      try {
        regex = new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`)
      } catch (error) {
        throw new ToolError(`正则表达式无效：${(error as Error).message}`)
      }

      const rows: Record<string, string>[] = []
      let matched = 0
      for (const item of text.matchAll(regex)) {
        matched++
        if (matched > 500) break
        const start = item.index ?? 0
        const groups = item.slice(1).map((group, i) => `$${i + 1} = ${group ?? ''}`)
        if (item.groups) {
          for (const [name, value] of Object.entries(item.groups)) groups.push(`${name} = ${value ?? ''}`)
        }
        rows.push({
          index: String(matched),
          match: item[0] === '' ? '(空匹配)' : item[0],
          range: `${start}-${start + item[0].length}`,
          groups: groups.length === 0 ? '-' : groups.join(' | '),
        })
      }

      const replaced = replaceWith === '' ? '' : text.replace(new RegExp(pattern, flags.includes('g') ? flags : `${flags}g`), replaceWith)
      return {
        count: matched === 0 ? '没有匹配' : `共匹配 ${matched}${matched > 500 ? '+' : ''} 处`,
        matches: rows,
        replaced,
      }
    },
  },
]

function clampIndent(value: number): number {
  return Math.min(Math.max(value, 0), 8)
}

/** 轻量 XML 美化：按标签层级补缩进，不改动标签内文本 */
function prettyXml(input: string, indent: string): string {
  const tokens = input.replace(/>\s*</g, '><').trim().split(/(?=<)|(?<=>)/g).filter((token) => token.trim() !== '')
  let depth = 0
  const lines: string[] = []
  for (const token of tokens) {
    if (token.startsWith('</')) {
      depth = Math.max(0, depth - 1)
      lines.push(indent.repeat(depth) + token)
    } else if (token.startsWith('<') && token.endsWith('/>')) {
      lines.push(indent.repeat(depth) + token)
    } else if (token.startsWith('<')) {
      const isDeclaration = token.startsWith('<?')
      lines.push(indent.repeat(depth) + token)
      if (!isDeclaration && !token.endsWith('/>')) depth++
    } else {
      lines.push(indent.repeat(depth) + token.trim())
    }
  }
  return lines.join('\n')
}
