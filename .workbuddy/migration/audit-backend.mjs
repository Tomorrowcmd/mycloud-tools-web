/**
 * 一次性核对脚本：检查前端注册表中 18 个「后端已实现」工具的
 * api.method / api.path / results key 是否与后端接口文档一致。
 * 运行：node .workbuddy/migration/audit-backend.mjs
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')

const WHITELIST = [
  'ip-lookup', 'ipv6-lookup', 'dns-lookup', 'domain-resolve', 'whois-lookup',
  'ping-test', 'http-header-lookup', 'user-agent-parse', 'mac-address-lookup',
  'port-lookup', 'ssl-cert-check',
  'current-timestamp', 'holiday-lookup',
  'tax-calculator', 'currency-converter',
  'rsa-keygen',
  'http-status-lookup', 'mime-lookup',
]

const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const mod = await server.ssrLoadModule('/src/core/registry.ts')
  const tools = mod.tools
  console.log('registry total:', tools.length, 'categories:', mod.stats?.categories)
  const byId = new Map(tools.map((t) => [t.id, t]))
  const missing = WHITELIST.filter((id) => !byId.has(id))
  console.log('missing ids:', missing.length ? missing : 'none')
  for (const id of WHITELIST) {
    const t = byId.get(id)
    if (!t) continue
    console.log(
      [
        id.padEnd(20),
        t.category.padEnd(9),
        t.api.method.padEnd(5),
        t.api.path.padEnd(32),
        'kind=' + t.kind,
        'results=[' + t.results.map((r) => `${r.key}:${r.kind}`).join(', ') + ']',
        'fields=[' + t.fields.map((f) => `${f.key}:${f.kind}`).join(', ') + ']',
      ].join(' '),
    )
  }
  console.log('--- 全部工具 id（按分类） ---')
  const grouped = {}
  for (const t of tools) (grouped[t.category] ??= []).push(t.id)
  for (const [c, ids] of Object.entries(grouped)) console.log(c, ids.length, ids.join(','))
} finally {
  await server.close()
}
