import type { ToolDefinition } from '@/core/types'
import { asBool, asInt, asString, asStringArray, clamp, requireString, round, ToolError } from '@/lib/common'
import {
  analyzeIpv4,
  analyzeSubnet,
  COMMON_PORTS,
  compressIpv6,
  dnsStatusName,
  dnsTypeCode,
  dnsTypeName,
  DNS_RECORD_TYPES,
  expandIpv6,
  external,
  formatMac,
  intToIpv4,
  ipv4ToInt,
  ipv6ReversePtr,
  ipv6Type,
  KNOWN_OUI,
  normalizeMac,
  parseDomain,
  parseUserAgent,
  resolveDoh,
  type DohAnswer,
} from './lib'

const CATEGORY = '/network'

const PROVIDER_OPTIONS = [
  { label: 'Google（dns.google）', value: 'google' },
  { label: 'Cloudflare（1.1.1.1）', value: 'cloudflare' },
  { label: '阿里 DNS（223.5.5.5）', value: 'aliyun' },
]

const MAC_STYLE_OPTIONS = [
  { label: '00:1B:63:84:45:E6', value: 'colon' },
  { label: '00-1B-63-84-45-E6', value: 'dash' },
  { label: '001B.6384.45E6', value: 'dot' },
  { label: '001B638445E6', value: 'plain' },
  { label: '小写冒号', value: 'lower' },
]

const MAC_STYLE_NAMES: Record<string, string> = {
  colon: '冒号分隔',
  dash: '连字符分隔',
  dot: '点分（Cisco）',
  plain: '无分隔',
  lower: '小写冒号',
}

function answerRows(answers: DohAnswer[] | undefined): Record<string, string>[] {
  return (answers ?? []).map((answer) => ({
    name: answer.name.replace(/\.$/, ''),
    type: dnsTypeName(answer.type),
    ttl: String(answer.TTL),
    data: answer.data,
  }))
}

/** 浏览器 no-cors 探测：只能得到"可达/耗时"，无法读取响应头，用于近似连通性测试 */
async function probe(url: string, timeoutMs: number): Promise<{ ok: boolean; ms: number; status: string }> {
  const started = performance.now()
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: controller.signal })
    return { ok: true, ms: performance.now() - started, status: '可达' }
  } catch (error) {
    const aborted = (error as Error).name === 'AbortError'
    return { ok: false, ms: performance.now() - started, status: aborted ? '超时' : '不可达' }
  } finally {
    window.clearTimeout(timer)
  }
}

export const networkTools: ToolDefinition[] = [
  {
    id: 'ip-lookup',
    name: 'IP 地址查询',
    category: 'network',
    description: 'IP 基础信息：类型、分类、进制表示，可选联网查询归属地',
    keywords: ['ip', 'ipv4', '查询', '归属地', '内网', '公网'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/ip-lookup`, note: '后端返回归属地、ASN 与运营商信息' },
    fields: [
      { key: 'ip', label: 'IP 地址', kind: 'text', default: '192.168.1.100', mono: true, required: true },
      { key: 'remote', label: '联网查询归属地', kind: 'switch', default: true, colSpan: 12 },
      { key: 'self', label: '填入本机公网 IP', kind: 'switch', default: false, colSpan: 12 },
    ],
    results: [
      { key: 'address', label: 'IP', kind: 'text' },
      { key: 'info', label: '本地分析', kind: 'kv' },
      { key: 'geo', label: '归属地信息', kind: 'kv' },
    ],
    docs: '本地模式完成分类/进制/作用域分析；归属地需要联网（ipwho.is）或后端接口。',
    samples: [
      { label: '内网地址', values: { ip: '192.168.1.100', remote: false } },
      { label: '公网地址', values: { ip: '8.8.8.8', remote: true } },
    ],
    async run(values) {
      const self = asBool(values['self'])
      let ip = self ? '' : requireString(values, 'ip', 'IP 地址').trim()

      if (self) {
        try {
          const response = await external.get<{ ip?: string }>('https://api.ipify.org?format=json')
          ip = response.data.ip ?? ''
        } catch {
          ip = ''
        }
        if (ip === '') throw new ToolError('获取本机公网 IP 失败，请检查网络或改用后端接口')
      }

      const info = analyzeIpv4(ip)
      const base: Record<string, string> = {
        地址: info.text,
        类别: info.className,
        作用域: info.scope,
        十进制整数: String(info.int),
        十六进制: info.hex,
        二进制: info.binary,
        八进制: info.octal,
        反向解析域名: `${[...info.parts].reverse().join('.')}.in-addr.arpa`,
        IPv6映射: `::ffff:${info.text}`,
      }

      const geo: Record<string, string> = {}
      if (asBool(values['remote'], true)) {
        try {
          const response = await external.get<Record<string, unknown>>(`https://ipwho.is/${encodeURIComponent(info.text)}`)
          const data = response.data
          if (data['success'] === false) {
            geo['提示'] = asString(data['message'], '归属地服务不可用，请切换到后端模式')
          } else {
            geo['国家/地区'] = `${asString(data['country'], '-')} ${asString(data['country_code'], '')}`
            geo['省份/城市'] = `${asString(data['region'], '-')} / ${asString(data['city'], '-')}`
            geo['经纬度'] = `${String(data['latitude'] ?? '-')}, ${String(data['longitude'] ?? '-')}`
            geo['时区'] = asString(data['timezone'] ? String((data['timezone'] as Record<string, unknown>)['id'] ?? '') : '-')
            geo['运营商'] = asString(data['connection'] ? String((data['connection'] as Record<string, unknown>)['isp'] ?? '') : '-')
            geo['ASN'] = asString(data['connection'] ? String((data['connection'] as Record<string, unknown>)['asn'] ?? '') : '-')
            geo['类型'] = asString(data['type'], '-')
          }
        } catch {
          geo['提示'] = '归属地查询失败（网络不可用或跨域被拦截），请开启后端模式由服务器查询'
        }
      } else {
        geo['提示'] = '未开启联网查询，开启后可获取国家、城市、运营商与 ASN'
      }

      return { address: info.text, info: base, geo }
    },
  },

  {
    id: 'ipv4-convert',
    name: 'IPv4 转换',
    category: 'network',
    description: 'IPv4 在点分十进制、整数、十六进制、二进制之间互转',
    keywords: ['ipv4', '转换', '整数', '十六进制', '二进制'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/ipv4-convert` },
    fields: [
      {
        key: 'mode',
        label: '输入形式',
        kind: 'radio',
        default: 'dotted',
        options: [
          { label: '点分十进制', value: 'dotted' },
          { label: '整数', value: 'int' },
          { label: '十六进制', value: 'hex' },
          { label: '二进制', value: 'binary' },
        ],
      },
      { key: 'input', label: '输入值', kind: 'text', default: '192.168.0.1', mono: true, required: true },
    ],
    results: [
      { key: 'result', label: '各种表示', kind: 'kv' },
      { key: 'info', label: '地址分析', kind: 'kv' },
    ],
    samples: [
      { label: '点分', values: { mode: 'dotted', input: '192.168.0.1' } },
      { label: '整数', values: { mode: 'int', input: '3232235521' } },
    ],
    run(values) {
      const input = requireString(values, 'input', '输入值').trim()
      const mode = asString(values['mode'], 'dotted')
      let int: number
      if (mode === 'dotted') {
        int = ipv4ToInt(analyzeIpv4(input).parts)
      } else if (mode === 'int') {
        int = Number(input)
        if (!Number.isInteger(int) || int < 0 || int > 0xffffffff) throw new ToolError('整数应在 0 ~ 4294967295 之间')
      } else if (mode === 'hex') {
        int = Number.parseInt(input.replace(/^0x/i, ''), 16)
        if (Number.isNaN(int) || int > 0xffffffff) throw new ToolError('十六进制值非法')
      } else {
        const clean = input.replace(/[.\s]/g, '')
        if (!/^[01]{1,32}$/.test(clean)) throw new ToolError('二进制应为 32 位 0/1')
        int = Number.parseInt(clean.padStart(32, '0'), 2)
      }
      const info = analyzeIpv4(intToIpv4(int))
      return {
        result: {
          点分十进制: info.text,
          整数: String(info.int),
          十六进制: info.hex,
          二进制: info.binary,
          八进制: info.octal,
          无点十六进制: info.text.split('.').map((part) => Number(part).toString(16).padStart(2, '0')).join(''),
        },
        info: { 类别: info.className, 作用域: info.scope, 反向域名: `${[...info.parts].reverse().join('.')}.in-addr.arpa`, IPv6映射: `::ffff:${info.text}` },
      }
    },
  },

  {
    id: 'ipv6-lookup',
    name: 'IPv6 查询',
    category: 'network',
    description: 'IPv6 地址展开、压缩、类型判断与反向解析域名',
    keywords: ['ipv6', '展开', '压缩', '解析', 'ip6.arpa'],
    kind: 'transform',
    api: { method: 'GET', path: `${CATEGORY}/ipv6-lookup`, note: '后端可补充 PTR 与归属地信息' },
    fields: [
      { key: 'input', label: 'IPv6 地址', kind: 'text', default: '2001:db8::1', mono: true, required: true },
      { key: 'prefix', label: '前缀长度（可选）', kind: 'int', default: 64, min: 0, max: 128, colSpan: 12 },
    ],
    results: [
      { key: 'result', label: '地址表示', kind: 'kv' },
      { key: 'groups', label: '分组明细', kind: 'table', copyable: false, columns: [
        { key: 'index', label: '#', width: 60 },
        { key: 'hex', label: '十六进制', width: 110, mono: true },
        { key: 'binary', label: '二进制', width: 200, mono: true },
        { key: 'decimal', label: '十进制', mono: true },
      ] },
      { key: 'info', label: '分析', kind: 'kv' },
    ],
    samples: [
      { label: '压缩写法', values: { input: '2001:db8::1' } },
      { label: '回环', values: { input: '::1' } },
      { label: 'IPv4 映射', values: { input: '::ffff:192.168.1.1' } },
    ],
    run(values) {
      const input = requireString(values, 'input', 'IPv6 地址')
      const full = expandIpv6(input)
      const compressed = compressIpv6(full)
      const groups = full.split(':')
      const prefix = clamp(asInt(values['prefix'], 64), 0, 128)
      const bits = groups.map((group) => Number.parseInt(group, 16).toString(2).padStart(16, '0')).join('')
      return {
        result: {
          完整形式: full,
          压缩形式: compressed,
          带前缀: `${compressed}/${prefix}`,
          反向解析: ipv6ReversePtr(full),
          大写形式: full.toUpperCase(),
        },
        groups: groups.map((group, index) => ({
          index: String(index + 1),
          hex: group,
          binary: Number.parseInt(group, 16).toString(2).padStart(16, '0'),
          decimal: String(Number.parseInt(group, 16)),
        })),
        info: {
          类型: ipv6Type(full),
          总位数: '128 bit',
          子网前缀: bits.slice(0, prefix),
          接口标识: bits.slice(prefix),
          子网ID: prefix === 64 ? `${compressed.split('::')[0]}::/${prefix}` : `按 /${prefix} 划分`,
          是否IPv4映射: full.startsWith('0000:0000:0000:0000:0000:ffff') ? '是' : '否',
        },
      }
    },
  },

  {
    id: 'dns-lookup',
    name: 'DNS 查询',
    category: 'network',
    description: '查询 A、AAAA、MX、TXT、NS、SOA 等记录（浏览器直连 DoH）',
    keywords: ['dns', 'A记录', 'MX', 'TXT', '解析', 'doh'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/dns-lookup`, note: '后端使用系统解析器，可查询内网域名' },
    fields: [
      { key: 'domain', label: '域名', kind: 'text', default: 'example.com', mono: true, required: true },
      { key: 'types', label: '记录类型', kind: 'multiselect', default: ['A', 'AAAA', 'MX', 'TXT', 'NS'], options: DNS_RECORD_TYPES.map((type) => ({ label: type, value: type })) },
      { key: 'provider', label: '解析服务', kind: 'radio', default: 'google', options: PROVIDER_OPTIONS },
    ],
    results: [
      { key: 'table', label: '解析结果', kind: 'table', copyable: false, columns: [
        { key: 'type', label: '类型', width: 80 },
        { key: 'name', label: '名称', width: 200, mono: true },
        { key: 'ttl', label: 'TTL', width: 80, mono: true },
        { key: 'data', label: '记录值', mono: true },
      ] },
      { key: 'status', label: '查询状态', kind: 'kv' },
    ],
    docs: '本地模式通过 DNS over HTTPS 直接查询公共解析器，无法解析内网域名；内网解析请使用后端模式。',
    samples: [
      { label: 'example.com', values: { domain: 'example.com' } },
      { label: 'MX 记录', values: { domain: 'google.com', types: ['MX', 'NS'] } },
    ],
    async run(values) {
      const domain = parseDomain(requireString(values, 'domain', '域名')).domain
      const types = asStringArray(values['types'])
      const provider = asString(values['provider'], 'google')
      const list = types.length > 0 ? types : ['A']

      const rows: Record<string, string>[] = []
      const status: Record<string, string> = {}
      for (const type of list) {
        const response = await resolveDoh(domain, type, provider)
        status[type] = dnsStatusName(response.Status)
        const answers = answerRows(response.Answer)
        rows.push(...(answers.length > 0 ? answers : [{ type, name: domain, ttl: '-', data: '（无记录）' }]))
      }
      status['域名'] = domain
      status['解析服务'] = provider
      status['记录数'] = String(rows.length)
      return { table: rows, status }
    },
  },

  {
    id: 'domain-resolve',
    name: '域名解析查询',
    category: 'network',
    description: '查询域名最终解析到的 IP 与 CNAME 链',
    keywords: ['域名', '解析', 'cname', 'ip', 'a记录'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/domain-resolve` },
    fields: [
      { key: 'domain', label: '域名', kind: 'text', default: 'www.wikipedia.org', mono: true, required: true },
      { key: 'provider', label: '解析服务', kind: 'radio', default: 'google', options: PROVIDER_OPTIONS },
      { key: 'ipv6', label: '同时查询 IPv6', kind: 'switch', default: true },
    ],
    results: [
      { key: 'ips', label: '解析到的 IP', kind: 'list' },
      { key: 'chain', label: 'CNAME 链', kind: 'list' },
      { key: 'detail', label: '详情', kind: 'kv' },
    ],
    samples: [{ label: 'www.wikipedia.org', values: {} }],
    async run(values) {
      const domain = parseDomain(requireString(values, 'domain', '域名')).domain
      const provider = asString(values['provider'], 'google')
      const a = await resolveDoh(domain, 'A', provider)
      const chain: string[] = []
      for (const answer of a.Answer ?? []) {
        if (answer.type === dnsTypeCode('CNAME')) chain.push(`${answer.name.replace(/\.$/, '')} → ${answer.data.replace(/\.$/, '')}`)
      }
      const ips = (a.Answer ?? []).filter((answer) => answer.type === 1).map((answer) => answer.data)
      const ipv6List: string[] = []
      if (asBool(values['ipv6'], true)) {
        const aaaa = await resolveDoh(domain, 'AAAA', provider)
        ipv6List.push(...(aaaa.Answer ?? []).filter((answer) => answer.type === 28).map((answer) => answer.data))
      }
      const detail: Record<string, string> = {
        域名: domain,
        查询状态: dnsStatusName(a.Status),
        IPv4数量: String(ips.length),
        IPv6数量: String(ipv6List.length),
        解析服务: provider,
      }
      if (ips.length > 0) {
        const first = analyzeIpv4(ips[0] ?? '')
        detail['首个IP作用域'] = first.scope
        detail['首个IP类别'] = first.className
      }
      const ttl = (a.Answer ?? []).find((answer) => answer.type === 1)?.TTL
      if (ttl !== undefined) detail['TTL'] = `${ttl} 秒`
      return { ips: [...ips, ...ipv6List], chain: chain.length > 0 ? chain : ['（无 CNAME，直接解析）'], detail }
    },
  },

  {
    id: 'whois-lookup',
    name: 'Whois 查询',
    category: 'network',
    description: '通过 RDAP 查询域名注册信息（注册商、时间、状态、NS）',
    keywords: ['whois', 'rdap', '域名', '注册', 'registrar'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/whois-lookup`, note: '后端使用 43 端口 Whois，可查询 RDAP 未覆盖的 TLD' },
    fields: [
      { key: 'domain', label: '域名', kind: 'text', default: 'example.com', mono: true, required: true },
      { key: 'raw', label: '返回原始 RDAP JSON', kind: 'switch', default: false },
    ],
    results: [
      { key: 'info', label: '注册信息', kind: 'kv' },
      { key: 'events', label: '时间线', kind: 'table', copyable: false, columns: [
        { key: 'action', label: '事件', width: 200 },
        { key: 'date', label: '时间', width: 220, mono: true },
      ] },
      { key: 'rawJson', label: '原始数据', kind: 'code' },
    ],
    docs: '本地模式使用 rdap.org 重定向到注册局 RDAP；若目标注册局未开放 CORS，请切换到后端模式由服务器执行 whois。',
    samples: [{ label: 'example.com', values: {} }],
    async run(values) {
      const domain = parseDomain(requireString(values, 'domain', '域名')).domain
      let data: Record<string, unknown>
      try {
        const response = await external.get<Record<string, unknown>>(`https://rdap.org/domain/${encodeURIComponent(domain)}`)
        data = response.data
      } catch (error) {
        throw new ToolError(
          `RDAP 查询失败：${(error as Error).message}。该注册局可能未开放跨域访问，请开启后端模式由服务器查询 whois。`,
        )
      }

      const entities = (data['entities'] as Record<string, unknown>[] | undefined) ?? []
      const registrar = entities.find((entity) => ((entity['roles'] as string[] | undefined) ?? []).includes('registrar'))
      const registrarName = registrar
        ? (((registrar['vcardArray'] as unknown[])?.[1] as Record<string, unknown>[] | undefined) ?? [])
            .find((item) => item?.[0] === 'fn')?.[3]
        : undefined

      const nameservers = ((data['nameservers'] as Record<string, unknown>[] | undefined) ?? [])
        .map((item) => String(item['ldhName'] ?? ''))
        .filter(Boolean)

      const events = ((data['events'] as Record<string, unknown>[] | undefined) ?? []).map((item) => ({
        action: String(item['eventAction'] ?? ''),
        date: String(item['eventDate'] ?? ''),
      }))

      const info: Record<string, string> = {
        域名: String(data['ldhName'] ?? domain),
        注册商: registrarName === undefined ? '（未提供）' : String(registrarName),
        状态: ((data['status'] as string[] | undefined) ?? []).join(', ') || '（未提供）',
        DNSSEC: String(data['secureDNS'] ? ((data['secureDNS'] as Record<string, unknown>)['delegationSigned'] ? '已签名' : '未签名') : '（未提供）'),
        名称服务器: nameservers.join(', ') || '（未提供）',
        数据来源: 'RDAP（rdap.org）',
      }

      return { info, events, rawJson: asBool(values['raw']) ? JSON.stringify(data, null, 2) : '' }
    },
  },

  {
    id: 'ping-test',
    name: 'Ping 测试',
    category: 'network',
    description: '通过 HTTP 探测目标可达性与往返延迟（浏览器无法发送 ICMP）',
    keywords: ['ping', '延迟', '连通性', '测速', 'latency'],
    kind: 'lookup',
    api: { method: 'POST', path: `${CATEGORY}/ping-test`, note: '后端使用真实 ICMP，返回 TTL 与丢包率' },
    fields: [
      { key: 'target', label: '目标域名或 URL', kind: 'text', default: 'https://www.baidu.com', mono: true, required: true },
      { key: 'count', label: '探测次数', kind: 'int', default: 5, min: 1, max: 20, colSpan: 8 },
      { key: 'interval', label: '间隔（毫秒）', kind: 'int', default: 500, min: 100, max: 5000, step: 100, colSpan: 8 },
      { key: 'timeout', label: '超时（毫秒）', kind: 'int', default: 3000, min: 500, max: 20000, step: 500, colSpan: 8 },
    ],
    results: [
      { key: 'summary', label: '统计', kind: 'kv' },
      { key: 'table', label: '探测明细', kind: 'table', copyable: false, columns: [
        { key: 'seq', label: '#', width: 60 },
        { key: 'status', label: '状态', width: 100 },
        { key: 'ms', label: '耗时', width: 120, mono: true },
        { key: 'time', label: '时刻', mono: true },
      ] },
      { key: 'note', label: '说明', kind: 'textarea' },
    ],
    docs: '浏览器只能发起 HTTP(S) 请求，无法发送 ICMP，因此结果为"应用层往返耗时"，通常略大于真实 ping 值；需要 ICMP/TTL 请使用后端模式。',
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const raw = requireString(values, 'target', '目标').trim()
      const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
      const parsed = new URL(url)
      const target = `${parsed.origin}/favicon.ico`
      const count = clamp(asInt(values['count'], 5), 1, 20)
      const interval = clamp(asInt(values['interval'], 500), 100, 5000)
      const timeout = clamp(asInt(values['timeout'], 3000), 500, 20000)

      const rows: Record<string, string>[] = []
      const times: number[] = []
      for (let i = 0; i < count; i++) {
        const result = await probe(`${target}?_=${Date.now()}-${i}`, timeout)
        if (result.ok) times.push(result.ms)
        rows.push({
          seq: String(i + 1),
          status: result.status,
          ms: result.ok ? `${round(result.ms, 1)} ms` : '-',
          time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
        })
        if (i < count - 1) await new Promise((resolve) => window.setTimeout(resolve, interval))
      }

      const loss = count === 0 ? 0 : round(((count - times.length) / count) * 100, 1)
      const avg = times.length === 0 ? 0 : round(times.reduce((sum, value) => sum + value, 0) / times.length, 1)
      const jitter = times.length < 2 ? 0 : round(Math.max(...times) - Math.min(...times), 1)

      return {
        summary: {
          目标: `${parsed.host}${parsed.pathname}`,
          探测地址: target,
          发送次数: String(count),
          成功次数: String(times.length),
          丢包率: `${loss}%`,
          最小延迟: times.length === 0 ? '-' : `${round(Math.min(...times), 1)} ms`,
          平均延迟: times.length === 0 ? '-' : `${avg} ms`,
          最大延迟: times.length === 0 ? '-' : `${round(Math.max(...times), 1)} ms`,
          抖动: times.length === 0 ? '-' : `${jitter} ms`,
        },
        table: rows,
        note: times.length === 0
          ? '全部探测失败：目标可能不可达、拒绝跨域请求，或当前页面为 HTTPS 而目标为 HTTP（混合内容被浏览器拦截）。可切换后端模式使用真实 ICMP。'
          : '数值为浏览器发起 HTTPS 请求的往返耗时，包含 TLS/DNS 复用情况的影响，不等于 ICMP 延迟。后端模式可返回真实 TTL 与丢包率。',
      }
    },
  },

  {
    id: 'http-header-lookup',
    name: 'HTTP Header 查询',
    category: 'network',
    description: '发起真实请求查看可读取的响应头、状态码与耗时',
    keywords: ['http', 'header', '响应头', 'cors', '状态码'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/http-header-lookup`, note: '后端代理请求，返回完整响应头与重定向链' },
    fields: [
      { key: 'url', label: '目标 URL', kind: 'text', default: 'https://httpbin.org/get', mono: true, required: true },
      {
        key: 'method',
        label: '请求方法',
        kind: 'radio',
        default: 'GET',
        options: [
          { label: 'GET', value: 'GET' },
          { label: 'HEAD', value: 'HEAD' },
        ],
      },
      { key: 'headers', label: '自定义请求头（每行一个 Key: Value）', kind: 'textarea', rows: 3, default: 'Accept: application/json' },
    ],
    results: [
      { key: 'summary', label: '响应概要', kind: 'kv' },
      { key: 'table', label: '可读响应头', kind: 'table', copyable: false, columns: [
        { key: 'name', label: 'Header', width: 260, mono: true },
        { key: 'value', label: '值', mono: true },
      ] },
      { key: 'note', label: '说明', kind: 'textarea' },
    ],
    docs: '浏览器受 CORS 限制，只能读取对方通过 Access-Control-Expose-Headers 暴露的响应头；完整响应头需由后端代理请求。',
    samples: [{ label: 'httpbin', values: { url: 'https://httpbin.org/get' } }],
    async run(values) {
      const url = requireString(values, 'url', '目标 URL').trim()
      const method = asString(values['method'], 'GET') as 'GET' | 'HEAD'
      const customHeaders: Record<string, string> = {}
      for (const line of asString(values['headers']).split('\n')) {
        const index = line.indexOf(':')
        if (index > 0) customHeaders[line.slice(0, index).trim()] = line.slice(index + 1).trim()
      }

      const started = performance.now()
      try {
        const response = await external.request({ url, method, headers: customHeaders, validateStatus: () => true, maxRedirects: 5 })
        const cost = round(performance.now() - started, 1)
        const headers = response.headers as Record<string, unknown>
        const rows = Object.entries(headers)
          .filter(([, value]) => value !== undefined && value !== null)
          .map(([name, value]) => ({ name, value: typeof value === 'string' ? value : JSON.stringify(value) }))
        return {
          summary: {
            请求方法: method,
            请求地址: url,
            状态码: String(response.status),
            状态文本: String(response.statusText ?? ''),
            耗时: `${cost} ms`,
            可读响应头数: String(rows.length),
          },
          table: rows,
          note: rows.length === 0
            ? '未能读取任何响应头：目标未开放跨域访问（无 Access-Control-Allow-Origin）。开启后端模式可由服务器代理请求并返回完整响应头。'
            : '以上为浏览器可读取的响应头。Server、Set-Cookie 等字段常被 CORS 策略隐藏，完整列表请使用后端模式。',
        }
      } catch (error) {
        const cost = round(performance.now() - started, 1)
        return {
          summary: { 请求方法: method, 请求地址: url, 状态码: '请求失败', 耗时: `${cost} ms`, 错误: (error as Error).message },
          table: [],
          note: '浏览器直接请求失败（跨域被拦截、DNS 失败、混合内容或超时）。开启后端模式由服务器代理请求即可获得完整响应头。',
        }
      }
    },
  },

  {
    id: 'user-agent-parse',
    name: 'User-Agent 解析',
    category: 'network',
    description: '解析 UA 字符串，识别浏览器、内核、操作系统与设备类型',
    keywords: ['user-agent', 'ua', '浏览器', '解析', '设备'],
    kind: 'lookup',
    api: { method: 'POST', path: `${CATEGORY}/user-agent-parse` },
    fields: [
      { key: 'ua', label: 'User-Agent', kind: 'textarea', rows: 4, default: '', placeholder: '留空则解析当前浏览器', required: true },
      { key: 'useCurrent', label: '使用当前浏览器 UA', kind: 'switch', default: true },
    ],
    results: [
      { key: 'summary', label: '识别结果', kind: 'kv' },
      { key: 'raw', label: '原始 UA', kind: 'code' },
    ],
    samples: [
      { label: 'Chrome Windows', values: { useCurrent: false, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' } },
      { label: 'iPhone Safari', values: { useCurrent: false, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' } },
    ],
    run(values) {
      const useCurrent = asBool(values['useCurrent'], true)
      const ua = useCurrent || asString(values['ua']).trim() === '' ? navigator.userAgent : asString(values['ua']).trim()
      const info = parseUserAgent(ua)
      return {
        summary: {
          浏览器: info.version === '' ? info.browser : `${info.browser} ${info.version}`,
          渲染内核: info.engine,
          操作系统: info.os,
          设备类型: info.device,
          是否爬虫: info.isBot ? '是' : '否',
          主版本号: info.version.split('.')[0] ?? '-',
          移动端: /Mobile|Android|iPhone|iPad/.test(ua) ? '是' : '否',
          WebKit版本: /AppleWebKit\/([\d.]+)/.exec(ua)?.[1] ?? '-',
          UA长度: String(ua.length),
        },
        raw: ua,
      }
    },
  },

  {
    id: 'mac-address-lookup',
    name: 'MAC 地址查询',
    category: 'network',
    description: 'MAC 地址格式校验与转换，识别厂商前缀与地址属性',
    keywords: ['mac', '物理地址', 'oui', '厂商', '网卡'],
    kind: 'transform',
    api: { method: 'GET', path: `${CATEGORY}/mac-address-lookup`, note: '后端持有完整 IEEE OUI 库，可返回准确厂商' },
    fields: [
      {
        key: 'mode',
        label: '操作',
        kind: 'radio',
        default: 'lookup',
        colSpan: 12,
        options: [
          { label: '查询/转换', value: 'lookup' },
          { label: '随机生成', value: 'generate' },
        ],
      },
      { key: 'style', label: '输出格式', kind: 'select', default: 'colon', options: MAC_STYLE_OPTIONS, colSpan: 12 },
      { key: 'input', label: 'MAC 地址', kind: 'text', default: '00:0C:29:1A:2B:3C', mono: true, showWhen: (values) => asString(values['mode']) === 'lookup' },
      { key: 'locallyAdministered', label: '本地管理位（第 2 位为 2/6/A/E）', kind: 'switch', default: false, showWhen: (values) => asString(values['mode']) === 'generate' },
      { key: 'multicast', label: '组播地址', kind: 'switch', default: false, showWhen: (values) => asString(values['mode']) === 'generate' },
      { key: 'count', label: '生成数量', kind: 'int', default: 5, min: 1, max: 50, showWhen: (values) => asString(values['mode']) === 'generate' },
    ],
    results: [
      { key: 'list', label: 'MAC 地址', kind: 'list' },
      { key: 'info', label: '地址信息', kind: 'kv' },
    ],
    docs: '内置的厂商前缀仅覆盖常见虚拟化与开发板；完整 IEEE OUI 数据库由后端接口提供。',
    samples: [
      { label: 'VMware', values: { mode: 'lookup', input: '00:0C:29:1A:2B:3C' } },
      { label: '树莓派', values: { mode: 'lookup', input: 'B8:27:EB:12:34:56' } },
    ],
    run(values) {
      const style = asString(values['style'], 'colon')
      if (asString(values['mode']) === 'generate') {
        const count = clamp(asInt(values['count'], 5), 1, 50)
        const local = asBool(values['locallyAdministered'])
        const multicast = asBool(values['multicast'])
        const list: string[] = []
        for (let i = 0; i < count; i++) {
          const bytes = crypto.getRandomValues(new Uint8Array(6))
          let first = bytes[0] ?? 0
          first = multicast ? first | 0x01 : first & 0xfe
          first = local ? first | 0x02 : first & 0xfd
          bytes[0] = first
          const clean = [...bytes].map((byte) => byte.toString(16).padStart(2, '0').toUpperCase()).join('')
          list.push(formatMac(clean, style))
        }
        return { list, info: { 数量: String(count), 本地管理位: local ? '已置位' : '未置位', 组播位: multicast ? '已置位' : '未置位' } }
      }

      const input = requireString(values, 'input', 'MAC 地址')
      const clean = normalizeMac(input)
      const oui = clean.slice(0, 6)
      const firstByte = Number.parseInt(clean.slice(0, 2), 16)
      const bytes = Array.from({ length: 6 }, (_, index) => Number.parseInt(clean.slice(index * 2, index * 2 + 2), 16))
      // EUI-64：翻转首字节的 U/L 位，中间插入 ff:fe
      const eui64 = ((bytes[0] ?? 0) ^ 0x02).toString(16).padStart(2, '0') + clean.slice(2, 6) + 'fffe' + clean.slice(6)
      const eui64Groups = eui64.match(/.{4}/g) ?? []
      return {
        list: MAC_STYLE_OPTIONS.map((option) => `${MAC_STYLE_NAMES[option.value] ?? option.value}：${formatMac(clean, option.value)}`),
        info: {
          标准格式: formatMac(clean, 'colon'),
          OUI前缀: `${oui.slice(0, 2)}:${oui.slice(2, 4)}:${oui.slice(4, 6)}`,
          厂商: KNOWN_OUI[oui] ?? '未收录（需后端查询完整 IEEE OUI 库）',
          NIC部分: clean.slice(6),
          '单播/组播': (firstByte & 0x01) === 0 ? '单播地址' : '组播地址',
          '全局/本地': (firstByte & 0x02) === 0 ? '全球唯一（OUI 分配）' : '本地管理地址',
          广播地址: clean === 'FFFFFFFFFFFF' ? '是' : '否',
          十进制: String(bytes.reduce((acc, byte) => acc * 256 + byte, 0)),
          EUI64格式: eui64Groups.join(':'),
          IPv6链路本地: `fe80::${eui64Groups.slice(4).join(':')}`,
        },
      }
    },
  },

  {
    id: 'subnet-calculator',
    name: '子网掩码计算',
    category: 'network',
    description: 'CIDR 子网计算：网络地址、广播地址、可用主机与子网划分',
    keywords: ['子网', 'cidr', '掩码', 'subnet', 'vlan', '网段'],
    kind: 'transform',
    api: { method: 'POST', path: `${CATEGORY}/subnet-calculator` },
    fields: [
      { key: 'cidr', label: 'CIDR（IP/前缀）', kind: 'text', default: '192.168.1.0/24', mono: true, required: true },
      { key: 'split', label: '划分为多少个子网', kind: 'int', default: 0, min: 0, max: 256, colSpan: 12, tip: '0 表示不划分' },
      { key: 'hosts', label: '或按主机数反推前缀', kind: 'int', default: 0, min: 0, max: 16777214, colSpan: 12 },
    ],
    results: [
      { key: 'info', label: '子网信息', kind: 'kv' },
      { key: 'table', label: '子网划分', kind: 'table', copyable: false, columns: [
        { key: 'index', label: '#', width: 60 },
        { key: 'cidr', label: 'CIDR', width: 200, mono: true },
        { key: 'range', label: '可用主机范围', mono: true },
        { key: 'hosts', label: '主机数', width: 100 },
      ] },
    ],
    samples: [
      { label: '/24', values: { cidr: '192.168.1.0/24' } },
      { label: '划分 4 段', values: { cidr: '10.0.0.0/24', split: 4 } },
      { label: '按主机数', values: { cidr: '172.16.0.0/16', hosts: 50 } },
    ],
    run(values) {
      const input = requireString(values, 'cidr', 'CIDR')
      const hostsNeeded = asInt(values['hosts'], 0)
      let cidrText = input
      if (hostsNeeded > 0) {
        let prefix = 32
        while (prefix > 0 && 2 ** (32 - prefix) - 2 < hostsNeeded) prefix--
        const base = input.split('/')[0] ?? ''
        cidrText = `${base}/${prefix}`
      }
      const info = analyzeSubnet(cidrText)

      const split = clamp(asInt(values['split'], 0), 0, 256)
      const table: Record<string, string>[] = []
      if (split > 1) {
        const extraBits = Math.ceil(Math.log2(split))
        const newPrefix = info.prefix + extraBits
        if (newPrefix > 32) throw new ToolError(`前缀 /${info.prefix} 无法划分为 ${split} 个子网`)
        const blockSize = 2 ** (32 - newPrefix)
        const networkInt = ipv4ToInt(analyzeIpv4(info.network).parts)
        const actualCount = 2 ** extraBits
        for (let i = 0; i < actualCount; i++) {
          const start = networkInt + i * blockSize
          const sub = analyzeSubnet(`${intToIpv4(start)}/${newPrefix}`)
          table.push({
            index: String(i + 1),
            cidr: sub.cidr,
            range: `${sub.firstHost} ~ ${sub.lastHost}`,
            hosts: String(sub.usableHosts),
          })
        }
      }

      return {
        info: {
          CIDR: info.cidr,
          网络地址: info.network,
          广播地址: info.broadcast,
          子网掩码: info.mask,
          掩码二进制: info.maskBinary,
          通配符掩码: info.wildcard,
          前缀长度: `/${info.prefix}`,
          首个可用主机: info.firstHost,
          最后可用主机: info.lastHost,
          地址总数: String(info.totalAddresses),
          可用主机数: String(info.usableHosts),
          地址类别: info.className,
          作用域: info.scope,
          划分说明: split > 1 ? `划分为 ${table.length} 个 /${info.prefix + Math.ceil(Math.log2(split))} 子网` : '未划分子网',
        },
        table,
      }
    },
  },

  {
    id: 'port-lookup',
    name: '端口查询',
    category: 'network',
    description: '常见端口用途查询，支持按端口号、服务名或关键词搜索',
    keywords: ['端口', 'port', '服务', '443', '3306', '查询'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/port-lookup`, note: '后端持有完整 IANA 端口注册表' },
    fields: [
      { key: 'keyword', label: '端口号或关键词', kind: 'text', default: '', placeholder: '例如 443、mysql、redis', colSpan: 16 },
      {
        key: 'range',
        label: '范围',
        kind: 'radio',
        default: 'all',
        colSpan: 8,
        options: [
          { label: '全部', value: 'all' },
          { label: '知名端口（0-1023）', value: 'well' },
          { label: '注册端口（1024-49151）', value: 'registered' },
          { label: '动态端口（49152+）', value: 'dynamic' },
        ],
      },
    ],
    results: [
      { key: 'table', label: '端口列表', kind: 'table', copyable: false, columns: [
        { key: 'port', label: '端口', width: 90, mono: true },
        { key: 'protocol', label: '协议', width: 100 },
        { key: 'service', label: '服务', width: 180, mono: true },
        { key: 'category', label: '范围', width: 130 },
        { key: 'description', label: '用途' },
      ] },
      { key: 'stats', label: '统计', kind: 'text' },
    ],
    samples: [
      { label: '443', values: { keyword: '443' } },
      { label: '数据库', values: { keyword: 'mysql' } },
    ],
    run(values) {
      const keyword = asString(values['keyword']).trim().toLowerCase()
      const range = asString(values['range'], 'all')
      const inRange = (port: number): boolean =>
        range === 'well' ? port <= 1023 : range === 'registered' ? port > 1023 && port <= 49151 : range === 'dynamic' ? port > 49151 : true
      const category = (port: number): string => (port <= 1023 ? '知名端口' : port <= 49151 ? '注册端口' : '动态端口')

      const rows = COMMON_PORTS.filter((item) => inRange(item.port))
        .filter((item) =>
          keyword === ''
            ? true
            : String(item.port).includes(keyword) ||
              item.service.toLowerCase().includes(keyword) ||
              item.description.includes(keyword),
        )
        .map((item) => ({
          port: String(item.port),
          protocol: item.protocol,
          service: item.service,
          category: category(item.port),
          description: item.description,
        }))

      return { table: rows, stats: `内置 ${COMMON_PORTS.length} 个常用端口，本次匹配 ${rows.length} 条` }
    },
  },

  {
    id: 'ssl-cert-check',
    name: 'SSL 证书检查',
    category: 'network',
    description: '检查站点 HTTPS 可达性；证书颁发者、有效期等明细由后端读取',
    keywords: ['ssl', 'tls', '证书', 'https', '有效期', 'cert'],
    kind: 'lookup',
    api: { method: 'GET', path: `${CATEGORY}/ssl-cert-check`, note: '后端使用 OpenSSL 读取证书链、SAN、有效期与协议版本' },
    fields: [
      { key: 'url', label: '站点地址', kind: 'text', default: 'https://www.mozilla.org', mono: true, required: true },
      { key: 'timeout', label: '超时（毫秒）', kind: 'int', default: 5000, min: 1000, max: 20000, step: 500, colSpan: 12 },
      { key: 'probe', label: '浏览器侧连通性探测', kind: 'switch', default: true, colSpan: 12 },
    ],
    results: [
      { key: 'summary', label: '检查概要', kind: 'kv' },
      { key: 'checklist', label: '检查项', kind: 'table', copyable: false, columns: [
        { key: 'item', label: '检查项', width: 200 },
        { key: 'result', label: '本地结果', width: 180 },
        { key: 'note', label: '说明' },
      ] },
      { key: 'note', label: '说明', kind: 'textarea' },
    ],
    docs: '浏览器出于安全设计无法读取 TLS 证书内容；本地模式仅能判断协议与可达性，证书颁发者/有效期/SAN/OCSP 需后端使用 OpenSSL 获取。',
    samples: [{ label: '示例', values: {} }],
    async run(values) {
      const raw = requireString(values, 'url', '站点地址').trim()
      const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
      const parsed = new URL(url)
      const isHttps = parsed.protocol === 'https:'
      const timeout = clamp(asInt(values['timeout'], 5000), 1000, 20000)

      let reachable = '未探测'
      let cost = '-'
      if (asBool(values['probe'], true)) {
        const result = await probe(`${parsed.origin}/favicon.ico?_=${Date.now()}`, timeout)
        reachable = result.ok ? '可达' : result.status
        cost = `${round(result.ms, 1)} ms`
      }

      return {
        summary: {
          站点: parsed.host,
          协议: isHttps ? 'HTTPS' : 'HTTP（不安全）',
          端口: parsed.port === '' ? (isHttps ? '443' : '80') : parsed.port,
          可达性: reachable,
          握手耗时: cost,
          证书数据: '需后端接口返回',
        },
        checklist: [
          { item: '是否使用 HTTPS', result: isHttps ? '是' : '否', note: isHttps ? '连接已加密' : '明文传输，建议强制跳转 HTTPS' },
          { item: '端口是否为默认', result: parsed.port === '' ? '是' : '否', note: '非默认端口需确认防火墙与证书 SAN' },
          { item: '站点可达性', result: reachable, note: '浏览器 no-cors 探测，无法读取响应内容' },
          { item: '证书颁发者', result: '需后端', note: '后端执行 openssl s_client -connect host:443 获取 issuer' },
          { item: '有效期起止', result: '需后端', note: '后端返回 notBefore / notAfter 与剩余天数' },
          { item: 'SAN 域名列表', result: '需后端', note: 'subjectAltName 决定证书可用于哪些域名' },
          { item: 'TLS 版本与加密套件', result: '需后端', note: '建议后端探测 TLS1.2 / TLS1.3 支持情况' },
          { item: '证书链完整性', result: '需后端', note: '后端可校验中间证书与根证书' },
        ],
        note: isHttps
          ? '本地模式已确认站点使用 HTTPS 并给出可达性；证书明细（颁发者、有效期、SAN、TLS 版本）请在后端模式下调用 GET /api/v1/network/ssl-cert-check?host=<域名> 获取。'
          : '目标不是 HTTPS 地址，浏览器无法建立 TLS 连接。请填写 https:// 开头的地址，或调用后端接口检查该域名是否已签发证书。',
      }
    },
  },
]
