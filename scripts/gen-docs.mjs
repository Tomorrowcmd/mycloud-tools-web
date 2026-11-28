/**
 * 文档生成器：从 src/core/registry.ts 的工具注册表导出
 * docs/功能说明书.md 与 docs/API接口文档.md。
 * 运行方式：node scripts/gen-docs.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

const FIELD_TYPE = {
  text: 'string',
  textarea: 'string',
  number: 'number',
  int: 'integer',
  select: 'string',
  multiselect: 'string[]',
  radio: 'string',
  switch: 'boolean',
  slider: 'number',
  tags: 'string[]',
  datetime: 'string',
  date: 'string',
  color: 'string',
}

const RESULT_TYPE = {
  text: 'string',
  textarea: 'string',
  code: 'string',
  html: 'string（已转义的 HTML）',
  table: 'object[]',
  kv: 'object<string, string>',
  badge: 'string[]',
  meter: '{ value: number, label?: string }',
  list: 'string[]',
}

const KIND_LABEL = {
  transform: '转换型（输入变化自动重算）',
  generator: '生成型（点击按钮执行）',
  pair: '双输入型',
  lookup: '查询型',
  custom: '自定义交互组件',
}

function mdEscape(text) {
  return String(text ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
}

function fmtDefault(value) {
  if (value === undefined) return '—'
  if (Array.isArray(value)) return value.length === 0 ? '[]' : JSON.stringify(value)
  if (typeof value === 'string') return value === '' ? '空字符串' : `\`${value}\``
  return String(value)
}

function optionsText(options) {
  if (!options || options.length === 0) return '—'
  return options.map((item) => `${item.value}`).join(' / ')
}

const server = await createServer({
  configFile: resolve(root, 'vite.config.ts'),
  root,
  server: { middlewareMode: true, hmr: false },
  logLevel: 'error',
})

try {
  const registry = await server.ssrLoadModule('/src/core/registry.ts')
  const { categories, tools } = registry
  // 后端已实现的工具白名单（唯一事实来源在 src/core/backend-tools.ts）
  const { BACKEND_TOOL_IDS } = await server.ssrLoadModule('/src/core/backend-tools.ts')

  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  /* ------------------------------------------------------------------ */
  /* 功能说明书                                                          */
  /* ------------------------------------------------------------------ */
  const spec = []
  spec.push('# 云工具集（CloudTools）功能说明书')
  spec.push('')
  spec.push(`> 版本：v1.0　生成日期：${today}　工具总数：${tools.length}　分类数：${categories.length}`)
  spec.push('')
  spec.push('## 1. 产品概述')
  spec.push('')
  spec.push('云工具集是一个面向日常开发与办公场景的在线工具箱，覆盖数字转换、随机生成、编解码、文本处理、时间日期、加密哈希、网络诊断与各类计算器。')
  spec.push('')
  spec.push('技术栈：Vue 3.5 + Vite 8 + TypeScript（严格模式）+ Tailwind CSS 4 + Element Plus 2.14 + Pinia + Vue Router，HTTP 请求统一使用 axios。')
  spec.push('')
  spec.push('## 2. 计算模式')
  spec.push('')
  spec.push('| 模式 | 说明 |')
  spec.push('| --- | --- |')
  spec.push('| 浏览器本地模式（默认） | 每个工具都内置 TypeScript 本地实现，数据不出本机，无需后端即可完整使用 |')
  spec.push('| 后端接口模式 | 在「设置」页开启后，工具改为调用 Gin 后端 `/api/v1/<category>/<tool-id>` 接口 |')
  spec.push('| 降级策略 | 后端模式下请求失败时自动回退到本地实现，并在结果区给出黄色警告提示 |')
  spec.push('')
  spec.push('本地实现与后端接口的入参、出参完全一致（字段 key 即接口参数名，结果 key 即响应 data 的 key），因此切换模式不需要改动任何页面代码。')
  spec.push('')
  spec.push('## 3. 信息架构')
  spec.push('')
  spec.push('| 分类 | 分类 ID | 工具数 | 说明 |')
  spec.push('| --- | --- | --- | --- |')
  for (const category of categories) {
    const count = tools.filter((tool) => tool.category === category.id).length
    spec.push(`| ${category.name} | \`${category.id}\` | ${count} | ${mdEscape(category.description)} |`)
  }
  spec.push('')
  spec.push('## 4. 通用交互规范')
  spec.push('')
  spec.push('- 工具页左侧为输入参数，右侧为输出结果；`转换型 / 查询型` 工具在输入变化 260ms 后自动执行，其余工具点击主按钮执行。')
  spec.push('- 每个工具提供「示例」快捷填充按钮与「接口说明」弹窗（展示对应后端接口的请求/响应结构）。')
  spec.push('- 所有结果均支持单项复制与「复制全部结果」。')
  spec.push('- 支持暗色 / 亮色主题切换，主题偏好持久化在 localStorage。')
  spec.push('- 输入校验失败时以红色错误提示展示中文原因（如「IPv4 段超出 0-255」），不会抛出原始堆栈。')
  spec.push('')
  spec.push('### 4.1 字段类型')
  spec.push('')
  spec.push('| 类型 | 控件 | 值类型 |')
  spec.push('| --- | --- | --- |')
  spec.push('| text / textarea | 单行 / 多行文本 | string |')
  spec.push('| number / int / slider | 数字输入 / 滑块 | number / integer |')
  spec.push('| select / multiselect | 下拉单选 / 多选 | string / string[] |')
  spec.push('| radio / switch | 单选按钮组 / 开关 | string / boolean |')
  spec.push('| tags | 标签输入 | string[] |')
  spec.push('| datetime / date | 日期时间 / 日期选择 | `YYYY-MM-DD HH:mm:ss` / `YYYY-MM-DD` |')
  spec.push('| color | 取色器 | `#rrggbb` |')
  spec.push('')
  spec.push('### 4.2 结果类型')
  spec.push('')
  spec.push('| 类型 | 展示形式 |')
  spec.push('| --- | --- |')
  spec.push('| text | 单行短文本 |')
  spec.push('| textarea | 多行文本块 |')
  spec.push('| code | 等宽代码块 |')
  spec.push('| html | 渲染 HTML（Markdown 预览等，内容已转义） |')
  spec.push('| table | 表格 |')
  spec.push('| kv | 键值对列表 |')
  spec.push('| badge | 标签组 |')
  spec.push('| meter | 0~100 进度条 |')
  spec.push('| list | 字符串列表（逐条可复制） |')
  spec.push('')
  spec.push('## 5. 分类功能明细')

  for (const category of categories) {
    const list = tools.filter((tool) => tool.category === category.id)
    spec.push('')
    spec.push(`### 5.${categories.indexOf(category) + 1} ${category.name}（${list.length} 项）`)
    spec.push('')
    spec.push(mdEscape(category.description))
    spec.push('')
    spec.push('| # | 工具 | ID | 交互形态 | 功能说明 |')
    spec.push('| --- | --- | --- | --- | --- |')
    list.forEach((tool, index) => {
      spec.push(`| ${index + 1} | ${tool.name} | \`${tool.id}\` | ${KIND_LABEL[tool.kind]} | ${mdEscape(tool.description)} |`)
    })

    for (const tool of list) {
      spec.push('')
      spec.push(`#### ${tool.name}（\`${tool.id}\`）`)
      spec.push('')
      spec.push(mdEscape(tool.description))
      spec.push('')
      spec.push('**输入参数**')
      spec.push('')
      spec.push('| 参数 | 说明 | 类型 | 必填 | 默认值 | 可选值 |')
      spec.push('| --- | --- | --- | --- | --- | --- |')
      for (const field of tool.fields) {
        spec.push(
          `| \`${field.key}\` | ${mdEscape(field.label)}${field.showWhen ? '（条件显示）' : ''} | ${FIELD_TYPE[field.kind]} | ${field.required ? '是' : '否'} | ${mdEscape(fmtDefault(field.default))} | ${mdEscape(optionsText(field.options))} |`,
        )
      }
      spec.push('')
      spec.push('**输出结果**')
      spec.push('')
      spec.push('| 字段 | 说明 | 类型 |')
      spec.push('| --- | --- | --- |')
      for (const result of tool.results) {
        const extra =
          result.kind === 'table' && result.columns
            ? `，列：${result.columns.map((column) => column.key).join(', ')}`
            : ''
        spec.push(`| \`${result.key}\` | ${mdEscape(result.label)} | ${RESULT_TYPE[result.kind]}${extra} |`)
      }
      if (tool.samples?.length) {
        spec.push('')
        spec.push(`**示例**：${tool.samples.map((sample) => `${sample.label} \`${JSON.stringify(sample.values)}\``).join('；')}`)
      }
      if (tool.docs) {
        spec.push('')
        spec.push(`> ${mdEscape(tool.docs)}`)
      }
    }
  }

  spec.push('')
  spec.push('## 6. 本地能力边界与后端增强点')
  spec.push('')
  spec.push('以下能力浏览器无法独立完成，本地模式已给出可计算部分并明确标注「需后端」，后端实现时应补齐：')
  spec.push('')
  spec.push('| 工具 | 本地可做 | 需后端补齐 |')
  spec.push('| --- | --- | --- |')
  spec.push('| IP 地址查询 | 分类 / 进制 / 作用域分析，联网归属地（ipwho.is） | 稳定归属地、ASN、运营商数据源 |')
  spec.push('| DNS 查询 / 域名解析 | 浏览器直连 DoH（Google / Cloudflare / 阿里） | 内网域名解析、指定 DNS 服务器 |')
  spec.push('| Whois 查询 | RDAP（rdap.org） | 43 端口传统 Whois，覆盖未开放 RDAP 的 TLD |')
  spec.push('| Ping 测试 | HTTP(S) 应用层往返耗时与丢包 | 真实 ICMP、TTL |')
  spec.push('| HTTP Header 查询 | CORS 允许暴露的响应头 | 完整响应头、重定向链 |')
  spec.push('| SSL 证书检查 | 协议与可达性探测 | 证书颁发者、有效期、SAN、TLS 版本、证书链 |')
  spec.push('| MAC 地址查询 | 格式转换、属性分析、内置常见 OUI | 完整 IEEE OUI 厂商库 |')
  spec.push('| 货币汇率换算 | 内置静态参考汇率 | 实时汇率与更新时间 |')
  spec.push('| 节假日查询 | 内置 2024–2027 参考数据 | 官方节假日/调休数据接口 |')
  spec.push('')
  spec.push('## 7. 功能去重与合并说明')
  spec.push('')
  spec.push('功能说明文档中部分条目在多个章节重复出现，前端按「同一能力只保留一个入口、不同形态拆分」的原则合并：')
  spec.push('')
  spec.push('| 重复条目 | 合并结果 |')
  spec.push('| --- | --- |')
  spec.push('| HTTP 状态码查询 | 仅保留 `codec/http-status-lookup` |')
  spec.push('| Base64 / URL / HTML / Unicode 编解码 | `codec` 提供单向简单转换，`crypto` 提供双向、多进制、带选项的版本 |')
  spec.push('| AES / RSA / HMAC / SHA | `codec` 为演示型简化版，`crypto` 为完整版（多模式、密钥派生、PBKDF2 迭代） |')
  spec.push('| UUID 生成 | `random/uuid-generator` 负责批量生成，`codec/uuid-advanced` 负责 v4/v7/Nil 与解析 |')
  spec.push('| 金额大写转换 | `number/amount-to-cn` 为唯一入口 |')
  spec.push('')
  spec.push('## 8. 附录：本地依赖库')
  spec.push('')
  spec.push('| 依赖 | 用途 |')
  spec.push('| --- | --- |')
  spec.push('| dayjs（+9 插件） | 时间日期计算与时区转换 |')
  spec.push('| js-yaml / fast-xml-parser | YAML、XML 解析与格式化 |')
  spec.push('| sql-formatter | SQL 格式化 |')
  spec.push('| cronstrue（i18n zh_CN） | Cron 表达式中文描述 |')
  spec.push('| marked | Markdown 渲染 |')
  spec.push('| opencc-js | 简繁转换 |')
  spec.push('| pinyin-pro | 汉字转拼音 |')
  spec.push('| diff | 文本差异对比 |')
  spec.push('| crypto-js | MD5、DES/3DES、AES 口令模式 |')
  spec.push('| bcryptjs | Bcrypt 哈希与校验 |')
  spec.push('| Web Crypto API | SHA/HMAC/PBKDF2/RSA-OAEP、安全随机数 |')
  spec.push('')

  /* ------------------------------------------------------------------ */
  /* API 接口文档                                                        */
  /* ------------------------------------------------------------------ */
  const api = []
  api.push('# 云工具集 API 接口文档（Go / Gin + SQLite 后端实现依据）')
  api.push('')
  api.push(`> 版本：v1.0　生成日期：${today}　接口总数：${tools.length}`)
  api.push('>')
  api.push(
    `> **后端实现进度：${BACKEND_TOOL_IDS.size} / ${tools.length}**（下表标 ✅ 的已由 \`mycloud-tools-admin\` 实现并接通，` +
      `其余由前端浏览器本地计算，白名单见 \`src/core/backend-tools.ts\`）`,
  )
  api.push('')
  api.push('## 1. 全局约定')
  api.push('')
  api.push('| 项 | 约定 |')
  api.push('| --- | --- |')
  api.push('| Base URL | 前端 `VITE_API_BASE_URL`，默认 `/api`（Vite 开发代理到 `http://127.0.0.1:9020`） |')
  api.push('| 版本前缀 | `/v1`，完整路径 = `/api` + `/v1` + 接口 path |')
  api.push('| Content-Type | POST 请求为 `application/json; charset=utf-8`；GET 请求参数走 query string |')
  api.push('| 字符编码 | UTF-8 |')
  api.push('| 时间格式 | 日期 `YYYY-MM-DD`，日期时间 `YYYY-MM-DD HH:mm:ss`，时间戳默认秒 |')
  api.push('')
  api.push('### 1.1 统一响应包装')
  api.push('')
  api.push('```json')
  api.push('{')
  api.push('  "code": 0,')
  api.push('  "message": "ok",')
  api.push('  "data": { }')
  api.push('}')
  api.push('```')
  api.push('')
  api.push('- `code = 0` 表示成功；非 0 表示业务错误，前端会把 `message` 直接展示给用户，因此 message 必须是可读的中文。')
  api.push('- `data` 的 key 必须与本文档「响应 data」表格中的 key 完全一致（前端按 key 渲染结果）。')
  api.push('- HTTP 状态码建议：成功 200；参数错误 400；未找到 404；服务端错误 500。前端对非 2xx 一律走降级逻辑。')
  api.push('')
  api.push('### 1.2 错误码建议')
  api.push('')
  api.push('| code | 含义 |')
  api.push('| --- | --- |')
  api.push('| 0 | 成功 |')
  api.push('| 40001 | 参数缺失 |')
  api.push('| 40002 | 参数格式错误（message 中说明字段与原因） |')
  api.push('| 40003 | 参数超出取值范围 |')
  api.push('| 50001 | 内部错误 |')
  api.push('| 50002 | 依赖的第三方服务不可用 |')
  api.push('')
  api.push('### 1.3 请求参数与响应字段命名')
  api.push('')
  api.push('- 请求参数名 = 前端字段 `key`（见各接口「请求参数」表）。')
  api.push('- 带 `showWhen` 标记的参数为条件参数：界面隐藏时前端仍会提交当前值，后端应忽略或按默认处理。')
  api.push('- 响应 `data` 的 key = 前端结果 `key`；`table` 类型返回对象数组，数组元素的 key 与「列」一致。')
  api.push('')
  api.push('## 2. 接口清单')
  api.push('')
  api.push('| # | 分类 | 接口 | 方法 | 路径 | 后端 |')
  api.push('| --- | --- | --- | --- | --- | --- |')
  tools.forEach((tool, index) => {
    const done = BACKEND_TOOL_IDS.has(tool.id) ? '✅ 已实现' : '本地'
    api.push(
      `| ${index + 1} | ${tool.category} | ${tool.name} | ${tool.api.method} | \`/api/v1${tool.api.path}\` | ${done} |`,
    )
  })

  for (const category of categories) {
    const list = tools.filter((tool) => tool.category === category.id)
    api.push('')
    api.push(`## ${categories.indexOf(category) + 3}. ${category.name}（${category.id}）`)
    for (const tool of list) {
      api.push('')
      const mark = BACKEND_TOOL_IDS.has(tool.id) ? '　✅ 已实现' : ''
      api.push(`### ${tool.name} \`${tool.api.method} /api/v1${tool.api.path}\`${mark}`)
      api.push('')
      api.push(mdEscape(tool.description))
      if (tool.api.note) {
        api.push('')
        api.push(`> ${mdEscape(tool.api.note)}`)
      }
      api.push('')
      api.push('**请求参数**')
      api.push('')
      api.push('| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |')
      api.push('| --- | --- | --- | --- | --- |')
      for (const field of tool.fields) {
        const opts = optionsText(field.options)
        const note = field.tip ? mdEscape(field.tip) : ''
        const last = opts === '—' ? note || '—' : note ? `${opts}；${note}` : opts
        api.push(
          `| \`${field.key}\` | ${FIELD_TYPE[field.kind]} | ${field.required ? '是' : '否'} | ${mdEscape(fmtDefault(field.default))} | ${last} |`,
        )
      }
      api.push('')
      api.push('**响应 data**')
      api.push('')
      api.push('| 字段 | 类型 | 说明 |')
      api.push('| --- | --- | --- |')
      for (const result of tool.results) {
        const extra =
          result.kind === 'table' && result.columns
            ? `列：${result.columns.map((column) => `\`${column.key}\``).join(', ')}`
            : ''
        api.push(`| \`${result.key}\` | ${RESULT_TYPE[result.kind]} | ${mdEscape(result.label)}${extra ? `（${extra}）` : ''} |`)
      }
      if (tool.samples?.length) {
        const sample = tool.samples[0]
        api.push('')
        api.push('**示例请求**')
        api.push('')
        api.push('```http')
        if (tool.api.method === 'GET') {
          const query = Object.entries(sample.values)
            .map(([key, value]) => `${key}=${encodeURIComponent(typeof value === 'object' ? JSON.stringify(value) : String(value))}`)
            .join('&')
          api.push(`${tool.api.method} /api/v1${tool.api.path}${query ? `?${query}` : ''}`)
        } else {
          api.push(`${tool.api.method} /api/v1${tool.api.path}`)
          api.push('Content-Type: application/json')
          api.push('')
          api.push(JSON.stringify(sample.values, null, 2))
        }
        api.push('```')
      }
    }
  }

  api.push('')
  api.push('## 11. 后端存储与实现建议')
  api.push('')
  api.push('以下数据建议使用 SQLite 表持久化，并提供管理入口：')
  api.push('')
  api.push('| 表 | 用途 | 关联接口 |')
  api.push('| --- | --- | --- |')
  api.push('| `currency_rate` | 实时/每日汇率（code, name, cny, updated_at） | currency-converter |')
  api.push('| `holiday` | 节假日与调休（date, name, is_workday, year） | holiday-lookup |')
  api.push('| `oui_vendor` | IEEE OUI 厂商前缀库 | mac-address-lookup |')
  api.push('| `port_info` | IANA 端口注册表 | port-lookup |')
  api.push('| `http_status` | HTTP 状态码说明 | http-status-lookup |')
  api.push('| `mime_type` | MIME 类型表 | mime-lookup |')
  api.push('| `tax_bracket` | 个税税率表（月度/年度） | tax-calculator |')
  api.push('| `tool_usage` | 工具调用统计（tool_id, count, last_used_at），用于首页「常用」 | 全部 |')
  api.push('')
  api.push('实现要点：')
  api.push('')
  api.push('1. 表达式类接口（basic-calculator / scientific-calculator）必须自建解析器，禁止 eval / goja 直接执行用户输入。')
  api.push('2. 网络类接口（ping / dns / whois / ssl）建议设置 5~10s 超时并缓存结果 60s，避免被前端自动执行打爆。')
  api.push('3. 所有接口应为无状态纯计算，除 `tool_usage` 外不需要写库，便于水平扩展。')
  api.push('4. 建议为 `/api/v1/*` 增加限流中间件（如每 IP 60 req/min）。')
  api.push('')

  mkdirSync(resolve(root, 'docs'), { recursive: true })
  writeFileSync(resolve(root, 'docs/功能说明书.md'), spec.join('\n'), 'utf-8')
  writeFileSync(resolve(root, 'docs/API接口文档.md'), api.join('\n'), 'utf-8')
  console.log(`docs generated: ${tools.length} tools, spec ${spec.length} lines, api ${api.length} lines`)
} finally {
  await server.close()
}
