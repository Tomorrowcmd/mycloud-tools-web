/**
 * 后端已实现的工具白名单（唯一事实来源）。
 *
 * 与 `mycloud-tools-admin/docs/后端接口文档.md` 第 4 节一一对应（18 个）。
 * 其余工具后端未实现（请求会返回 404），保持浏览器本地计算。
 *
 * 本文件刻意不 import 任何模块，方便被脚本（docs 生成器）直接读取。
 */
export const BACKEND_TOOL_IDS: ReadonlySet<string> = new Set<string>([
  // network（11）
  'ip-lookup',
  'ipv6-lookup',
  'dns-lookup',
  'domain-resolve',
  'whois-lookup',
  'ping-test',
  'http-header-lookup',
  'user-agent-parse',
  'mac-address-lookup',
  'port-lookup',
  'ssl-cert-check',
  // datetime（2）
  'current-timestamp',
  'holiday-lookup',
  // calc（2）
  'tax-calculator',
  'currency-converter',
  // crypto（1）
  'rsa-keygen',
  // codec（2）
  'http-status-lookup',
  'mime-lookup',
])

/** 该工具是否由后端实现（与开关无关） */
export function isBackendTool(id: string): boolean {
  return BACKEND_TOOL_IDS.has(id)
}
