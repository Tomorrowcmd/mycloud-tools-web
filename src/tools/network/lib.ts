import axios from 'axios'
import { ToolError } from '@/lib/common'

/** 第三方公共服务（DoH、RDAP、IP 归属地）使用独立实例，不复用后端 /api 实例 */
export const external = axios.create({ timeout: 8000 })

export interface Ipv4Info {
  parts: number[]
  text: string
  int: number
  hex: string
  binary: string
  octal: string
  className: string
  isPrivate: boolean
  isLoopback: boolean
  isMulticast: boolean
  isLinkLocal: boolean
  isReserved: boolean
  isBroadcast: boolean
  scope: string
}

export function parseIpv4(input: string): number[] {
  const text = input.trim()
  const parts = text.split('.')
  if (parts.length !== 4) throw new ToolError(`IPv4 应为 4 段，当前 ${parts.length} 段`)
  const numbers = parts.map((part) => {
    if (!/^\d{1,3}$/.test(part)) throw new ToolError(`非法的 IPv4 段：${part}`)
    const value = Number(part)
    if (value > 255) throw new ToolError(`IPv4 段超出 0-255：${part}`)
    return value
  })
  return numbers
}

export function ipv4ToInt(parts: number[]): number {
  return parts.reduce((acc, part) => acc * 256 + part, 0)
}

export function intToIpv4(value: number): string {
  const parts = [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff]
  return parts.join('.')
}

export function analyzeIpv4(input: string): Ipv4Info {
  const parts = parseIpv4(input)
  const int = ipv4ToInt(parts)
  const first = parts[0] ?? 0
  const className =
    first < 128 ? 'A 类' : first < 192 ? 'B 类' : first < 224 ? 'C 类' : first < 240 ? 'D 类（组播）' : 'E 类（保留）'
  const isPrivate =
    first === 10 ||
    (first === 172 && (parts[1] ?? 0) >= 16 && (parts[1] ?? 0) <= 31) ||
    (first === 192 && (parts[1] ?? 0) === 168)
  const isLoopback = first === 127
  const isMulticast = first >= 224 && first < 240
  const isLinkLocal = first === 169 && (parts[1] ?? 0) === 254
  const isReserved = first >= 240 || int === 0
  const isBroadcast = int === 0xffffffff
  const scope = isBroadcast
    ? '受限广播地址'
    : isLoopback
      ? '本机回环'
      : isMulticast
        ? '组播地址'
        : isLinkLocal
          ? '链路本地（DHCP 失败自动分配）'
          : isReserved
            ? '保留地址'
            : isPrivate
              ? '私有地址（内网）'
              : '公网地址'
  return {
    parts,
    text: parts.join('.'),
    int,
    hex: `0x${int.toString(16).toUpperCase().padStart(8, '0')}`,
    binary: parts.map((part) => part.toString(2).padStart(8, '0')).join('.'),
    octal: parts.map((part) => part.toString(8).padStart(3, '0')).join('.'),
    className,
    isPrivate,
    isLoopback,
    isMulticast,
    isLinkLocal,
    isReserved,
    isBroadcast,
    scope,
  }
}

export interface SubnetInfo {
  cidr: string
  network: string
  broadcast: string
  mask: string
  maskBinary: string
  wildcard: string
  firstHost: string
  lastHost: string
  totalAddresses: number
  usableHosts: number
  prefix: number
  className: string
  scope: string
}

export function analyzeSubnet(input: string): SubnetInfo {
  const [ipPart, prefixPart] = input.trim().split('/')
  const info = analyzeIpv4(ipPart ?? '')
  const prefix = prefixPart === undefined ? 24 : Number(prefixPart)
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new ToolError('CIDR 前缀应在 0-32 之间')

  const maskInt = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0
  const networkInt = (info.int & maskInt) >>> 0
  const broadcastInt = (networkInt | (~maskInt >>> 0)) >>> 0
  const total = 2 ** (32 - prefix)
  const usable = prefix >= 31 ? total : total - 2

  return {
    cidr: `${intToIpv4(networkInt)}/${prefix}`,
    network: intToIpv4(networkInt),
    broadcast: intToIpv4(broadcastInt),
    mask: intToIpv4(maskInt),
    maskBinary: maskInt.toString(2).padStart(32, '0').replace(/(.{8})/g, '$1.').replace(/\.$/, ''),
    wildcard: intToIpv4(~maskInt >>> 0),
    firstHost: prefix >= 31 ? intToIpv4(networkInt) : intToIpv4(networkInt + 1),
    lastHost: prefix >= 31 ? intToIpv4(broadcastInt) : intToIpv4(broadcastInt - 1),
    totalAddresses: total,
    usableHosts: usable,
    prefix,
    className: info.className,
    scope: analyzeIpv4(intToIpv4(networkInt)).scope,
  }
}

export function expandIpv6(input: string): string {
  let text = input.trim()
  if (text.startsWith('[') && text.endsWith(']')) text = text.slice(1, -1)
  const zoneIndex = text.indexOf('%')
  if (zoneIndex >= 0) text = text.slice(0, zoneIndex)

  // IPv4 兼容写法（::ffff:1.2.3.4）先转换为两个十六进制分组
  const v4Match = /:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/.exec(text)
  if (v4Match) {
    const v4 = analyzeIpv4(v4Match[1] ?? '')
    const hi = ((v4.parts[0] ?? 0) << 8) | (v4.parts[1] ?? 0)
    const lo = ((v4.parts[2] ?? 0) << 8) | (v4.parts[3] ?? 0)
    text = text.slice(0, text.length - (v4Match[1]?.length ?? 0)) + `${hi.toString(16)}:${lo.toString(16)}`
  }

  if (!/^[0-9a-fA-F:]+$/.test(text)) throw new ToolError(`非法的 IPv6 地址：${input}`)
  const doubleColonCount = (text.match(/::/g) ?? []).length
  if (doubleColonCount > 1) throw new ToolError('IPv6 中 :: 只能出现一次')

  let groups: string[]
  if (doubleColonCount === 1) {
    const [leftRaw, rightRaw] = text.split('::')
    const left = leftRaw === '' ? [] : (leftRaw ?? '').split(':')
    const right = rightRaw === '' || rightRaw === undefined ? [] : rightRaw.split(':')
    const missing = 8 - left.length - right.length
    if (missing < 0) throw new ToolError('IPv6 组数超过 8 组')
    groups = [...left, ...Array<string>(missing).fill('0'), ...right]
  } else {
    groups = text.split(':')
    if (groups.length !== 8) throw new ToolError(`IPv6 应为 8 组，当前 ${groups.length} 组`)
  }

  const normalized = groups.map((group) => {
    if (!/^[0-9a-fA-F]{1,4}$/.test(group)) throw new ToolError(`非法的 IPv6 分组：${group}`)
    return group.toLowerCase().padStart(4, '0')
  })
  return normalized.join(':')
}

export function compressIpv6(full: string): string {
  const groups = full.split(':')
  let bestStart = -1
  let bestLength = 0
  let currentStart = -1
  let currentLength = 0
  groups.forEach((group, index) => {
    if (group === '0000') {
      if (currentStart === -1) currentStart = index
      currentLength++
      if (currentLength > bestLength) {
        bestStart = currentStart
        bestLength = currentLength
      }
    } else {
      currentStart = -1
      currentLength = 0
    }
  })
  const trimmed = groups.map((group) => group.replace(/^0+(?=.)/, ''))
  if (bestLength < 2) return trimmed.join(':')
  const left = trimmed.slice(0, bestStart)
  const right = trimmed.slice(bestStart + bestLength)
  return `${left.join(':')}::${right.join(':')}`.replace(/^:::/, '::').replace(/:::$/, '::')
}

export function ipv6Type(full: string): string {
  if (full === '0000:0000:0000:0000:0000:0000:0000:0000') return '未指定地址（::）'
  if (full === '0000:0000:0000:0000:0000:0000:0000:0001') return '回环地址（::1）'
  if (full.startsWith('fe80')) return '链路本地地址（fe80::/10）'
  if (full.startsWith('fc') || full.startsWith('fd')) return '唯一本地地址（fc00::/7）'
  if (full.startsWith('ff')) return '组播地址（ff00::/8）'
  if (full.startsWith('0000:0000:0000:0000:0000:ffff')) return 'IPv4 映射地址（::ffff:0:0/96）'
  if (full.startsWith('2001:0db8')) return '文档示例地址（2001:db8::/32）'
  if (full.startsWith('2')) return '全球单播地址（2000::/3）'
  return '其他 / 保留地址'
}

export function ipv6ReversePtr(full: string): string {
  return [...full.replace(/:/g, '')].reverse().join('.') + '.ip6.arpa'
}

export interface UaInfo {
  browser: string
  version: string
  engine: string
  os: string
  device: string
  isBot: boolean
}

const BOT_PATTERN = /(bot|crawler|spider|crawling|slurp|curl|wget|python-requests|headless|lighthouse|monitor)/i

export function parseUserAgent(ua: string): UaInfo {
  let browser = '未知浏览器'
  let version = ''
  if (/Edg(?:e|A|iOS)?\/([\d.]+)/.test(ua)) {
    browser = 'Microsoft Edge'
    version = /Edg(?:e|A|iOS)?\/([\d.]+)/.exec(ua)?.[1] ?? ''
  } else if (/OPR\/([\d.]+)/.test(ua)) {
    browser = 'Opera'
    version = /OPR\/([\d.]+)/.exec(ua)?.[1] ?? ''
  } else if (/Firefox\/([\d.]+)/.test(ua)) {
    browser = 'Firefox'
    version = /Firefox\/([\d.]+)/.exec(ua)?.[1] ?? ''
  } else if (/Chrome\/([\d.]+)/.test(ua)) {
    browser = 'Chrome'
    version = /Chrome\/([\d.]+)/.exec(ua)?.[1] ?? ''
  } else if (/Version\/([\d.]+).*Safari/.test(ua)) {
    browser = 'Safari'
    version = /Version\/([\d.]+)/.exec(ua)?.[1] ?? ''
  } else if (/Safari\/([\d.]+)/.test(ua)) {
    browser = 'Safari'
    version = /Safari\/([\d.]+)/.exec(ua)?.[1] ?? ''
  } else if (/Trident\/.*rv:([\d.]+)/.test(ua)) {
    browser = 'Internet Explorer'
    version = /rv:([\d.]+)/.exec(ua)?.[1] ?? ''
  }

  const engine = /AppleWebKit/.test(ua)
    ? /Chrome|Edg|OPR/.test(ua)
      ? 'Blink'
      : 'WebKit'
    : /Gecko\//.test(ua)
      ? 'Gecko'
      : /Trident/.test(ua)
        ? 'Trident'
        : '未知内核'

  let os = '未知系统'
  if (/Windows NT 10\.0/.test(ua)) os = 'Windows 10 / 11'
  else if (/Windows NT 6\.3/.test(ua)) os = 'Windows 8.1'
  else if (/Windows NT 6\.1/.test(ua)) os = 'Windows 7'
  else if (/Windows/.test(ua)) os = 'Windows'
  else if (/iPhone|iPad|iPod/.test(ua)) os = /CPU (?:iPhone )?OS ([\d_]+)/.exec(ua) ? `iOS ${(/CPU (?:iPhone )?OS ([\d_]+)/.exec(ua)?.[1] ?? '').replace(/_/g, '.')}` : 'iOS'
  else if (/Mac OS X ([\d_.]+)/.test(ua)) os = `macOS ${(/Mac OS X ([\d_.]+)/.exec(ua)?.[1] ?? '').replace(/_/g, '.')}`
  else if (/Android ([\d.]+)/.test(ua)) os = `Android ${/Android ([\d.]+)/.exec(ua)?.[1] ?? ''}`
  else if (/CrOS/.test(ua)) os = 'Chrome OS'
  else if (/Linux/.test(ua)) os = 'Linux'

  const device = BOT_PATTERN.test(ua)
    ? '爬虫 / 机器人'
    : /iPad|Tablet/.test(ua)
      ? '平板'
      : /iPhone|Android.*Mobile|Mobile/.test(ua)
        ? '手机'
        : '桌面设备'

  return { browser, version, engine, os, device, isBot: BOT_PATTERN.test(ua) }
}

export interface PortEntry {
  port: number
  protocol: string
  service: string
  description: string
}

export const COMMON_PORTS: PortEntry[] = [
  { port: 20, protocol: 'TCP', service: 'FTP-DATA', description: 'FTP 数据传输' },
  { port: 21, protocol: 'TCP', service: 'FTP', description: 'FTP 控制连接' },
  { port: 22, protocol: 'TCP', service: 'SSH / SFTP', description: '安全远程登录与文件传输' },
  { port: 23, protocol: 'TCP', service: 'Telnet', description: '明文远程登录（不推荐）' },
  { port: 25, protocol: 'TCP', service: 'SMTP', description: '邮件传输（服务器间）' },
  { port: 53, protocol: 'TCP/UDP', service: 'DNS', description: '域名解析' },
  { port: 67, protocol: 'UDP', service: 'DHCP', description: 'DHCP 服务端' },
  { port: 68, protocol: 'UDP', service: 'DHCP', description: 'DHCP 客户端' },
  { port: 69, protocol: 'UDP', service: 'TFTP', description: '简单文件传输' },
  { port: 80, protocol: 'TCP', service: 'HTTP', description: '超文本传输' },
  { port: 88, protocol: 'TCP', service: 'Kerberos', description: '身份认证' },
  { port: 110, protocol: 'TCP', service: 'POP3', description: '邮件接收' },
  { port: 119, protocol: 'TCP', service: 'NNTP', description: '新闻组' },
  { port: 123, protocol: 'UDP', service: 'NTP', description: '网络时间同步' },
  { port: 135, protocol: 'TCP', service: 'RPC', description: 'Windows RPC 端点映射' },
  { port: 137, protocol: 'UDP', service: 'NetBIOS-NS', description: 'NetBIOS 名称服务' },
  { port: 139, protocol: 'TCP', service: 'NetBIOS-SSN', description: 'Windows 文件共享' },
  { port: 143, protocol: 'TCP', service: 'IMAP', description: '邮件接收（支持多文件夹）' },
  { port: 161, protocol: 'UDP', service: 'SNMP', description: '网络管理' },
  { port: 162, protocol: 'UDP', service: 'SNMP-TRAP', description: 'SNMP 陷阱' },
  { port: 389, protocol: 'TCP', service: 'LDAP', description: '目录服务' },
  { port: 443, protocol: 'TCP', service: 'HTTPS', description: 'HTTP over TLS' },
  { port: 445, protocol: 'TCP', service: 'SMB', description: 'Windows 文件与打印机共享' },
  { port: 465, protocol: 'TCP', service: 'SMTPS', description: 'SMTP over TLS' },
  { port: 514, protocol: 'UDP', service: 'Syslog', description: '系统日志' },
  { port: 515, protocol: 'TCP', service: 'LPD', description: '打印服务' },
  { port: 587, protocol: 'TCP', service: 'SMTP', description: '邮件提交（客户端发信）' },
  { port: 631, protocol: 'TCP', service: 'IPP / CUPS', description: '打印协议' },
  { port: 636, protocol: 'TCP', service: 'LDAPS', description: 'LDAP over TLS' },
  { port: 993, protocol: 'TCP', service: 'IMAPS', description: 'IMAP over TLS' },
  { port: 995, protocol: 'TCP', service: 'POP3S', description: 'POP3 over TLS' },
  { port: 1080, protocol: 'TCP', service: 'SOCKS', description: 'SOCKS 代理' },
  { port: 1194, protocol: 'UDP', service: 'OpenVPN', description: 'VPN 隧道' },
  { port: 1433, protocol: 'TCP', service: 'MSSQL', description: 'Microsoft SQL Server' },
  { port: 1521, protocol: 'TCP', service: 'Oracle', description: 'Oracle 数据库' },
  { port: 1723, protocol: 'TCP', service: 'PPTP', description: 'VPN' },
  { port: 2049, protocol: 'TCP', service: 'NFS', description: '网络文件系统' },
  { port: 2181, protocol: 'TCP', service: 'ZooKeeper', description: '分布式协调' },
  { port: 3000, protocol: 'TCP', service: 'Dev/Grafana', description: '常见开发服务与 Grafana' },
  { port: 3306, protocol: 'TCP', service: 'MySQL', description: 'MySQL / MariaDB' },
  { port: 3389, protocol: 'TCP', service: 'RDP', description: 'Windows 远程桌面' },
  { port: 4000, protocol: 'TCP', service: 'Dev', description: '常见开发调试端口' },
  { port: 5000, protocol: 'TCP', service: 'Dev/Flask', description: '常见开发服务端口' },
  { port: 5432, protocol: 'TCP', service: 'PostgreSQL', description: 'PostgreSQL 数据库' },
  { port: 5601, protocol: 'TCP', service: 'Kibana', description: 'Kibana 可视化' },
  { port: 5672, protocol: 'TCP', service: 'AMQP', description: 'RabbitMQ' },
  { port: 5900, protocol: 'TCP', service: 'VNC', description: '远程桌面' },
  { port: 6379, protocol: 'TCP', service: 'Redis', description: 'Redis 缓存' },
  { port: 6443, protocol: 'TCP', service: 'Kubernetes API', description: 'K8s API Server' },
  { port: 8000, protocol: 'TCP', service: 'HTTP-Alt', description: '常见 HTTP 备用端口' },
  { port: 8080, protocol: 'TCP', service: 'HTTP-Proxy', description: '常见 HTTP 代理/开发端口' },
  { port: 8081, protocol: 'TCP', service: 'HTTP-Alt', description: '常见备用 Web 端口' },
  { port: 8443, protocol: 'TCP', service: 'HTTPS-Alt', description: '常见备用 HTTPS 端口' },
  { port: 8888, protocol: 'TCP', service: 'HTTP-Alt', description: 'Jupyter / 宝塔面板常用端口' },
  { port: 9000, protocol: 'TCP', service: 'PHP-FPM', description: 'PHP-FPM / SonarQube' },
  { port: 9090, protocol: 'TCP', service: 'Prometheus', description: 'Prometheus / Cockpit' },
  { port: 9200, protocol: 'TCP', service: 'Elasticsearch', description: 'Elasticsearch HTTP' },
  { port: 9300, protocol: 'TCP', service: 'Elasticsearch', description: 'Elasticsearch 集群通信' },
  { port: 11211, protocol: 'TCP', service: 'Memcached', description: 'Memcached 缓存' },
  { port: 15672, protocol: 'TCP', service: 'RabbitMQ-MGMT', description: 'RabbitMQ 管理界面' },
  { port: 27017, protocol: 'TCP', service: 'MongoDB', description: 'MongoDB 数据库' },
  { port: 5173, protocol: 'TCP', service: 'Vite', description: 'Vite 开发服务器默认端口' },
]

/** 虚拟化与开发板常见 OUI 前缀；完整 IEEE OUI 库由后端提供 */
export const KNOWN_OUI: Record<string, string> = {
  '000C29': 'VMware',
  '005056': 'VMware',
  '001C42': 'Parallels',
  '080027': 'VirtualBox（PCS Systemtechnik）',
  '00155D': 'Microsoft Hyper-V',
  '00163E': 'Xen / 阿里云等虚拟化',
  'B827EB': 'Raspberry Pi Foundation',
  'DCA632': 'Raspberry Pi Trading',
  'E45F01': 'Raspberry Pi Trading',
  '001A11': 'Google',
  '001B63': 'Apple',
  '3C22FB': 'Apple',
  'F01898': 'Apple',
  '00090F': 'Fortinet',
  '001C14': 'VMware',
  '525400': 'QEMU / KVM 虚拟网卡',
  'ACDE48': '本地管理地址（私有）',
}

export function normalizeMac(input: string): string {
  const clean = input.replace(/[^0-9a-fA-F]/g, '').toUpperCase()
  if (clean.length !== 12) throw new ToolError(`MAC 地址应为 12 位十六进制，当前 ${clean.length} 位`)
  return clean
}

export function formatMac(clean: string, style: string): string {
  const pairs = clean.match(/.{2}/g) ?? []
  switch (style) {
    case 'colon':
      return pairs.join(':')
    case 'dash':
      return pairs.join('-')
    case 'dot':
      return (clean.match(/.{4}/g) ?? []).join('.')
    case 'plain':
      return clean
    case 'lower':
      return pairs.join(':').toLowerCase()
    default:
      return pairs.join(':')
  }
}

export const DNS_RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'PTR', 'CAA', 'SRV'] as const

export interface DohAnswer {
  name: string
  type: number
  TTL: number
  data: string
}

export interface DohResponse {
  Status: number
  TC?: boolean
  RD?: boolean
  RA?: boolean
  AD?: boolean
  CD?: boolean
  Question?: { name: string; type: number }[]
  Answer?: DohAnswer[]
  Authority?: DohAnswer[]
  Comment?: string
}

const DNS_TYPE_CODE: Record<string, number> = { A: 1, NS: 2, CNAME: 5, SOA: 6, PTR: 12, MX: 15, TXT: 16, AAAA: 28, SRV: 33, CAA: 257 }

export function dnsTypeCode(type: string): number {
  return DNS_TYPE_CODE[type] ?? 1
}

export function dnsTypeName(code: number): string {
  return Object.entries(DNS_TYPE_CODE).find(([, value]) => value === code)?.[0] ?? String(code)
}

export const DNS_STATUS: Record<number, string> = {
  0: 'NOERROR 查询成功',
  1: 'FORMERR 请求格式错误',
  2: 'SERVFAIL 服务器失败',
  3: 'NXDOMAIN 域名不存在',
  4: 'NOTIMP 未实现',
  5: 'REFUSED 拒绝查询',
}

export function dnsStatusName(code: number): string {
  return DNS_STATUS[code] ?? `未知状态码 ${code}`
}

/** 通过 DNS over HTTPS 查询（Google 公共解析器），浏览器可直接访问 */
export async function resolveDoh(name: string, type: string, provider: string): Promise<DohResponse> {
  const url =
    provider === 'cloudflare'
      ? 'https://cloudflare-dns.com/dns-query'
      : provider === 'aliyun'
        ? 'https://dns.alidns.com/resolve'
        : 'https://dns.google/resolve'
  try {
    const response = await external.get<DohResponse>(url, {
      params: { name, type },
      headers: provider === 'cloudflare' ? { Accept: 'application/dns-json' } : undefined,
    })
    return response.data
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new ToolError(`DoH 查询失败（${provider}）：${message}。可切换到后端模式由服务器解析。`)
  }
}

export function parseDomain(input: string): { domain: string; host: string; registrable: string; tld: string; isIp: boolean } {
  let text = input.trim().replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '')
  text = text.replace(/\/.*$/, '').replace(/:\d+$/, '')
  if (text === '') throw new ToolError('域名不能为空')
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(text) || text.includes(':')
  const parts = text.split('.')
  const tld = parts[parts.length - 1] ?? ''
  const registrable = parts.length >= 2 ? parts.slice(-2).join('.') : text
  return { domain: text, host: text, registrable, tld: isIp ? '' : tld.toUpperCase(), isIp }
}
