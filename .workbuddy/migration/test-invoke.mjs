/**
 * 集成验证：直接调用前端真实的 runTool()，检查
 * 1) 白名单命中的工具确实走后端 2) 未命中的走本地 3) 参数修正生效
 * 4) 后端挂掉时回退本地 / 不回退时报错
 * 运行：node .workbuddy/migration/test-invoke.mjs
 */
import { createServer } from 'vite'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')

const server = await createServer({
  root,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})

// ---- 浏览器环境桩 ----
// 注意：故意不伪造 document —— vue runtime-dom 与 element-plus 在 document 为 undefined 时
// 才走 SSR 分支；伪造一个半成品 document 反而会在 import 阶段就炸。
const store = new Map()
const localStorageStub = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
}
globalThis.localStorage = localStorageStub
const FAKE_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
try {
  Object.defineProperty(globalThis, 'navigator', { value: { userAgent: FAKE_UA }, configurable: true })
} catch {
  /* Node 内置 navigator 不可覆盖时，UA 用例会退化 */
}

const results = []
function check(name, condition, detail = '') {
  results.push({ name, ok: !!condition, detail })
  console.log(`[${condition ? ' OK ' : 'FAIL'}] ${name}${detail ? '  → ' + detail : ''}`)
}

try {
  const { createPinia, setActivePinia } = await server.ssrLoadModule('pinia')
  setActivePinia(createPinia())

  const { http } = await server.ssrLoadModule('/src/api/http.ts')
  http.defaults.baseURL = 'http://127.0.0.1:9020/api'

  // registry 要在打 DOM 桩之前加载：它会把 .vue 组件一起拖进来，而 vue runtime-dom
  // 在 document 为 undefined 时才走 SSR 分支。
  const { tools, buildDefaultValues } = await server.ssrLoadModule('/src/core/registry.ts')

  // axios 初始化完毕后再补 DOM / window 桩（pinia store 里用到了 matchMedia 与 documentElement）
  globalThis.window = {
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    localStorage: localStorageStub,
    location: { href: 'http://localhost:5173/' },
    setInterval: () => 0,
    clearInterval: () => {},
    setTimeout: (fn) => setTimeout(fn, 0),
    clearTimeout: (id) => clearTimeout(id),
  }
  globalThis.document = { documentElement: { classList: { toggle() {} }, style: {} } }

  const { runTool, isBackendTool, BACKEND_TOOL_IDS } = await server.ssrLoadModule('/src/api/invoke.ts')
  const { useAppStore } = await server.ssrLoadModule('/src/stores/app.ts')
  const app = useAppStore()

  const byId = new Map(tools.map((t) => [t.id, t]))
  const run = (id, values) => runTool(byId.get(id), values)

  console.log('\n== 白名单 ==')
  check('白名单 18 个', BACKEND_TOOL_IDS.size === 18, `实际 ${BACKEND_TOOL_IDS.size}`)
  check('全部 id 存在于注册表', [...BACKEND_TOOL_IDS].every((id) => byId.has(id)))
  check('开关默认已打开（.env）', app.useBackend === true, `useBackend=${app.useBackend}`)

  console.log('\n== 后端工具：真的走了接口 ==')
  const cases = [
    ['mime-lookup', { keyword: 'png' }, 'table'],
    ['http-status-lookup', { keyword: '404' }, 'table'],
    ['ipv6-lookup', { input: '2001:db8::1', prefix: 64 }, 'result'],
    ['mac-address-lookup', { mode: 'lookup', style: 'colon', input: '00:0C:29:1A:2B:3C', count: 5 }, 'list'],
    ['port-lookup', { keyword: '80', range: 'all' }, 'table'],
    ['holiday-lookup', { year: 2026, keyword: '', onlyStatutory: false }, 'table'],
    ['tax-calculator', { salary: 20000, insurance: 2000, special: 2000, bonus: 0, bonusSeparate: true }, 'summary'],
    ['currency-converter', { amount: 100, from: 'USD', to: 'CNY' }, 'result'],
    ['dns-lookup', { domain: 'example.com', types: ['A', 'MX'], provider: 'google' }, 'table'],
    ['domain-resolve', { domain: 'www.wikipedia.org', provider: 'google', ipv6: true }, 'ips'],
    ['ip-lookup', { ip: '8.8.8.8', remote: false, self: false }, 'info'],
    ['whois-lookup', { domain: 'example.com', raw: false }, 'info'],
    ['ssl-cert-check', { url: 'https://www.mozilla.org', timeout: 5000, probe: true }, 'checklist'],
    ['http-header-lookup', { url: 'https://httpbin.org/get', method: 'GET', headers: 'Accept: application/json' }, 'table'],
    ['ping-test', { target: 'https://www.baidu.com', count: 3, interval: 300, timeout: 3000 }, 'summary'],
    ['rsa-keygen', { modulusLength: 2048, usage: 'encrypt', hash: 'SHA-256' }, 'publicKey'],
  ]
  for (const [id, values, key] of cases) {
    try {
      const out = await run(id, values)
      check(id, out.source === 'backend' && out.values[key] !== undefined, `source=${out.source} ${out.warning ?? ''}`)
    } catch (error) {
      check(id, false, error.message)
    }
  }

  console.log('\n== 参数修正 ==')
  const ua = await run('user-agent-parse', { ua: '', useCurrent: true })
  check(
    'user-agent-parse 把浏览器 UA 传给了后端',
    ua.source === 'backend' && String(ua.values.raw).includes('Chrome/131'),
    `raw=${String(ua.values.raw).slice(0, 48)}… 浏览器=${ua.values.summary?.['浏览器']}`,
  )
  const clock = await run('current-timestamp', {})
  check(
    'current-timestamp 回传校时偏差',
    clock.source === 'backend' && String(clock.values.offsetText ?? '') !== '',
    `serverTime=${clock.values.serverTime} offsetText=${clock.values.offsetText}`,
  )

  console.log('\n== 未实现工具：保持本地、不发请求 ==')
  for (const id of ['chinese-simplified-traditional', 'bmi-calculator', 'json-format', 'roman-numeral']) {
    const tool = byId.get(id)
    const values = { ...buildDefaultValues(tool), ...(tool.samples?.[0]?.values ?? {}) }
    try {
      const out = await runTool(tool, values)
      check(id, out.source === 'local' && !out.warning, `source=${out.source} 是后端工具=${isBackendTool(id)}`)
    } catch (error) {
      check(id, false, `本地实现抛错：${error.message}`)
    }
  }

  console.log('\n== 关掉开关：后端工具也回本地 ==')
  app.useBackend = false
  const off = await run('mime-lookup', { keyword: 'png' })
  check('mime-lookup 关闭开关后走本地', off.source === 'local', `source=${off.source}`)
  app.useBackend = true

  console.log('\n== 后端不可用：自动回退 ==')
  http.defaults.baseURL = 'http://127.0.0.1:9099/api'
  app.backendFallback = true
  const fallback = await run('mime-lookup', { keyword: 'png' })
  check(
    '允许回退时降级本地并给提示',
    fallback.source === 'local' && !!fallback.warning && fallback.values.table !== undefined,
    fallback.warning?.slice(0, 40),
  )
  app.backendFallback = false
  let thrown = ''
  try {
    await run('mime-lookup', { keyword: 'png' })
  } catch (error) {
    thrown = error.message
  }
  check('禁止回退时抛出可读错误', thrown.includes('请求失败') || thrown !== '', thrown.slice(0, 60))

  const failed = results.filter((r) => !r.ok)
  console.log(`\n通过 ${results.length - failed.length} / ${results.length}，失败 ${failed.length}`)
  if (failed.length) {
    for (const f of failed) console.log('  ✗', f.name, f.detail)
    process.exitCode = 1
  }
} finally {
  await server.close()
}
