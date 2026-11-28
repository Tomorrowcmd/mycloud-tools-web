# 云工具集 API 接口文档（Go / Gin + SQLite 后端实现依据）

> 版本：v1.0　生成日期：2026-11-21　接口总数：131
>
> **后端实现进度：18 / 131**（下表标 ✅ 的已由 `mycloud-tools-admin` 实现并接通，其余由前端浏览器本地计算，白名单见 `src/core/backend-tools.ts`）

## 1. 全局约定

| 项 | 约定 |
| --- | --- |
| Base URL | 前端 `VITE_API_BASE_URL`，默认 `/api`（Vite 开发代理到 `http://127.0.0.1:9020`） |
| 版本前缀 | `/v1`，完整路径 = `/api` + `/v1` + 接口 path |
| Content-Type | POST 请求为 `application/json; charset=utf-8`；GET 请求参数走 query string |
| 字符编码 | UTF-8 |
| 时间格式 | 日期 `YYYY-MM-DD`，日期时间 `YYYY-MM-DD HH:mm:ss`，时间戳默认秒 |

### 1.1 统一响应包装

```json
{
  "code": 0,
  "message": "ok",
  "data": { }
}
```

- `code = 0` 表示成功；非 0 表示业务错误，前端会把 `message` 直接展示给用户，因此 message 必须是可读的中文。
- `data` 的 key 必须与本文档「响应 data」表格中的 key 完全一致（前端按 key 渲染结果）。
- HTTP 状态码建议：成功 200；参数错误 400；未找到 404；服务端错误 500。前端对非 2xx 一律走降级逻辑。

### 1.2 错误码建议

| code | 含义 |
| --- | --- |
| 0 | 成功 |
| 40001 | 参数缺失 |
| 40002 | 参数格式错误（message 中说明字段与原因） |
| 40003 | 参数超出取值范围 |
| 50001 | 内部错误 |
| 50002 | 依赖的第三方服务不可用 |

### 1.3 请求参数与响应字段命名

- 请求参数名 = 前端字段 `key`（见各接口「请求参数」表）。
- 带 `showWhen` 标记的参数为条件参数：界面隐藏时前端仍会提交当前值，后端应忽略或按默认处理。
- 响应 `data` 的 key = 前端结果 `key`；`table` 类型返回对象数组，数组元素的 key 与「列」一致。

## 2. 接口清单

| # | 分类 | 接口 | 方法 | 路径 | 后端 |
| --- | --- | --- | --- | --- | --- |
| 1 | number | 数字转中文大写金额 | POST | `/api/v1/number/amount-to-cn-uppercase` | 本地 |
| 2 | number | 中文大写金额转数字 | POST | `/api/v1/number/cn-uppercase-to-amount` | 本地 |
| 3 | number | 数字转人民币大写 | POST | `/api/v1/number/amount-to-rmb-bill` | 本地 |
| 4 | number | 数字转英文金额 | POST | `/api/v1/number/amount-to-english` | 本地 |
| 5 | number | 进制转换 | POST | `/api/v1/number/radix-convert` | 本地 |
| 6 | number | 整数与罗马数字互转 | POST | `/api/v1/number/roman-numeral` | 本地 |
| 7 | number | 数字转中文 | POST | `/api/v1/number/number-to-chinese` | 本地 |
| 8 | number | 数字转繁体中文 | POST | `/api/v1/number/number-to-traditional` | 本地 |
| 9 | number | 科学计数法转换 | POST | `/api/v1/number/scientific-notation` | 本地 |
| 10 | number | 数字格式化 | POST | `/api/v1/number/number-format` | 本地 |
| 11 | number | 百分比计算 | POST | `/api/v1/number/percent-calc` | 本地 |
| 12 | number | 大小写字母转换 | POST | `/api/v1/number/letter-case` | 本地 |
| 13 | random | 随机密码生成 | POST | `/api/v1/random/password-generator` | 本地 |
| 14 | random | 强密码生成 | POST | `/api/v1/random/strong-password` | 本地 |
| 15 | random | UUID 生成 | POST | `/api/v1/random/uuid-generator` | 本地 |
| 16 | random | GUID 生成 | POST | `/api/v1/random/guid-generator` | 本地 |
| 17 | random | 随机数字生成 | POST | `/api/v1/random/random-number` | 本地 |
| 18 | random | 随机字符串生成 | POST | `/api/v1/random/random-string` | 本地 |
| 19 | random | 随机中文生成 | POST | `/api/v1/random/random-chinese` | 本地 |
| 20 | random | 随机颜色生成 | POST | `/api/v1/random/random-color` | 本地 |
| 21 | random | 随机抽签 | POST | `/api/v1/random/random-draw` | 本地 |
| 22 | random | 随机分组 | POST | `/api/v1/random/random-group` | 本地 |
| 23 | random | 随机姓名生成 | POST | `/api/v1/random/random-name` | 本地 |
| 24 | random | 随机手机号生成 | POST | `/api/v1/random/random-phone` | 本地 |
| 25 | random | 随机日期生成 | POST | `/api/v1/random/random-date` | 本地 |
| 26 | random | 随机 IP 生成 | POST | `/api/v1/random/random-ip` | 本地 |
| 27 | random | 随机二维码内容 | POST | `/api/v1/random/random-qrcode-content` | 本地 |
| 28 | codec | JSON 格式化 | POST | `/api/v1/codec/json-format` | 本地 |
| 29 | codec | JSON 压缩 | POST | `/api/v1/codec/json-minify` | 本地 |
| 30 | codec | JSON 校验 | POST | `/api/v1/codec/json-validate` | 本地 |
| 31 | codec | JSON 转 XML | POST | `/api/v1/codec/json-to-xml` | 本地 |
| 32 | codec | JSON 转 YAML | POST | `/api/v1/codec/json-to-yaml` | 本地 |
| 33 | codec | XML 格式化 | POST | `/api/v1/codec/xml-format` | 本地 |
| 34 | codec | YAML 校验与美化 | POST | `/api/v1/codec/yaml-format` | 本地 |
| 35 | codec | SQL 格式化 | POST | `/api/v1/codec/sql-format` | 本地 |
| 36 | codec | SQL 压缩 | POST | `/api/v1/codec/sql-minify` | 本地 |
| 37 | codec | Cron 表达式解析 | POST | `/api/v1/codec/cron-parse` | 本地 |
| 38 | codec | HTTP 状态码查询 | GET | `/api/v1/codec/http-status-lookup` | ✅ 已实现 |
| 39 | codec | MIME 类型查询 | GET | `/api/v1/codec/mime-lookup` | ✅ 已实现 |
| 40 | codec | ASCII 编码转换 | POST | `/api/v1/codec/ascii-convert` | 本地 |
| 41 | codec | Markdown 编辑器 | POST | `/api/v1/codec/markdown-editor` | 本地 |
| 42 | codec | 正则表达式测试 | POST | `/api/v1/codec/regex-tester` | 本地 |
| 43 | codec | Base64 编码 | POST | `/api/v1/codec/base64-encode` | 本地 |
| 44 | codec | Base64 解码 | POST | `/api/v1/codec/base64-decode` | 本地 |
| 45 | codec | URL 编码 | POST | `/api/v1/codec/url-encode` | 本地 |
| 46 | codec | URL 解码 | POST | `/api/v1/codec/url-decode` | 本地 |
| 47 | codec | HTML 实体转换 | POST | `/api/v1/codec/html-encode` | 本地 |
| 48 | codec | Unicode 转换 | POST | `/api/v1/codec/unicode-convert` | 本地 |
| 49 | codec | JWT 解析 | POST | `/api/v1/codec/jwt-decode` | 本地 |
| 50 | codec | MD5 计算 | POST | `/api/v1/codec/md5-hash` | 本地 |
| 51 | codec | SHA 哈希 | POST | `/api/v1/codec/sha-hash` | 本地 |
| 52 | codec | HMAC 签名 | POST | `/api/v1/codec/hmac-sign` | 本地 |
| 53 | codec | AES 加解密 | POST | `/api/v1/codec/aes-crypt` | 本地 |
| 54 | codec | RSA 工具 | POST | `/api/v1/codec/rsa-tool` | 本地 |
| 55 | codec | UUID 高级工具 | POST | `/api/v1/codec/uuid-advanced` | 本地 |
| 56 | text | 英文大小写转换 | POST | `/api/v1/text/letter-case-advanced` | 本地 |
| 57 | text | 文本去重 | POST | `/api/v1/text/text-dedupe` | 本地 |
| 58 | text | 文本排序 | POST | `/api/v1/text/text-sort` | 本地 |
| 59 | text | 文本反转 | POST | `/api/v1/text/text-reverse` | 本地 |
| 60 | text | 文本替换 | POST | `/api/v1/text/text-replace` | 本地 |
| 61 | text | 文本统计 | POST | `/api/v1/text/text-stats` | 本地 |
| 62 | text | 空格清理 | POST | `/api/v1/text/text-trim-spaces` | 本地 |
| 63 | text | 空行删除 | POST | `/api/v1/text/text-remove-blank-lines` | 本地 |
| 64 | text | 换行符转换 | POST | `/api/v1/text/text-newline-convert` | 本地 |
| 65 | text | 文本对比 | POST | `/api/v1/text/text-diff` | 本地 |
| 66 | text | 文本合并 | POST | `/api/v1/text/text-merge` | 本地 |
| 67 | text | 文本拆分 | POST | `/api/v1/text/text-split` | 本地 |
| 68 | text | 中文简繁转换 | POST | `/api/v1/text/chinese-simplified-traditional` | 本地 |
| 69 | text | 拼音转换 | POST | `/api/v1/text/pinyin-convert` | 本地 |
| 70 | text | 中文字符统计 | POST | `/api/v1/text/chinese-char-stats` | 本地 |
| 71 | text | HTML 转纯文本 | POST | `/api/v1/text/html-to-text` | 本地 |
| 72 | text | Markdown 转 HTML | POST | `/api/v1/text/markdown-to-html` | 本地 |
| 73 | text | 字符串转 JSON | POST | `/api/v1/text/string-to-json` | 本地 |
| 74 | datetime | 时间戳转日期 | POST | `/api/v1/datetime/timestamp-to-date` | 本地 |
| 75 | datetime | 日期转时间戳 | POST | `/api/v1/datetime/date-to-timestamp` | 本地 |
| 76 | datetime | 当前时间戳 | GET | `/api/v1/datetime/current-timestamp` | ✅ 已实现 |
| 77 | datetime | 时间格式转换 | POST | `/api/v1/datetime/time-format-convert` | 本地 |
| 78 | datetime | 日期计算器 | POST | `/api/v1/datetime/date-calculator` | 本地 |
| 79 | datetime | 日期间隔计算 | POST | `/api/v1/datetime/date-diff` | 本地 |
| 80 | datetime | 工作日计算 | POST | `/api/v1/datetime/workday-calculator` | 本地 |
| 81 | datetime | 倒计时 | POST | `/api/v1/datetime/countdown` | 本地 |
| 82 | datetime | 时区转换 | POST | `/api/v1/datetime/timezone-convert` | 本地 |
| 83 | datetime | Unix 时间转换 | POST | `/api/v1/datetime/unix-time-convert` | 本地 |
| 84 | datetime | Cron 表达式生成 | POST | `/api/v1/datetime/cron-generator` | 本地 |
| 85 | datetime | 年龄计算器 | POST | `/api/v1/datetime/age-calculator` | 本地 |
| 86 | datetime | 星座生肖查询 | POST | `/api/v1/datetime/zodiac-lookup` | 本地 |
| 87 | datetime | 节假日查询 | GET | `/api/v1/datetime/holiday-lookup` | ✅ 已实现 |
| 88 | crypto | Base32 编解码 | POST | `/api/v1/crypto/base32-codec` | 本地 |
| 89 | crypto | Base58 编解码 | POST | `/api/v1/crypto/base58-codec` | 本地 |
| 90 | crypto | Base64 编解码 | POST | `/api/v1/crypto/base64-codec` | 本地 |
| 91 | crypto | Hex 编解码 | POST | `/api/v1/crypto/hex-codec` | 本地 |
| 92 | crypto | URL 编解码 | POST | `/api/v1/crypto/url-codec` | 本地 |
| 93 | crypto | HTML 实体转换 | POST | `/api/v1/crypto/html-entity-convert` | 本地 |
| 94 | crypto | Unicode 编解码 | POST | `/api/v1/crypto/unicode-codec` | 本地 |
| 95 | crypto | UTF-8 编码转换 | POST | `/api/v1/crypto/utf8-convert` | 本地 |
| 96 | crypto | AES 加解密 | POST | `/api/v1/crypto/aes-codec` | 本地 |
| 97 | crypto | DES 加解密 | POST | `/api/v1/crypto/des-codec` | 本地 |
| 98 | crypto | RSA 密钥生成 | POST | `/api/v1/crypto/rsa-keygen` | ✅ 已实现 |
| 99 | crypto | SHA256 哈希 | POST | `/api/v1/crypto/sha256-hash` | 本地 |
| 100 | crypto | SHA512 哈希 | POST | `/api/v1/crypto/sha512-hash` | 本地 |
| 101 | crypto | HMAC 签名 | POST | `/api/v1/crypto/hmac-signature` | 本地 |
| 102 | crypto | bcrypt 哈希 | POST | `/api/v1/crypto/bcrypt-hash` | 本地 |
| 103 | network | IP 地址查询 | GET | `/api/v1/network/ip-lookup` | ✅ 已实现 |
| 104 | network | IPv4 转换 | POST | `/api/v1/network/ipv4-convert` | 本地 |
| 105 | network | IPv6 查询 | GET | `/api/v1/network/ipv6-lookup` | ✅ 已实现 |
| 106 | network | DNS 查询 | GET | `/api/v1/network/dns-lookup` | ✅ 已实现 |
| 107 | network | 域名解析查询 | GET | `/api/v1/network/domain-resolve` | ✅ 已实现 |
| 108 | network | Whois 查询 | GET | `/api/v1/network/whois-lookup` | ✅ 已实现 |
| 109 | network | Ping 测试 | POST | `/api/v1/network/ping-test` | ✅ 已实现 |
| 110 | network | HTTP Header 查询 | GET | `/api/v1/network/http-header-lookup` | ✅ 已实现 |
| 111 | network | User-Agent 解析 | POST | `/api/v1/network/user-agent-parse` | ✅ 已实现 |
| 112 | network | MAC 地址查询 | GET | `/api/v1/network/mac-address-lookup` | ✅ 已实现 |
| 113 | network | 子网掩码计算 | POST | `/api/v1/network/subnet-calculator` | 本地 |
| 114 | network | 端口查询 | GET | `/api/v1/network/port-lookup` | ✅ 已实现 |
| 115 | network | SSL 证书检查 | GET | `/api/v1/network/ssl-cert-check` | ✅ 已实现 |
| 116 | calc | 基础计算器 | POST | `/api/v1/calc/basic-calculator` | 本地 |
| 117 | calc | 科学计算器 | POST | `/api/v1/calc/scientific-calculator` | 本地 |
| 118 | calc | BMI 计算 | POST | `/api/v1/calc/bmi-calculator` | 本地 |
| 119 | calc | 房贷计算 | POST | `/api/v1/calc/mortgage-calculator` | 本地 |
| 120 | calc | 利息计算 | POST | `/api/v1/calc/interest-calculator` | 本地 |
| 121 | calc | 个人所得税计算 | POST | `/api/v1/calc/tax-calculator` | ✅ 已实现 |
| 122 | calc | 折扣计算 | POST | `/api/v1/calc/discount-calculator` | 本地 |
| 123 | calc | 增值税计算 | POST | `/api/v1/calc/vat-calculator` | 本地 |
| 124 | calc | 提成计算 | POST | `/api/v1/calc/commission-calculator` | 本地 |
| 125 | calc | 货币汇率换算 | GET | `/api/v1/calc/currency-converter` | ✅ 已实现 |
| 126 | calc | 长度换算 | POST | `/api/v1/calc/length-convert` | 本地 |
| 127 | calc | 重量换算 | POST | `/api/v1/calc/weight-convert` | 本地 |
| 128 | calc | 面积换算 | POST | `/api/v1/calc/area-convert` | 本地 |
| 129 | calc | 速度换算 | POST | `/api/v1/calc/speed-convert` | 本地 |
| 130 | calc | 存储容量换算 | POST | `/api/v1/calc/data-size-convert` | 本地 |
| 131 | calc | 温度换算 | POST | `/api/v1/calc/temperature-convert` | 本地 |

## 3. 数字转换（number）

### 数字转中文大写金额 `POST /api/v1/number/amount-to-cn-uppercase`

把阿拉伯数字金额转换为「壹佰贰拾叁元肆角伍分」形式的中文大写金额

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `amount` | string | 是 | `123.45` | 整数部分最多 16 位，超过 2 位小数会自动四舍五入到分 |
| `yuanChar` | string | 否 | `元` | 元 / 圆 |
| `zeroSuffix` | string | 否 | `整` | 整 / 正 |
| `prefix` | boolean | 否 | false | — |
| `keepZeroSuffix` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 中文大写金额 |
| `normalized` | string | 规范化金额 |
| `reading` | string | 读法 |

**示例请求**

```http
POST /api/v1/number/amount-to-cn-uppercase
Content-Type: application/json

{
  "amount": "123.45"
}
```

### 中文大写金额转数字 `POST /api/v1/number/cn-uppercase-to-amount`

把「壹佰元整」这样的中文金额反解析为阿拉伯数字，支持大小写与繁体混排

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `text` | string | 是 | `壹佰贰拾叁元肆角伍分` | 可带「人民币」前缀、「圆/元」、「整/正」，负数用「负」开头 |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `value` | string | 数字金额 |
| `formatted` | string | 千分位格式 |
| `uppercase` | string | 回写大写（用于校验） |

**示例请求**

```http
POST /api/v1/number/cn-uppercase-to-amount
Content-Type: application/json

{
  "text": "壹佰元"
}
```

### 数字转人民币大写 `POST /api/v1/number/amount-to-rmb-bill`

按票据填写规范输出人民币大写金额行，同时给出小写金额与规范校验结果

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `amount` | string | 是 | `10506.00` | — |
| `withPrefix` | boolean | 否 | true | — |
| `sealLine` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `uppercase` | string | 大写金额（票据规范） |
| `lowercase` | string | 小写金额 |
| `billLine` | string | 票据填写行 |
| `checks` | object<string, string> | 规范校验 |

**示例请求**

```http
POST /api/v1/number/amount-to-rmb-bill
Content-Type: application/json

{
  "amount": "10506.00"
}
```

### 数字转英文金额 `POST /api/v1/number/amount-to-english`

把金额转换为英文读法，支持纯数字读法与支票货币格式（Dollars and Cents）

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `amount` | string | 是 | `123` | — |
| `style` | string | 否 | `plain` | plain / currency |
| `useAnd` | boolean | 否 | true | — |
| `uppercase` | boolean | 否 | false | — |
| `currencyUnit` | string | 否 | `Dollars` | — |
| `centUnit` | string | 否 | `Cents` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `english` | string | 英文金额 |

**示例请求**

```http
POST /api/v1/number/amount-to-english
Content-Type: application/json

{
  "amount": "123"
}
```

### 进制转换 `POST /api/v1/number/radix-convert`

在二、八、十、十六及任意 2~36 进制之间互转，基于 BigInt 支持超长数值

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `value` | string | 是 | `255` | 可使用下划线或空格分隔，0x / 0b / 0o 前缀会被自动忽略 |
| `from` | string | 否 | 10 | 2 / 8 / 10 / 16 / 32 / 36 |
| `grouping` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `bin` | string | 二进制 BIN |
| `oct` | string | 八进制 OCT |
| `dec` | string | 十进制 DEC |
| `hex` | string | 十六进制 HEX |
| `base32` | string | 三十二进制 |
| `base36` | string | 三十六进制 |
| `bits` | string | 位长 / 字节数 |

**示例请求**

```http
POST /api/v1/number/radix-convert
Content-Type: application/json

{
  "value": "255",
  "from": 10
}
```

### 整数与罗马数字互转 `POST /api/v1/number/roman-numeral`

整数转罗马数字（2026 → MMXXVI）以及罗马数字反解析为整数

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `toRoman` | toRoman / toNumber |
| `input` | string | 是 | `2026` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 转换结果 |
| `breakdown` | string | 拆解 |

**示例请求**

```http
POST /api/v1/number/roman-numeral
Content-Type: application/json

{
  "mode": "toRoman",
  "input": "2026"
}
```

### 数字转中文 `POST /api/v1/number/number-to-chinese`

把数字转成中文读法，123 → 一百二十三，可切换财务大写

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `123` | 支持负数与小数，整数部分最多 16 位 |
| `upper` | boolean | 否 | false | 壹贰叁肆伍陆柒捌玖 |
| `perLine` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `chinese` | string | 中文读法 |
| `digits` | string | 逐字读法 |

**示例请求**

```http
POST /api/v1/number/number-to-chinese
Content-Type: application/json

{
  "input": "123"
}
```

### 数字转繁体中文 `POST /api/v1/number/number-to-traditional`

把简体数字读法转换为繁体，基于 OpenCC 词典，支持台/港/日多种标准

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `1234567.89` | — |
| `target` | string | 否 | `tw` | tw / hk / jp |
| `upper` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `simplified` | string | 简体 |
| `traditional` | string | 繁体 |

**示例请求**

```http
POST /api/v1/number/number-to-traditional
Content-Type: application/json

{
  "input": "1234567.89"
}
```

### 科学计数法转换 `POST /api/v1/number/scientific-notation`

普通数字与科学计数法互转，1234500 ↔ 1.2345e+6，可指定有效数字位数

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `toScientific` | toScientific / toPlain |
| `input` | string | 是 | `1234500` | — |
| `precision` | number | 否 | 4 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 转换结果 |
| `scientific` | string | 科学计数法形式 |
| `plain` | string | 普通形式 |
| `detail` | object<string, string> | 拆解 |

**示例请求**

```http
POST /api/v1/number/scientific-notation
Content-Type: application/json

{
  "mode": "toScientific",
  "input": "1234500"
}
```

### 数字格式化 `POST /api/v1/number/number-format`

千分位分隔、保留小数位、指定舍入方式，并可添加货币前后缀

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `1234567.891` | — |
| `decimals` | number | 否 | 2 | — |
| `roundMode` | string | 否 | `half-up` | half-up / half-even / ceil / floor / trunc |
| `thousands` | boolean | 否 | true | — |
| `padding` | boolean | 否 | true | — |
| `prefix` | string | 否 | `￥` | — |
| `suffix` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `formatted` | string | 格式化结果 |
| `plain` | string | 无前后缀 |
| `rounded` | string | 仅舍入 |

**示例请求**

```http
POST /api/v1/number/number-format
Content-Type: application/json

{
  "input": "1234567.891"
}
```

### 百分比计算 `POST /api/v1/number/percent-calc`

数字与百分比互转、求占比、求涨跌幅、求某个百分比对应的数值

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `toPercent` | toPercent / toDecimal / ratio / change / of |
| `value` | string | 否 | `0.1234` | — |
| `percent` | string | 否 | `12.34` | — |
| `a` | string | 否 | `30` | — |
| `b` | string | 否 | `120` | — |
| `decimals` | number | 否 | 4 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 计算结果 |
| `formula` | string | 计算过程 |

**示例请求**

```http
POST /api/v1/number/percent-calc
Content-Type: application/json

{
  "mode": "toPercent",
  "value": "0.1234"
}
```

### 大小写字母转换 `POST /api/v1/number/letter-case`

一键在全大写、全小写、首字母大写与大小写互换之间转换文本

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `text` | string | 是 | `Hello World 2026` | — |
| `mode` | string | 否 | `upper` | upper / lower / capitalize / toggle |
| `perWord` | boolean | 否 | true | — |
| `keepDigits` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 转换结果 |
| `stats` | object<string, string> | 字符统计 |

**示例请求**

```http
POST /api/v1/number/letter-case
Content-Type: application/json

{
  "text": "Hello World 2026",
  "mode": "upper"
}
```

## 4. 随机生成（random）

### 随机密码生成 `POST /api/v1/random/password-generator`

自定义长度与字符类型的安全随机密码，支持排除易混淆字符与批量生成

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `length` | number | 否 | 16 | — |
| `useUpper` | boolean | 否 | true | — |
| `useLower` | boolean | 否 | true | — |
| `useDigit` | boolean | 否 | true | — |
| `useSymbol` | boolean | 否 | true | — |
| `excludeConfusing` | boolean | 否 | true | — |
| `count` | integer | 否 | 5 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `passwords` | string[] | 生成的密码 |
| `strength` | { value: number, label?: string } | 首个密码强度 |
| `detail` | object<string, string> | 强度明细 |

**示例请求**

```http
POST /api/v1/random/password-generator
Content-Type: application/json

{
  "length": 16,
  "count": 5
}
```

### 强密码生成 `POST /api/v1/random/strong-password`

一键生成字母、数字、特殊符号齐全的强密码，并给出合规性检查

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `length` | string | 否 | 16 | 12 / 16 / 20 / 24 / 32 |
| `count` | integer | 否 | 3 | — |
| `noAmbiguous` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `passwords` | string[] | 强密码 |
| `strength` | { value: number, label?: string } | 强度 |
| `checks` | object<string, string> | 合规检查 |

**示例请求**

```http
POST /api/v1/random/strong-password
Content-Type: application/json

{
  "length": 16
}
```

### UUID 生成 `POST /api/v1/random/uuid-generator`

批量生成 UUID v4，支持大小写、花括号与 nil/max 特殊值

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `variant` | string | 否 | `v4` | v4 / nil / max |
| `count` | integer | 否 | 5 | — |
| `uppercase` | boolean | 否 | false | — |
| `braces` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `first` | string | 首个 UUID |
| `list` | string[] | UUID 列表 |

**示例请求**

```http
POST /api/v1/random/uuid-generator
Content-Type: application/json

{
  "count": 5
}
```

### GUID 生成 `POST /api/v1/random/guid-generator`

生成 Windows 风格的 GUID 标准格式：大写并带花括号

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `count` | integer | 否 | 3 | — |
| `lowercase` | boolean | 否 | false | — |
| `noBraces` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `first` | string | 首个 GUID |
| `list` | string[] | GUID 列表 |

**示例请求**

```http
POST /api/v1/random/guid-generator
Content-Type: application/json

{
  "count": 3
}
```

### 随机数字生成 `POST /api/v1/random/random-number`

在指定最小值与最大值之间生成随机数，支持去重、排序与小数位

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `min` | number | 否 | 1 | — |
| `max` | number | 否 | 100 | — |
| `count` | integer | 否 | 10 | — |
| `decimals` | integer | 否 | 0 | — |
| `unique` | boolean | 否 | false | — |
| `sorted` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `numbers` | string[] | 随机数 |
| `stats` | object<string, string> | 统计 |

**示例请求**

```http
POST /api/v1/random/random-number
Content-Type: application/json

{
  "min": 1,
  "max": 100,
  "count": 10
}
```

### 随机字符串生成 `POST /api/v1/random/random-string`

基于自定义字符集生成随机字符串

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `charset` | string | 是 | `abcdef0123456789` | — |
| `length` | integer | 否 | 16 | — |
| `count` | integer | 否 | 5 | — |
| `allowRepeat` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | 随机字符串 |

**示例请求**

```http
POST /api/v1/random/random-string
Content-Type: application/json

{
  "charset": "abcdef0123456789",
  "length": 16
}
```

### 随机中文生成 `POST /api/v1/random/random-chinese`

随机生成汉字串，可选常用字或全部汉字范围

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `count` | integer | 否 | 5 | — |
| `length` | integer | 否 | 4 | — |
| `range` | string | 否 | `common` | common / all |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | 随机中文 |

**示例请求**

```http
POST /api/v1/random/random-chinese
Content-Type: application/json

{
  "length": 4
}
```

### 随机颜色生成 `POST /api/v1/random/random-color`

随机生成颜色并给出 HEX / RGB / HSL 三种表示与色板预览

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `count` | integer | 否 | 8 | — |
| `formats` | string[] | 否 | ["HEX","RGB","HSL"] | HEX / RGB / HSL |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `palette` | string（已转义的 HTML） | 色板预览 |
| `list` | string[] | 颜色值 |

**示例请求**

```http
POST /api/v1/random/random-color
Content-Type: application/json

{
  "count": 8
}
```

### 随机抽签 `POST /api/v1/random/random-draw`

从名单中随机抽取指定数量的人或条目

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `pool` | string | 是 | `张三<br>李四<br>王五<br>赵六<br>孙七<br>周八` | — |
| `pick` | integer | 否 | 2 | — |
| `repeatable` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `winners` | string[] | 中签名单 |
| `summary` | string | 说明 |

**示例请求**

```http
POST /api/v1/random/random-draw
Content-Type: application/json

{
  "pick": 2
}
```

### 随机分组 `POST /api/v1/random/random-group`

把名单随机打乱后按组数或每组人数均分

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `pool` | string | 是 | `A<br>B<br>C<br>D<br>E<br>F<br>G<br>H<br>I<br>J` | — |
| `mode` | string | 否 | `byGroups` | byGroups / bySize |
| `groupCount` | integer | 否 | 3 | — |
| `size` | integer | 否 | 3 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `groups` | object<string, string> | 分组结果 |
| `summary` | string | 说明 |

**示例请求**

```http
POST /api/v1/random/random-group
Content-Type: application/json

{
  "groupCount": 3
}
```

### 随机姓名生成 `POST /api/v1/random/random-name`

生成中文姓名，支持性别倾向与复姓

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `count` | integer | 否 | 10 | — |
| `gender` | string | 否 | `any` | any / male / female |
| `compound` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | 姓名 |

**示例请求**

```http
POST /api/v1/random/random-name
Content-Type: application/json

{
  "count": 10
}
```

### 随机手机号生成 `POST /api/v1/random/random-phone`

生成符合号段规则的虚构测试手机号，可脱敏展示

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `count` | integer | 否 | 10 | — |
| `carrier` | string | 否 | `any` | any / 移动 / 联通 / 电信 |
| `masked` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | 手机号 |
| `notice` | string | 说明 |

**示例请求**

```http
POST /api/v1/random/random-phone
Content-Type: application/json

{
  "count": 10
}
```

### 随机日期生成 `POST /api/v1/random/random-date`

在指定日期范围内生成随机日期或时间戳

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `start` | string | 否 | `2020-01-01` | — |
| `end` | string | 否 | `2030-12-31` | — |
| `count` | integer | 否 | 5 | — |
| `format` | string | 否 | `date` | date / datetime / timestamp |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | 随机日期 |

**示例请求**

```http
POST /api/v1/random/random-date
Content-Type: application/json

{
  "count": 5
}
```

### 随机 IP 生成 `POST /api/v1/random/random-ip`

生成随机 IPv4 地址，支持公网、内网与指定 CIDR 网段

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `count` | integer | 否 | 5 | — |
| `kind` | string | 否 | `public` | public / private / cidr |
| `cidr` | string | 否 | `192.168.1.0/24` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | IP 地址 |

**示例请求**

```http
POST /api/v1/random/random-ip
Content-Type: application/json

{
  "kind": "public"
}
```

### 随机二维码内容 `POST /api/v1/random/random-qrcode-content`

生成可用于二维码测试的随机文本：URL、WiFi 配置、邮箱、电话等

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `type` | string | 否 | `url` | url / text / wifi / mailto / tel |
| `count` | integer | 否 | 3 | — |
| `length` | integer | 否 | 32 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | 二维码内容 |

**示例请求**

```http
POST /api/v1/random/random-qrcode-content
Content-Type: application/json

{
  "type": "url"
}
```

## 5. 编码转换（codec）

### JSON 格式化 `POST /api/v1/codec/json-format`

JSON 美化与缩进，支持按键排序与中文不转义

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `{"name":"云工具集","tools":130,"tags":["dev","ops"],"meta":{"version":1}}` | — |
| `indent` | string | 否 | `2` | 2 / 4 / tab |
| `sortKeys` | boolean | 否 | false | — |
| `escapeUnicode` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 格式化结果 |
| `stats` | object<string, string> | 结构统计 |

**示例请求**

```http
POST /api/v1/codec/json-format
Content-Type: application/json

{}
```

### JSON 压缩 `POST /api/v1/codec/json-minify`

去除 JSON 中的空格与换行，输出最小体积

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `{<br>  "a": 1,<br>  "b": [1, 2, 3]<br>}` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 压缩结果 |
| `ratio` | string | 压缩率 |

**示例请求**

```http
POST /api/v1/codec/json-minify
Content-Type: application/json

{}
```

### JSON 校验 `POST /api/v1/codec/json-validate`

检测 JSON 格式错误并给出错误位置与修复建议

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `{"a": 1, "b": }` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `valid` | string[] | 是否合法 |
| `position` | string | 错误位置 |
| `message` | string | 错误信息 |
| `suggestion` | string | 修复建议 |

**示例请求**

```http
POST /api/v1/codec/json-validate
Content-Type: application/json

{
  "input": "{\"a\": 1, \"b\": }"
}
```

### JSON 转 XML `POST /api/v1/codec/json-to-xml`

把 JSON 数据转换为 XML 文档

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `{"user":{"name":"tom","age":18,"tags":["a","b"]}}` | — |
| `root` | string | 否 | `root` | — |
| `indent` | integer | 否 | 2 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | XML |

**示例请求**

```http
POST /api/v1/codec/json-to-xml
Content-Type: application/json

{}
```

### JSON 转 YAML `POST /api/v1/codec/json-to-yaml`

把 JSON 数据转换为 YAML 配置

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `{"server":{"host":"0.0.0.0","port":8080},"debug":false}` | — |
| `indent` | integer | 否 | 2 | — |
| `quoteKeys` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | YAML |

**示例请求**

```http
POST /api/v1/codec/json-to-yaml
Content-Type: application/json

{}
```

### XML 格式化 `POST /api/v1/codec/xml-format`

XML 美化与压缩，并校验是否合法

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `<root><a>1</a><b><c>2</c></b></root>` | — |
| `mode` | string | 否 | `pretty` | pretty / minify |
| `indent` | integer | 否 | 2 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `valid` | string[] | 是否合法 |
| `error` | string | 错误信息 |

**示例请求**

```http
POST /api/v1/codec/xml-format
Content-Type: application/json

{}
```

### YAML 校验与美化 `POST /api/v1/codec/yaml-format`

校验 YAML 语法并重新美化输出，展示顶层结构

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `server:<br>  host: 0.0.0.0<br>  port: 8080<br>list:<br>  - a<br>  - b` | — |
| `indent` | integer | 否 | 2 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 美化结果 |
| `valid` | string[] | 是否合法 |
| `error` | string | 错误信息 |
| `topKeys` | object<string, string> | 顶层键 |

**示例请求**

```http
POST /api/v1/codec/yaml-format
Content-Type: application/json

{}
```

### SQL 格式化 `POST /api/v1/codec/sql-format`

SQL 语句美化，关键字大小写可选

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `select id, name, age from users where age > 18 and city = 'hz' order by age desc limit 10` | — |
| `keywordCase` | string | 否 | `upper` | upper / lower / preserve |
| `indent` | integer | 否 | 2 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 格式化 SQL |

**示例请求**

```http
POST /api/v1/codec/sql-format
Content-Type: application/json

{}
```

### SQL 压缩 `POST /api/v1/codec/sql-minify`

去除 SQL 注释与多余空白，压缩为单行

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `SELECT a, -- 注释<br> b FROM t /* 块注释 */ WHERE a = 1` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 压缩结果 |
| `ratio` | string | 压缩率 |

**示例请求**

```http
POST /api/v1/codec/sql-minify
Content-Type: application/json

{}
```

### Cron 表达式解析 `POST /api/v1/codec/cron-parse`

把 Cron 表达式翻译成中文含义，并推算未来触发时间

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `expression` | string | 是 | `0 0/5 * * * ?` | 支持 5 位标准与 6/7 位 Quartz（首位为秒） |
| `locale` | string | 否 | `zh_CN` | zh_CN / en |
| `runs` | integer | 否 | 5 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `description` | string | 含义 |
| `fields` | object<string, string> | 字段拆解 |
| `nextRuns` | string[] | 未来触发时间 |

**示例请求**

```http
POST /api/v1/codec/cron-parse
Content-Type: application/json

{
  "expression": "0 0/5 * * * ?"
}
```

### HTTP 状态码查询 `GET /api/v1/codec/http-status-lookup`　✅ 已实现

查询 HTTP 状态码含义，支持按码值或关键词过滤

> keyword 为空时返回全部状态码

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `keyword` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `table` | object[] | 状态码（列：`code`, `phrase`, `chinese`, `category`, `detail`） |

**示例请求**

```http
GET /api/v1/codec/http-status-lookup?keyword=404
```

### MIME 类型查询 `GET /api/v1/codec/mime-lookup`　✅ 已实现

文件扩展名与 MIME 类型双向查询

> keyword 为空时返回全部映射

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `keyword` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `table` | object[] | MIME 映射（列：`ext`, `mime`, `desc`） |

**示例请求**

```http
GET /api/v1/codec/mime-lookup?keyword=png
```

### ASCII 编码转换 `POST /api/v1/codec/ascii-convert`

文本与 ASCII 码值互转，支持十/十六/八/二进制

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `toCode` | toCode / toText |
| `input` | string | 是 | `Hello` | 码值模式支持空格/逗号分隔，自动识别进制 |
| `radix` | string | 否 | `10` | 10 / 16 / 8 / 2 |
| `separator` | string | 否 | `space` | space / comma / none |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 转换结果 |
| `table` | object[] | 字符明细（列：`char`, `dec`, `hex`, `bin`） |

**示例请求**

```http
POST /api/v1/codec/ascii-convert
Content-Type: application/json

{
  "mode": "toCode",
  "input": "Hello"
}
```

### Markdown 编辑器 `POST /api/v1/codec/markdown-editor`

左侧编辑、右侧实时预览的 Markdown 编辑器，支持导出 .md 与复制 HTML

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `markdown` | string | 是 | `# 云工具集<br><br>**Markdown 编辑器**支持 *斜体*、`行内代码`与实时预览。<br><br>## 功能列表<br><br>- 实时渲染<br>- 一键复制 HTML<br>- 导出 .md 文件<br><br>> 提示：左侧编辑，右侧预览。<br><br>```ts<br>const tools = 130<br>console.log(tools)<br>```<br><br>\| 工具 \| 分类 \|<br>\| --- \| --- \|<br>\| JSON 格式化 \| 编码转换 \|<br>\| 正则测试 \| 编码转换 \|<br>` | — |
| `breaks` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `html` | string（已转义的 HTML） | 渲染 HTML |

### 正则表达式测试 `POST /api/v1/codec/regex-tester`

实时高亮匹配结果、展示分组与索引的正则测试器

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `pattern` | string | 是 | `(\d{4})-(\d{2})-(\d{2})` | — |
| `flags` | string | 否 | `g` | 常用 g 全局 / i 忽略大小写 / m 多行 / s 单行 / u Unicode |
| `text` | string | 是 | `2026-11-15 上线，2026-12-01 复盘` | — |
| `replaceWith` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `count` | string | 匹配数量 |
| `matches` | object[] | 匹配明细（列：`index`, `match`, `range`, `groups`） |
| `replaced` | string | 替换结果 |

**示例请求**

```http
POST /api/v1/codec/regex-tester
Content-Type: application/json

{
  "pattern": "(\\d{4})-(\\d{2})-(\\d{2})",
  "flags": "g"
}
```

### Base64 编码 `POST /api/v1/codec/base64-encode`

文本转 Base64，支持 URL 安全字符集与分行输出

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `云工具集 CloudTools` | — |
| `urlSafe` | boolean | 否 | false | — |
| `noPadding` | boolean | 否 | false | — |
| `lineWidth` | integer | 否 | 0 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | Base64 |
| `length` | string | 长度 |

**示例请求**

```http
POST /api/v1/codec/base64-encode
Content-Type: application/json

{
  "input": "云工具集 CloudTools"
}
```

### Base64 解码 `POST /api/v1/codec/base64-decode`

Base64 转文本，同时给出十六进制与字节数

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `5LqR5bel5YW36ZuGIENTbG91ZFRvb2xz` | — |
| `asHex` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 解码文本 |
| `hex` | string | 十六进制 |
| `info` | string | 信息 |

**示例请求**

```http
POST /api/v1/codec/base64-decode
Content-Type: application/json

{}
```

### URL 编码 `POST /api/v1/codec/url-encode`

URL Encode，区分组件编码与整段 URL 编码

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `https://example.com/search?q=云工具集&lang=zh CN` | — |
| `mode` | string | 否 | `component` | component / uri / form |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 编码结果 |
| `length` | string | 长度变化 |

**示例请求**

```http
POST /api/v1/codec/url-encode
Content-Type: application/json

{}
```

### URL 解码 `POST /api/v1/codec/url-decode`

URL Decode，支持 + 号还原为空格

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `https%3A%2F%2Fexample.com%2Fsearch%3Fq%3D%E4%BA%91%E5%B7%A5%E5%85%B7%E9%9B%86` | — |
| `mode` | string | 否 | `component` | component / uri |
| `plusToSpace` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 解码结果 |

**示例请求**

```http
POST /api/v1/codec/url-decode
Content-Type: application/json

{}
```

### HTML 实体转换 `POST /api/v1/codec/html-encode`

HTML 特殊字符与实体双向转换，可处理非 ASCII 字符

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `input` | string | 是 | `<div class="tip">云工具集 & Tools</div>` | — |
| `numericNonAscii` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 转换结果 |
| `preview` | string（已转义的 HTML） | 渲染预览 |

**示例请求**

```http
POST /api/v1/codec/html-encode
Content-Type: application/json

{
  "mode": "encode",
  "input": "<div class=\"tip\">云工具集 & Tools</div>"
}
```

### Unicode 转换 `POST /api/v1/codec/unicode-convert`

文本与 \uXXXX 编码互转，支持多种转义风格

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `style` | string | 否 | `backslash` | backslash / htmlhex / htmldec / percent |
| `input` | string | 是 | `云工具集` | — |
| `asciiOnly` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 转换结果 |

**示例请求**

```http
POST /api/v1/codec/unicode-convert
Content-Type: application/json

{
  "mode": "encode",
  "input": "云工具集"
}
```

### JWT 解析 `POST /api/v1/codec/jwt-decode`

解析 JWT 的 Header 与 Payload，标注过期状态（不校验签名）

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `token` | string | 是 | `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `status` | string[] | 状态 |
| `header` | string | Header |
| `payload` | string | Payload |
| `claims` | object<string, string> | 关键 Claim |
| `signature` | string | Signature |

**示例请求**

```http
POST /api/v1/codec/jwt-decode
Content-Type: application/json

{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c"
}
```

### MD5 计算 `POST /api/v1/codec/md5-hash`

计算 MD5 摘要，支持 16 位截取与加盐

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `CloudTools` | — |
| `salt` | string | 否 | 空字符串 | — |
| `saltMode` | string | 否 | `suffix` | prefix / suffix |
| `upper` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `md5` | string | MD5（32 位） |
| `md516` | string | MD5（16 位） |

**示例请求**

```http
POST /api/v1/codec/md5-hash
Content-Type: application/json

{}
```

### SHA 哈希 `POST /api/v1/codec/sha-hash`

SHA-1 / SHA-256 / SHA-384 / SHA-512 摘要计算

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `CloudTools` | — |
| `upper` | boolean | 否 | false | — |
| `asBase64` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `sha1` | string | SHA-1 |
| `sha256` | string | SHA-256 |
| `sha384` | string | SHA-384 |
| `sha512` | string | SHA-512 |
| `base64` | string | Base64（SHA-256） |

**示例请求**

```http
POST /api/v1/codec/sha-hash
Content-Type: application/json

{}
```

### HMAC 签名 `POST /api/v1/codec/hmac-sign`

使用密钥计算 HMAC 签名，支持 SHA-1/256/384/512

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `orderId=1001&amount=99` | — |
| `secret` | string | 是 | `my-secret-key` | — |
| `algorithm` | string | 否 | `SHA-256` | SHA-1 / SHA-256 / SHA-384 / SHA-512 |
| `upper` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `hex` | string | 签名（Hex） |
| `base64` | string | 签名（Base64） |
| `header` | string | Authorization 示例 |

**示例请求**

```http
POST /api/v1/codec/hmac-sign
Content-Type: application/json

{}
```

### AES 加解密 `POST /api/v1/codec/aes-crypt`

AES-128/192/256 对称加解密，支持 CBC / ECB 与 Hex / Base64 输出

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encrypt` | encrypt / decrypt |
| `input` | string | 是 | `云工具集 AES 演示` | 加密时填明文，解密时填密文 |
| `key` | string | 是 | `0123456789abcdef` | 16/24/32 个字符，对应 AES-128/192/256 |
| `iv` | string | 否 | `abcdef9876543210` | — |
| `cipherMode` | string | 否 | `CBC` | CBC / ECB |
| `outputFormat` | string | 否 | `base64` | base64 / hex |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `info` | object<string, string> | 算法信息 |

**示例请求**

```http
POST /api/v1/codec/aes-crypt
Content-Type: application/json

{}
```

### RSA 工具 `POST /api/v1/codec/rsa-tool`

RSA 密钥对生成与加解密演示（基于 Web Crypto，RSA-OAEP + SHA-256）

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `action` | string | 否 | `keygen` | keygen / encrypt / decrypt |
| `modulusLength` | integer | 否 | 2048 | — |
| `content` | string | 否 | 空字符串 | — |
| `publicKey` | string | 否 | 空字符串 | — |
| `privateKey` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `generatedPublic` | string | 公钥 |
| `generatedPrivate` | string | 私钥 |
| `output` | string | 运算结果 |
| `info` | object<string, string> | 说明 |

**示例请求**

```http
POST /api/v1/codec/rsa-tool
Content-Type: application/json

{
  "action": "keygen"
}
```

### UUID 高级工具 `POST /api/v1/codec/uuid-advanced`

生成 v4 / v7 / Nil UUID，或解析已有 UUID 的版本、变体与内嵌时间

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `generate` | generate / parse |
| `version` | string | 否 | `v4` | v4 / v7 / nil |
| `count` | integer | 否 | 1 | — |
| `style` | string | 否 | `standard` | standard / upper / plain / braces / urn |
| `uuid` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | UUID |
| `detail` | object<string, string> | 解析结果 |

**示例请求**

```http
POST /api/v1/codec/uuid-advanced
Content-Type: application/json

{
  "mode": "generate",
  "version": "v4",
  "count": 5
}
```

## 6. 文本处理（text）

### 英文大小写转换 `POST /api/v1/text/letter-case-advanced`

大写、小写、首字母大写与驼峰/下划线等命名风格互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `user account id` | — |
| `style` | string | 否 | `upper` | upper / lower / title / sentence / camel / pascal / snake / kebab / constant / dot |
| `keepLines` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 转换结果 |
| `all` | object<string, string> | 全部风格 |

**示例请求**

```http
POST /api/v1/text/letter-case-advanced
Content-Type: application/json

{}
```

### 文本去重 `POST /api/v1/text/text-dedupe`

删除重复行，可忽略大小写与首尾空格

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `apple<br>banana<br>apple<br>cherry<br>banana` | — |
| `ignoreCase` | boolean | 否 | true | — |
| `trimLines` | boolean | 否 | true | — |
| `keepEmpty` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 去重结果 |
| `stats` | object<string, string> | 统计 |
| `duplicates` | string[] | 被移除的重复项 |

**示例请求**

```http
POST /api/v1/text/text-dedupe
Content-Type: application/json

{}
```

### 文本排序 `POST /api/v1/text/text-sort`

按行排序，支持升降序、自然序、按长度与随机打乱

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `banana<br>apple<br>cherry<br>ndate10<br>Date2` | — |
| `order` | string | 否 | `asc` | asc / desc |
| `rule` | string | 否 | `natural` | natural / lexicographic / length / numeric / random |
| `ignoreCase` | boolean | 否 | true | — |
| `removeEmpty` | boolean | 否 | true | — |
| `dedupe` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 排序结果 |
| `stats` | string | 统计 |

**示例请求**

```http
POST /api/v1/text/text-sort
Content-Type: application/json

{}
```

### 文本反转 `POST /api/v1/text/text-reverse`

按字符、按单词或按行反转文本

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `Hello 世界<br>第二行` | — |
| `unit` | string | 否 | `char` | char / word / line / both |
| `keepEmoji` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 反转结果 |

**示例请求**

```http
POST /api/v1/text/text-reverse
Content-Type: application/json

{}
```

### 文本替换 `POST /api/v1/text/text-replace`

查找并批量替换，支持正则与分组引用

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `2026-11-15 发布 2026-12-01 复盘` | — |
| `find` | string | 是 | `\d{4}-\d{2}-\d{2}` | — |
| `replace` | string | 否 | `[$&]` | $& 匹配内容，$1 $2 分组，$` 前文，$' 后文 |
| `useRegex` | boolean | 否 | true | — |
| `ignoreCase` | boolean | 否 | false | — |
| `replaceAll` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 替换结果 |
| `count` | string | 替换次数 |

**示例请求**

```http
POST /api/v1/text/text-replace
Content-Type: application/json

{}
```

### 文本统计 `POST /api/v1/text/text-stats`

统计字符、单词、行、汉字、标点与字节数

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `云工具集 CloudTools 2026<br>第二行内容。` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `stats` | object<string, string> | 统计结果 |
| `frequency` | object[] | 高频词（前 20）（列：`word`, `count`, `percent`） |

**示例请求**

```http
POST /api/v1/text/text-stats
Content-Type: application/json

{}
```

### 空格清理 `POST /api/v1/text/text-trim-spaces`

删除多余空格、制表符与全角空格

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `  hello   world  <br>	第二   行　全角空格  ` | — |
| `trimLine` | boolean | 否 | true | — |
| `collapse` | boolean | 否 | true | — |
| `removeAll` | boolean | 否 | false | — |
| `fullWidth` | boolean | 否 | true | — |
| `tabs` | integer | 否 | 4 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 清理结果 |
| `stats` | string | 统计 |

**示例请求**

```http
POST /api/v1/text/text-trim-spaces
Content-Type: application/json

{}
```

### 空行删除 `POST /api/v1/text/text-remove-blank-lines`

删除空白行，或将连续空行压缩为一行

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `第一行<br><br><br>第二行<br>   <br>第三行` | — |
| `mode` | string | 否 | `remove` | remove / collapse / placeholder |
| `placeholder` | string | 否 | `---` | — |
| `whitespaceOnly` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 处理结果 |
| `stats` | string | 统计 |

**示例请求**

```http
POST /api/v1/text/text-remove-blank-lines
Content-Type: application/json

{}
```

### 换行符转换 `POST /api/v1/text/text-newline-convert`

LF / CRLF / CR 换行符互转并统计

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `第一行<br>第二行<br>第三行` | — |
| `target` | string | 否 | `LF` | LF / CRLF / CR |
| `trimEnd` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 转换结果 |
| `escaped` | string | 转义预览 |
| `stats` | object<string, string> | 统计 |

**示例请求**

```http
POST /api/v1/text/text-newline-convert
Content-Type: application/json

{}
```

### 文本对比 `POST /api/v1/text/text-diff`

Diff 差异对比，支持按行/词/字符三种粒度

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `left` | string | 是 | `第一行<br>第二行<br>第三行` | — |
| `right` | string | 是 | `第一行<br>第二行（已修改）<br>第三行<br>第四行` | — |
| `granularity` | string | 否 | `line` | line / word / char |
| `ignoreCase` | boolean | 否 | false | — |
| `ignoreWhitespace` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 差异概要 |
| `html` | string（已转义的 HTML） | 差异视图 |
| `unified` | string | 统一差异文本 |

**示例请求**

```http
POST /api/v1/text/text-diff
Content-Type: application/json

{}
```

### 文本合并 `POST /api/v1/text/text-merge`

把多段文本按分隔符或规则合并为一段

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `left` | string | 是 | `张三<br>李四<br>王五` | — |
| `right` | string | 是 | `研发部<br>市场部<br>财务部` | — |
| `mode` | string | 否 | `zip` | zip / concat / interleave |
| `separator` | string | 否 | ` - ` | — |
| `dedupe` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 合并结果 |
| `stats` | string | 统计 |

**示例请求**

```http
POST /api/v1/text/text-merge
Content-Type: application/json

{}
```

### 文本拆分 `POST /api/v1/text/text-split`

按分隔符、正则或固定长度把文本拆成多段

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `a,b,c;d\|e f` | — |
| `mode` | string | 否 | `delimiter` | delimiter / regex / length / line |
| `delimiter` | string | 否 | `,` | — |
| `pattern` | string | 否 | `[,;\|\s]+` | — |
| `length` | integer | 否 | 10 | — |
| `removeEmpty` | boolean | 否 | true | — |
| `outputFormat` | string | 否 | `lines` | lines / json / numbered |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 拆分结果 |
| `stats` | string | 统计 |

**示例请求**

```http
POST /api/v1/text/text-split
Content-Type: application/json

{}
```

### 中文简繁转换 `POST /api/v1/text/chinese-simplified-traditional`

简体与繁体中文互转，支持地区用词差异

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `云计算与人工智能正在改变软件开发的方式。` | — |
| `direction` | string | 否 | `s2t` | s2t / t2s / s2tw / s2hk |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 转换结果 |
| `stats` | string | 统计 |

**示例请求**

```http
POST /api/v1/text/chinese-simplified-traditional
Content-Type: application/json

{}
```

### 拼音转换 `POST /api/v1/text/pinyin-convert`

中文转拼音，支持声调样式、首字母与多音字

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `云工具集，重庆银行行长` | — |
| `toneType` | string | 否 | `symbol` | symbol / num / none |
| `outputMode` | string | 否 | `full` | full / first / surname |
| `separator` | string | 否 | ` ` | — |
| `keepNonZh` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 拼音结果 |
| `detail` | object[] | 逐字对照（列：`char`, `pinyin`, `first`） |

**示例请求**

```http
POST /api/v1/text/pinyin-convert
Content-Type: application/json

{
  "input": "重庆银行行长"
}
```

### 中文字符统计 `POST /api/v1/text/chinese-char-stats`

统计汉字、标点、英文、数字与空白字符分布

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `云工具集 CloudTools 2026，共 130 个工具！` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `stats` | object<string, string> | 分类统计 |
| `chart` | { value: number, label?: string } | 占比 |
| `top` | object[] | 高频汉字（前 20）（列：`char`, `count`, `percent`） |

**示例请求**

```http
POST /api/v1/text/chinese-char-stats
Content-Type: application/json

{}
```

### HTML 转纯文本 `POST /api/v1/text/html-to-text`

去除 HTML 标签，保留可读文本与结构

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `<div><h1>标题</h1><p>段落 <b>加粗</b> 与 <a href="https://example.com">链接</a></p><ul><li>项目一</li><li>项目二</li></ul></div>` | — |
| `keepLinks` | boolean | 否 | true | — |
| `keepLineBreaks` | boolean | 否 | true | — |
| `decodeEntities` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 纯文本 |
| `stats` | object<string, string> | 统计 |

**示例请求**

```http
POST /api/v1/text/html-to-text
Content-Type: application/json

{}
```

### Markdown 转 HTML `POST /api/v1/text/markdown-to-html`

把 Markdown 源码转换为 HTML 代码

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `# 标题<br><br>- 列表项 1<br>- 列表项 2<br><br>**加粗** 与 `代码`` | — |
| `breaks` | boolean | 否 | false | — |
| `wrap` | boolean | 否 | false | — |
| `inline` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | HTML 代码 |
| `preview` | string（已转义的 HTML） | 渲染预览 |

**示例请求**

```http
POST /api/v1/text/markdown-to-html
Content-Type: application/json

{}
```

### 字符串转 JSON `POST /api/v1/text/string-to-json`

文本与 JSON 字符串互转，支持逐行转数组与 CSV 转对象数组

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `escape` | escape / unescape / array / csv |
| `input` | string | 是 | `第一行<br>第二行` | — |
| `csvHeader` | boolean | 否 | true | — |
| `indent` | integer | 否 | 2 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `stats` | string | 统计 |

**示例请求**

```http
POST /api/v1/text/string-to-json
Content-Type: application/json

{
  "mode": "escape",
  "input": "he said \"hi\"\n换行"
}
```

## 7. 时间日期（datetime）

### 时间戳转日期 `POST /api/v1/datetime/timestamp-to-date`

Unix Timestamp 转日期，支持秒/毫秒/微秒/纳秒与任意时区

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `timestamp` | string | 否 | 空字符串 | — |
| `unit` | string | 否 | `auto` | auto / s / ms / us / ns |
| `zone` | string | 否 | `local` | local / Asia/Shanghai / Asia/Taipei / Asia/Hong_Kong / Asia/Tokyo / Asia/Seoul / Asia/Bangkok / Asia/Singapore / Asia/Kolkata / Asia/Dubai / UTC / Europe/London / Europe/Paris / Europe/Athens / Europe/Moscow / Europe/Istanbul / America/New_York / America/Chicago / America/Denver / America/Los_Angeles / America/Sao_Paulo / Australia/Sydney / Pacific/Auckland / Pacific/Honolulu / America/Anchorage / Africa/Cairo / Africa/Nairobi / America/Toronto / America/Mexico_City |
| `format` | string | 否 | `YYYY-MM-DD HH:mm:ss` | YYYY-MM-DD HH:mm:ss / YYYY/MM/DD HH:mm:ss / YYYY-MM-DD / YYYY年MM月DD日 / HH:mm:ss / YYYY-MM-DDTHH:mm:ssZ / ddd, DD MMM YYYY HH:mm:ss ZZ / X / x / YYYYMMDDHHmmss / YYYY-DDD wo / custom |
| `customFormat` | string | 否 | `YYYY年MM月DD日 HH:mm` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 转换结果 |
| `detail` | object<string, string> | 各种格式 |

**示例请求**

```http
POST /api/v1/datetime/timestamp-to-date
Content-Type: application/json

{
  "timestamp": "1794899400",
  "unit": "s"
}
```

### 日期转时间戳 `POST /api/v1/datetime/date-to-timestamp`

日期转 Unix Timestamp，可指定该日期所属时区

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `date` | string | 否 | 空字符串 | — |
| `zone` | string | 否 | `local` | local / Asia/Shanghai / Asia/Taipei / Asia/Hong_Kong / Asia/Tokyo / Asia/Seoul / Asia/Bangkok / Asia/Singapore / Asia/Kolkata / Asia/Dubai / UTC / Europe/London / Europe/Paris / Europe/Athens / Europe/Moscow / Europe/Istanbul / America/New_York / America/Chicago / America/Denver / America/Los_Angeles / America/Sao_Paulo / Australia/Sydney / Pacific/Auckland / Pacific/Honolulu / America/Anchorage / Africa/Cairo / Africa/Nairobi / America/Toronto / America/Mexico_City |
| `textMode` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `seconds` | string | Unix 秒 |
| `milliseconds` | string | Unix 毫秒 |
| `detail` | object<string, string> | 详情 |

**示例请求**

```http
POST /api/v1/datetime/date-to-timestamp
Content-Type: application/json

{
  "textMode": "2026-11-15 09:30:00",
  "zone": "local"
}
```

### 当前时间戳 `GET /api/v1/datetime/current-timestamp`　✅ 已实现

实时显示当前 Unix 时间戳与各种时间表示形式

> 返回服务器时间与本地时间差异，便于校时

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |

### 时间格式转换 `POST /api/v1/datetime/time-format-convert`

多种日期格式互转，一次输出全部常见格式

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `2026-11-15 09:30:00` | — |
| `sourceFormat` | string | 否 | `auto` | auto / YYYY-MM-DD HH:mm:ss / YYYY/MM/DD HH:mm:ss / YYYY-MM-DD / YYYY年MM月DD日 / HH:mm:ss / YYYY-MM-DDTHH:mm:ssZ / ddd, DD MMM YYYY HH:mm:ss ZZ / X / x / YYYYMMDDHHmmss / YYYY-DDD wo / custom |
| `customSource` | string | 否 | 空字符串 | — |
| `targetFormat` | string | 否 | `YYYY/MM/DD HH:mm:ss` | YYYY-MM-DD HH:mm:ss / YYYY/MM/DD HH:mm:ss / YYYY-MM-DD / YYYY年MM月DD日 / HH:mm:ss / YYYY-MM-DDTHH:mm:ssZ / ddd, DD MMM YYYY HH:mm:ss ZZ / X / x / YYYYMMDDHHmmss / YYYY-DDD wo / custom |
| `customTarget` | string | 否 | 空字符串 | — |
| `zone` | string | 否 | `local` | local / Asia/Shanghai / Asia/Taipei / Asia/Hong_Kong / Asia/Tokyo / Asia/Seoul / Asia/Bangkok / Asia/Singapore / Asia/Kolkata / Asia/Dubai / UTC / Europe/London / Europe/Paris / Europe/Athens / Europe/Moscow / Europe/Istanbul / America/New_York / America/Chicago / America/Denver / America/Los_Angeles / America/Sao_Paulo / Australia/Sydney / Pacific/Auckland / Pacific/Honolulu / America/Anchorage / Africa/Cairo / Africa/Nairobi / America/Toronto / America/Mexico_City |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 转换结果 |
| `all` | object<string, string> | 全部格式 |

**示例请求**

```http
POST /api/v1/datetime/time-format-convert
Content-Type: application/json

{
  "input": "2026-11-15T09:30:00+08:00",
  "targetFormat": "YYYY年MM月DD日 HH:mm:ss"
}
```

### 日期计算器 `POST /api/v1/datetime/date-calculator`

日期加减天数、月数、年数，可跳过周末

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `base` | string | 否 | 空字符串 | — |
| `operation` | string | 否 | `add` | add / subtract |
| `amount` | integer | 否 | 7 | — |
| `unit` | string | 否 | `day` | year / month / week / day / hour / minute / workday |
| `excludeHoliday` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 计算结果 |
| `detail` | object<string, string> | 详情 |

**示例请求**

```http
POST /api/v1/datetime/date-calculator
Content-Type: application/json

{
  "operation": "add",
  "amount": 7,
  "unit": "day"
}
```

### 日期间隔计算 `POST /api/v1/datetime/date-diff`

计算两个日期相差多少天、周、月与年

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `start` | string | 否 | `2026-01-01` | — |
| `end` | string | 否 | 空字符串 | — |
| `includeEnd` | boolean | 否 | true | — |
| `onlyWorkday` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `days` | string | 相差天数 |
| `detail` | object<string, string> | 多维度间隔 |
| `breakdown` | string | 年月日拆分 |

**示例请求**

```http
POST /api/v1/datetime/date-diff
Content-Type: application/json

{
  "start": "2026-01-01"
}
```

### 工作日计算 `POST /api/v1/datetime/workday-calculator`

排除周末与法定节假日，统计区间工作日或推算第 N 个工作日

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `count` | count / offset |
| `start` | string | 否 | `2026-01-01` | — |
| `end` | string | 否 | `2026-01-31` | — |
| `base` | string | 否 | 空字符串 | — |
| `days` | integer | 否 | 10 | — |
| `excludeHoliday` | boolean | 否 | true | — |
| `excludeSaturday` | boolean | 否 | true | — |
| `excludeSunday` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `detail` | object<string, string> | 明细 |

**示例请求**

```http
POST /api/v1/datetime/workday-calculator
Content-Type: application/json

{
  "mode": "count",
  "start": "2026-01-01",
  "end": "2026-01-31"
}
```

### 倒计时 `POST /api/v1/datetime/countdown`

指定日期倒计时，实时显示剩余天时分秒与进度

> 请求体 { target, start }，返回服务端计算的剩余时长

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `target` | string | 否 | 空字符串 | — |
| `start` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `remaining` | string | 剩余时长 |

### 时区转换 `POST /api/v1/datetime/timezone-convert`

把一个时刻转换到多个时区，显示各地时间与偏移

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `datetime` | string | 否 | 空字符串 | — |
| `fromZone` | string | 否 | `Asia/Shanghai` | local / Asia/Shanghai / Asia/Taipei / Asia/Hong_Kong / Asia/Tokyo / Asia/Seoul / Asia/Bangkok / Asia/Singapore / Asia/Kolkata / Asia/Dubai / UTC / Europe/London / Europe/Paris / Europe/Athens / Europe/Moscow / Europe/Istanbul / America/New_York / America/Chicago / America/Denver / America/Los_Angeles / America/Sao_Paulo / Australia/Sydney / Pacific/Auckland / Pacific/Honolulu / America/Anchorage / Africa/Cairo / Africa/Nairobi / America/Toronto / America/Mexico_City |
| `toZones` | string[] | 否 | ["UTC","America/New_York","Europe/London","Asia/Tokyo"] | Asia/Shanghai / Asia/Taipei / Asia/Hong_Kong / Asia/Tokyo / Asia/Seoul / Asia/Bangkok / Asia/Singapore / Asia/Kolkata / Asia/Dubai / UTC / Europe/London / Europe/Paris / Europe/Athens / Europe/Moscow / Europe/Istanbul / America/New_York / America/Chicago / America/Denver / America/Los_Angeles / America/Sao_Paulo / Australia/Sydney / Pacific/Auckland / Pacific/Honolulu / America/Anchorage / Africa/Cairo / Africa/Nairobi / America/Toronto / America/Mexico_City |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `table` | object[] | 各地时间（列：`zone`, `offset`, `time`, `weekday`, `diff`） |
| `utc` | string | UTC 时间 |

**示例请求**

```http
POST /api/v1/datetime/timezone-convert
Content-Type: application/json

{}
```

### Unix 时间转换 `POST /api/v1/datetime/unix-time-convert`

秒、毫秒、微秒、纳秒之间的单位换算

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `1794899400` | — |
| `from` | string | 否 | `s` | s / ms / us / ns |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | object<string, string> | 各单位数值 |
| `readable` | string | 可读时间 |

**示例请求**

```http
POST /api/v1/datetime/unix-time-convert
Content-Type: application/json

{
  "input": "1794899400",
  "from": "s"
}
```

### Cron 表达式生成 `POST /api/v1/datetime/cron-generator`

可视化生成 Cron 表达式，并预览含义与未来触发时间

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `daily` | minutely / hourly / daily / weekly / monthly / yearly / interval |
| `minute` | integer | 否 | 0 | — |
| `hour` | integer | 否 | 9 | — |
| `intervalValue` | integer | 否 | 5 | — |
| `intervalUnit` | string | 否 | `minute` | minute / hour / day |
| `weekdays` | string[] | 否 | ["1","2","3","4","5"] | 1 / 2 / 3 / 4 / 5 / 6 / 0 |
| `monthDay` | integer | 否 | 1 | — |
| `month` | integer | 否 | 1 | — |
| `withSeconds` | boolean | 否 | false | — |
| `runs` | integer | 否 | 5 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `expression` | string | Cron 表达式 |
| `description` | string | 含义 |
| `fields` | object<string, string> | 字段拆解 |
| `nextRuns` | string[] | 未来触发时间 |

**示例请求**

```http
POST /api/v1/datetime/cron-generator
Content-Type: application/json

{
  "mode": "daily",
  "hour": 9,
  "minute": 0
}
```

### 年龄计算器 `POST /api/v1/datetime/age-calculator`

根据生日计算周岁、虚岁、月数与下次生日倒计时

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `birthday` | string | 是 | `1995-06-15` | — |
| `reference` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `age` | string | 周岁 |
| `detail` | object<string, string> | 详细信息 |

**示例请求**

```http
POST /api/v1/datetime/age-calculator
Content-Type: application/json

{
  "birthday": "1995-06-15"
}
```

### 星座生肖查询 `POST /api/v1/datetime/zodiac-lookup`

根据生日查询星座、生肖与日期信息

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `birthday` | string | 是 | `1995-06-15` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `zodiac` | string | 星座 |
| `detail` | object<string, string> | 详细信息 |

**示例请求**

```http
POST /api/v1/datetime/zodiac-lookup
Content-Type: application/json

{
  "birthday": "1995-06-15"
}
```

### 节假日查询 `GET /api/v1/datetime/holiday-lookup`　✅ 已实现

查询中国法定节假日与调休安排，判断某天是否放假

> year 为空时返回当年；后端可由 SQLite 提供权威放假安排

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `year` | integer | 否 | 2026 | — |
| `keyword` | string | 否 | 空字符串 | — |
| `onlyStatutory` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `table` | object[] | 节假日安排（列：`date`, `weekday`, `name`, `type`, `distance`） |
| `summary` | object<string, string> | 统计 |

**示例请求**

```http
GET /api/v1/datetime/holiday-lookup
```

## 8. 加密哈希（crypto）

### Base32 编解码 `POST /api/v1/crypto/base32-codec`

RFC 4648 Base32 编码与解码，常用于 DNSSEC 与 TOTP

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `noPadding` | boolean | 否 | false | — |
| `lowerCase` | boolean | 否 | false | — |
| `input` | string | 是 | `CloudTools 云工具集` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `info` | object<string, string> | 信息 |

**示例请求**

```http
POST /api/v1/crypto/base32-codec
Content-Type: application/json

{
  "mode": "encode",
  "input": "CloudTools"
}
```

### Base58 编解码 `POST /api/v1/crypto/base58-codec`

比特币字母表 Base58 编解码，去除易混淆字符

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `input` | string | 是 | `Hello CloudTools` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `info` | object<string, string> | 信息 |

**示例请求**

```http
POST /api/v1/crypto/base58-codec
Content-Type: application/json

{
  "mode": "encode",
  "input": "Hello CloudTools"
}
```

### Base64 编解码 `POST /api/v1/crypto/base64-codec`

Base64 双向编解码，支持 URL 安全与十六进制输出

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `urlSafe` | boolean | 否 | false | — |
| `showHex` | boolean | 否 | false | — |
| `input` | string | 是 | `云工具集 CloudTools` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `hex` | string | 十六进制 |
| `info` | object<string, string> | 信息 |

**示例请求**

```http
POST /api/v1/crypto/base64-codec
Content-Type: application/json

{
  "mode": "encode"
}
```

### Hex 编解码 `POST /api/v1/crypto/hex-codec`

文本与十六进制字符串互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `upper` | boolean | 否 | false | — |
| `separator` | string | 否 | 空字符串 | — |
| `input` | string | 是 | `CloudTools` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `info` | object<string, string> | 信息 |

**示例请求**

```http
POST /api/v1/crypto/hex-codec
Content-Type: application/json

{
  "mode": "encode"
}
```

### URL 编解码 `POST /api/v1/crypto/url-codec`

URL Encoding 双向转换，支持组件、整段 URL 与表单三种模式

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `variant` | string | 否 | `component` | component / uri / form |
| `input` | string | 是 | `https://example.com/s?q=云工具集&page=2` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `info` | object<string, string> | 信息 |

**示例请求**

```http
POST /api/v1/crypto/url-codec
Content-Type: application/json

{
  "mode": "encode"
}
```

### HTML 实体转换 `POST /api/v1/crypto/html-entity-convert`

HTML 实体与字符双向转换，覆盖常用命名实体与数字实体

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `style` | string | 否 | `named` | named / hex / decimal |
| `input` | string | 是 | `<p>“云工具集” &copy; 2026</p>` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `preview` | string（已转义的 HTML） | 渲染预览 |
| `info` | object<string, string> | 信息 |

**示例请求**

```http
POST /api/v1/crypto/html-entity-convert
Content-Type: application/json

{
  "mode": "encode"
}
```

### Unicode 编解码 `POST /api/v1/crypto/unicode-codec`

Unicode 转义序列双向转换，支持 \u、\x 与 HTML 实体

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encode` | encode / decode |
| `style` | string | 否 | `backslashU` | backslashU / backslashX / htmlHex / codePoint |
| `nonAsciiOnly` | boolean | 否 | true | — |
| `input` | string | 是 | `云工具集 CloudTools` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `info` | object<string, string> | 信息 |

**示例请求**

```http
POST /api/v1/crypto/unicode-codec
Content-Type: application/json

{
  "mode": "encode"
}
```

### UTF-8 编码转换 `POST /api/v1/crypto/utf8-convert`

查看文本的 UTF-8 字节序列、码点与 BOM 处理

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `云A😀` | — |
| `outputFormat` | string | 否 | `table` | table / hex / base64 |
| `withBom` | boolean | 否 | false | — |
| `stripBom` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `table` | object[] | 字符明细（列：`char`, `codePoint`, `bytes`, `length`, `name`） |
| `info` | object<string, string> | 统计 |

**示例请求**

```http
POST /api/v1/crypto/utf8-convert
Content-Type: application/json

{}
```

### AES 加解密 `POST /api/v1/crypto/aes-codec`

AES 对称加解密，口令派生密钥，支持 CBC/CFB/OFB/CTR/ECB

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encrypt` | encrypt / decrypt |
| `cipherMode` | string | 否 | `CBC` | CBC / CFB / OFB / CTR / ECB |
| `input` | string | 是 | `云工具集 AES 演示数据` | — |
| `passphrase` | string | 是 | `cloud-tools-passphrase` | 通过 EvpKDF（MD5）派生 256 位密钥与 128 位 IV |
| `outputFormat` | string | 否 | `base64` | base64 / hex |
| `iterations` | integer | 否 | 1 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `info` | object<string, string> | 算法信息 |

**示例请求**

```http
POST /api/v1/crypto/aes-codec
Content-Type: application/json

{
  "mode": "encrypt"
}
```

### DES 加解密 `POST /api/v1/crypto/des-codec`

DES / 3DES 加解密，仅用于兼容旧系统

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `encrypt` | encrypt / decrypt |
| `algorithm` | string | 否 | `TripleDES` | DES / TripleDES |
| `input` | string | 是 | `legacy system data` | — |
| `passphrase` | string | 是 | `legacy-key` | — |
| `cipherMode` | string | 否 | `CBC` | CBC / ECB |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `output` | string | 结果 |
| `info` | object<string, string> | 算法信息 |

**示例请求**

```http
POST /api/v1/crypto/des-codec
Content-Type: application/json

{
  "algorithm": "TripleDES",
  "mode": "encrypt"
}
```

### RSA 密钥生成 `POST /api/v1/crypto/rsa-keygen`　✅ 已实现

生成 RSA 公钥/私钥（PEM 与 JWK），支持加密与签名两种用途

> 生产环境建议由后端生成并安全存储私钥

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `modulusLength` | integer | 否 | 2048 | — |
| `usage` | string | 否 | `encrypt` | encrypt / sign |
| `hash` | string | 否 | `SHA-256` | SHA-256 / SHA-384 / SHA-512 |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `publicKey` | string | 公钥（PEM） |
| `privateKey` | string | 私钥（PEM） |
| `jwk` | string | 公钥 JWK |
| `info` | object<string, string> | 密钥信息 |

**示例请求**

```http
POST /api/v1/crypto/rsa-keygen
Content-Type: application/json

{
  "modulusLength": 2048,
  "usage": "encrypt"
}
```

### SHA256 哈希 `POST /api/v1/crypto/sha256-hash`

SHA-256 摘要，支持加盐与 PBKDF2 多轮迭代

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `CloudTools` | — |
| `salt` | string | 否 | 空字符串 | — |
| `iterations` | integer | 否 | 1 | — |
| `upper` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `hex` | string | SHA-256（Hex） |
| `base64` | string | SHA-256（Base64） |
| `info` | object<string, string> | 计算信息 |

**示例请求**

```http
POST /api/v1/crypto/sha256-hash
Content-Type: application/json

{}
```

### SHA512 哈希 `POST /api/v1/crypto/sha512-hash`

SHA-512 摘要，支持加盐与 PBKDF2 多轮迭代

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `CloudTools` | — |
| `salt` | string | 否 | 空字符串 | — |
| `iterations` | integer | 否 | 1 | — |
| `truncate` | integer | 否 | 0 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `hex` | string | SHA-512（Hex） |
| `base64` | string | SHA-512（Base64） |
| `info` | object<string, string> | 计算信息 |

**示例请求**

```http
POST /api/v1/crypto/sha512-hash
Content-Type: application/json

{}
```

### HMAC 签名 `POST /api/v1/crypto/hmac-signature`

HMAC 消息认证码，支持多种摘要与密钥格式

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `userId=1001&ts=1794899400&nonce=abc123` | — |
| `secret` | string | 是 | `cloud-tools-secret` | — |
| `secretFormat` | string | 否 | `utf8` | utf8 / hex / base64 |
| `algorithm` | string | 否 | `SHA-256` | SHA-1 / SHA-256 / SHA-384 / SHA-512 |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `hex` | string | 签名（Hex） |
| `base64` | string | 签名（Base64） |
| `usage` | object<string, string> | 常见用法 |

**示例请求**

```http
POST /api/v1/crypto/hmac-signature
Content-Type: application/json

{}
```

### bcrypt 哈希 `POST /api/v1/crypto/bcrypt-hash`

bcrypt 口令哈希演示与校验（本地计算，勿用于生产口令存储演示以外的用途）

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `hash` | hash / verify |
| `rounds` | number | 否 | 10 | — |
| `count` | integer | 否 | 1 | — |
| `password` | string | 是 | `P@ssw0rd-2026` | — |
| `hash` | string | 否 | 空字符串 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | bcrypt 哈希 |
| `matched` | string[] | 校验结果 |
| `info` | object<string, string> | 说明 |

**示例请求**

```http
POST /api/v1/crypto/bcrypt-hash
Content-Type: application/json

{
  "mode": "hash",
  "rounds": 10
}
```

## 9. 网络工具（network）

### IP 地址查询 `GET /api/v1/network/ip-lookup`　✅ 已实现

IP 基础信息：类型、分类、进制表示，可选联网查询归属地

> 后端返回归属地、ASN 与运营商信息

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `ip` | string | 是 | `192.168.1.100` | — |
| `remote` | boolean | 否 | true | — |
| `self` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `address` | string | IP |
| `info` | object<string, string> | 本地分析 |
| `geo` | object<string, string> | 归属地信息 |

**示例请求**

```http
GET /api/v1/network/ip-lookup?ip=192.168.1.100&remote=false
```

### IPv4 转换 `POST /api/v1/network/ipv4-convert`

IPv4 在点分十进制、整数、十六进制、二进制之间互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `dotted` | dotted / int / hex / binary |
| `input` | string | 是 | `192.168.0.1` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | object<string, string> | 各种表示 |
| `info` | object<string, string> | 地址分析 |

**示例请求**

```http
POST /api/v1/network/ipv4-convert
Content-Type: application/json

{
  "mode": "dotted",
  "input": "192.168.0.1"
}
```

### IPv6 查询 `GET /api/v1/network/ipv6-lookup`　✅ 已实现

IPv6 地址展开、压缩、类型判断与反向解析域名

> 后端可补充 PTR 与归属地信息

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `input` | string | 是 | `2001:db8::1` | — |
| `prefix` | integer | 否 | 64 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | object<string, string> | 地址表示 |
| `groups` | object[] | 分组明细（列：`index`, `hex`, `binary`, `decimal`） |
| `info` | object<string, string> | 分析 |

**示例请求**

```http
GET /api/v1/network/ipv6-lookup?input=2001%3Adb8%3A%3A1
```

### DNS 查询 `GET /api/v1/network/dns-lookup`　✅ 已实现

查询 A、AAAA、MX、TXT、NS、SOA 等记录（浏览器直连 DoH）

> 后端使用系统解析器，可查询内网域名

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `domain` | string | 是 | `example.com` | — |
| `types` | string[] | 否 | ["A","AAAA","MX","TXT","NS"] | A / AAAA / CNAME / MX / TXT / NS / SOA / PTR / CAA / SRV |
| `provider` | string | 否 | `google` | google / cloudflare / aliyun |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `table` | object[] | 解析结果（列：`type`, `name`, `ttl`, `data`） |
| `status` | object<string, string> | 查询状态 |

**示例请求**

```http
GET /api/v1/network/dns-lookup?domain=example.com
```

### 域名解析查询 `GET /api/v1/network/domain-resolve`　✅ 已实现

查询域名最终解析到的 IP 与 CNAME 链

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `domain` | string | 是 | `www.wikipedia.org` | — |
| `provider` | string | 否 | `google` | google / cloudflare / aliyun |
| `ipv6` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `ips` | string[] | 解析到的 IP |
| `chain` | string[] | CNAME 链 |
| `detail` | object<string, string> | 详情 |

**示例请求**

```http
GET /api/v1/network/domain-resolve
```

### Whois 查询 `GET /api/v1/network/whois-lookup`　✅ 已实现

通过 RDAP 查询域名注册信息（注册商、时间、状态、NS）

> 后端使用 43 端口 Whois，可查询 RDAP 未覆盖的 TLD

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `domain` | string | 是 | `example.com` | — |
| `raw` | boolean | 否 | false | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `info` | object<string, string> | 注册信息 |
| `events` | object[] | 时间线（列：`action`, `date`） |
| `rawJson` | string | 原始数据 |

**示例请求**

```http
GET /api/v1/network/whois-lookup
```

### Ping 测试 `POST /api/v1/network/ping-test`　✅ 已实现

通过 HTTP 探测目标可达性与往返延迟（浏览器无法发送 ICMP）

> 后端使用真实 ICMP，返回 TTL 与丢包率

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `target` | string | 是 | `https://www.baidu.com` | — |
| `count` | integer | 否 | 5 | — |
| `interval` | integer | 否 | 500 | — |
| `timeout` | integer | 否 | 3000 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 统计 |
| `table` | object[] | 探测明细（列：`seq`, `status`, `ms`, `time`） |
| `note` | string | 说明 |

**示例请求**

```http
POST /api/v1/network/ping-test
Content-Type: application/json

{}
```

### HTTP Header 查询 `GET /api/v1/network/http-header-lookup`　✅ 已实现

发起真实请求查看可读取的响应头、状态码与耗时

> 后端代理请求，返回完整响应头与重定向链

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `url` | string | 是 | `https://httpbin.org/get` | — |
| `method` | string | 否 | `GET` | GET / HEAD |
| `headers` | string | 否 | `Accept: application/json` | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 响应概要 |
| `table` | object[] | 可读响应头（列：`name`, `value`） |
| `note` | string | 说明 |

**示例请求**

```http
GET /api/v1/network/http-header-lookup?url=https%3A%2F%2Fhttpbin.org%2Fget
```

### User-Agent 解析 `POST /api/v1/network/user-agent-parse`　✅ 已实现

解析 UA 字符串，识别浏览器、内核、操作系统与设备类型

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `ua` | string | 是 | 空字符串 | — |
| `useCurrent` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 识别结果 |
| `raw` | string | 原始 UA |

**示例请求**

```http
POST /api/v1/network/user-agent-parse
Content-Type: application/json

{
  "useCurrent": false,
  "ua": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
}
```

### MAC 地址查询 `GET /api/v1/network/mac-address-lookup`　✅ 已实现

MAC 地址格式校验与转换，识别厂商前缀与地址属性

> 后端持有完整 IEEE OUI 库，可返回准确厂商

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `mode` | string | 否 | `lookup` | lookup / generate |
| `style` | string | 否 | `colon` | colon / dash / dot / plain / lower |
| `input` | string | 否 | `00:0C:29:1A:2B:3C` | — |
| `locallyAdministered` | boolean | 否 | false | — |
| `multicast` | boolean | 否 | false | — |
| `count` | integer | 否 | 5 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `list` | string[] | MAC 地址 |
| `info` | object<string, string> | 地址信息 |

**示例请求**

```http
GET /api/v1/network/mac-address-lookup?mode=lookup&input=00%3A0C%3A29%3A1A%3A2B%3A3C
```

### 子网掩码计算 `POST /api/v1/network/subnet-calculator`

CIDR 子网计算：网络地址、广播地址、可用主机与子网划分

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `cidr` | string | 是 | `192.168.1.0/24` | — |
| `split` | integer | 否 | 0 | 0 表示不划分 |
| `hosts` | integer | 否 | 0 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `info` | object<string, string> | 子网信息 |
| `table` | object[] | 子网划分（列：`index`, `cidr`, `range`, `hosts`） |

**示例请求**

```http
POST /api/v1/network/subnet-calculator
Content-Type: application/json

{
  "cidr": "192.168.1.0/24"
}
```

### 端口查询 `GET /api/v1/network/port-lookup`　✅ 已实现

常见端口用途查询，支持按端口号、服务名或关键词搜索

> 后端持有完整 IANA 端口注册表

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `keyword` | string | 否 | 空字符串 | — |
| `range` | string | 否 | `all` | all / well / registered / dynamic |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `table` | object[] | 端口列表（列：`port`, `protocol`, `service`, `category`, `description`） |
| `stats` | string | 统计 |

**示例请求**

```http
GET /api/v1/network/port-lookup?keyword=443
```

### SSL 证书检查 `GET /api/v1/network/ssl-cert-check`　✅ 已实现

检查站点 HTTPS 可达性；证书颁发者、有效期等明细由后端读取

> 后端使用 OpenSSL 读取证书链、SAN、有效期与协议版本

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `url` | string | 是 | `https://www.mozilla.org` | — |
| `timeout` | integer | 否 | 5000 | — |
| `probe` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 检查概要 |
| `checklist` | object[] | 检查项（列：`item`, `result`, `note`） |
| `note` | string | 说明 |

**示例请求**

```http
GET /api/v1/network/ssl-cert-check
```

## 10. 计算器（calc）

### 基础计算器 `POST /api/v1/calc/basic-calculator`

支持四则运算、括号、百分比与历史记录的计算器

> 后端需实现安全的表达式解析，禁止直接 eval

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `expression` | string | 是 | `(128+256)*3/4` | — |
| `angle` | string | 否 | `deg` | deg / rad |
| `precision` | integer | 否 | 10 | — |
| `mode` | string | 否 | `basic` | basic / scientific |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 结果 |
| `detail` | object<string, string> | 详情 |

**示例请求**

```http
POST /api/v1/calc/basic-calculator
Content-Type: application/json

{
  "expression": "(128+256)*3/4"
}
```

### 科学计算器 `POST /api/v1/calc/scientific-calculator`

三角、对数、指数、阶乘、最大公约数等科学函数计算

> 与基础计算器共用表达式解析实现

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `expression` | string | 是 | `sin(30)+cos(60)` | — |
| `angle` | string | 否 | `deg` | deg / rad |
| `precision` | integer | 否 | 12 | — |
| `mode` | string | 否 | `scientific` | basic / scientific |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 结果 |
| `detail` | object<string, string> | 详情 |

**示例请求**

```http
POST /api/v1/calc/scientific-calculator
Content-Type: application/json

{
  "expression": "sin(30)+cos(60)"
}
```

### BMI 计算 `POST /api/v1/calc/bmi-calculator`

身体质量指数、健康体重范围与体脂率估算

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `height` | number | 是 | 170 | — |
| `weight` | number | 是 | 65 | — |
| `age` | integer | 否 | 30 | — |
| `gender` | string | 否 | `male` | male / female |
| `waist` | number | 否 | 0 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `bmi` | string | BMI |
| `meter` | { value: number, label?: string } | BMI 区间 |
| `info` | object<string, string> | 评估详情 |

**示例请求**

```http
POST /api/v1/calc/bmi-calculator
Content-Type: application/json

{
  "height": 170,
  "weight": 65
}
```

### 房贷计算 `POST /api/v1/calc/mortgage-calculator`

等额本息 / 等额本金月供、总利息与还款明细

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `amount` | number | 是 | 1000000 | — |
| `rate` | number | 是 | 3.6 | — |
| `years` | number | 是 | 30 | — |
| `method` | string | 否 | `equal-installment` | equal-installment / equal-principal |
| `periods` | integer | 否 | 12 | 展示前 N 期还款明细 |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 还款概要 |
| `table` | object[] | 还款明细（列：`period`, `payment`, `principal`, `interest`, `remaining`） |
| `compare` | object[] | 两种方式对比（列：`item`, `installment`, `principal`） |

**示例请求**

```http
POST /api/v1/calc/mortgage-calculator
Content-Type: application/json

{
  "amount": 1000000,
  "rate": 3.6,
  "years": 30
}
```

### 利息计算 `POST /api/v1/calc/interest-calculator`

单利 / 复利本息合计、有效年利率与逐年明细

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `principal` | number | 是 | 100000 | — |
| `rate` | number | 是 | 3 | — |
| `years` | number | 是 | 3 | — |
| `mode` | string | 否 | `compound` | simple / compound |
| `frequency` | string | 否 | `year` | year / half / quarter / month / day / continuous |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 计算结果 |
| `table` | object[] | 逐年明细（列：`year`, `begin`, `interest`, `end`, `total`） |

**示例请求**

```http
POST /api/v1/calc/interest-calculator
Content-Type: application/json

{
  "mode": "simple",
  "principal": 100000,
  "rate": 3,
  "years": 3
}
```

### 个人所得税计算 `POST /api/v1/calc/tax-calculator`　✅ 已实现

工资薪金个税、年终奖计税与到手收入测算

> 税率表由后端配置，便于政策调整

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `salary` | number | 是 | 20000 | — |
| `insurance` | number | 否 | 2000 | — |
| `special` | number | 否 | 2000 | 子女教育、房贷利息、赡养老人等合计 |
| `bonus` | number | 否 | 0 | — |
| `bonusSeparate` | boolean | 否 | true | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 计算结果 |
| `bonusDetail` | object<string, string> | 年终奖计税 |
| `brackets` | object[] | 税率表（列：`range`, `monthly`, `rate`, `deduction`） |

**示例请求**

```http
POST /api/v1/calc/tax-calculator
Content-Type: application/json

{
  "salary": 20000,
  "insurance": 2000,
  "special": 2000,
  "bonus": 0
}
```

### 折扣计算 `POST /api/v1/calc/discount-calculator`

打折、直降、满减与叠加折扣后的实付金额

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `price` | number | 是 | 599 | — |
| `quantity` | integer | 否 | 1 | — |
| `extra` | number | 否 | 0 | 在第一重优惠后再打折，0 表示不叠加 |
| `mode` | string | 否 | `ratio` | ratio / amount / percent / full-reduction |
| `discount` | number | 否 | 8.5 | — |
| `off` | number | 否 | 50 | — |
| `threshold` | number | 否 | 300 | — |
| `reduce` | number | 否 | 50 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 价格明细 |
| `steps` | object[] | 计算过程（列：`step`, `action`, `amount`, `price`） |

**示例请求**

```http
POST /api/v1/calc/discount-calculator
Content-Type: application/json

{
  "mode": "ratio",
  "discount": 8.5,
  "price": 599
}
```

### 增值税计算 `POST /api/v1/calc/vat-calculator`

含税 / 不含税金额互转与税额计算

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `amount` | number | 是 | 10000 | — |
| `rate` | string | 否 | `13` | 13 / 9 / 6 / 5 / 3 / 1 / 0 |
| `direction` | string | 否 | `exclude` | exclude / include |
| `quantity` | integer | 否 | 1 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 计算结果 |
| `rates` | object[] | 常用税率说明（列：`rate`, `scope`, `note`） |

**示例请求**

```http
POST /api/v1/calc/vat-calculator
Content-Type: application/json

{
  "amount": 10000,
  "rate": "13",
  "direction": "exclude"
}
```

### 提成计算 `POST /api/v1/calc/commission-calculator`

固定比例、阶梯提成与底薪 + 提成的收入测算

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `sales` | number | 是 | 260000 | — |
| `salary` | number | 否 | 6000 | — |
| `rate` | number | 否 | 5 | — |
| `mode` | string | 否 | `tier` | fixed / tier |
| `tiers` | string | 否 | `0-100000:3<br>100000-500000:5<br>500000-:8` | 上限留空表示无上限；# 开头的行为注释 |
| `target` | number | 否 | 300000 | — |
| `taxRate` | number | 否 | 0 | — |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `summary` | object<string, string> | 收入明细 |
| `table` | object[] | 阶梯计算（列：`range`, `rate`, `amount`, `commission`） |

**示例请求**

```http
POST /api/v1/calc/commission-calculator
Content-Type: application/json

{
  "sales": 260000,
  "mode": "tier"
}
```

### 货币汇率换算 `GET /api/v1/calc/currency-converter`　✅ 已实现

常见货币兑换换算（内置参考汇率，实时汇率由后端提供）

> 后端对接实时汇率源（如 exchangerate.host）并缓存，返回 rate 与 updatedAt

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `amount` | number | 是 | 100 | — |
| `from` | string | 否 | `USD` | CNY / USD / EUR / GBP / JPY / HKD / MOP / TWD / KRW / SGD / AUD / NZD / CAD / CHF / THB / MYR / IDR / PHP / VND / INR / RUB / AED / SAR / TRY / ZAR / BRL / MXN / SEK / NOK / DKK / PLN / XAU |
| `to` | string | 否 | `CNY` | CNY / USD / EUR / GBP / JPY / HKD / MOP / TWD / KRW / SGD / AUD / NZD / CAD / CHF / THB / MYR / IDR / PHP / VND / INR / RUB / AED / SAR / TRY / ZAR / BRL / MXN / SEK / NOK / DKK / PLN / XAU |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 换算结果 |
| `info` | object<string, string> | 汇率详情 |
| `table` | object[] | 全部币种对照（列：`code`, `name`, `symbol`, `amount`） |

**示例请求**

```http
GET /api/v1/calc/currency-converter?amount=100&from=USD&to=CNY
```

### 长度换算 `POST /api/v1/calc/length-convert`

纳米、毫米、米、千米、英寸、英尺、海里、光年等长度单位互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `value` | number | 是 | 1 | — |
| `from` | string | 否 | `m` | nm / um / mm / cm / dm / m / km / cun / chi / zhang / li / in / ft / yd / mi / nmi / px / au / ly |
| `to` | string | 否 | `ft` | nm / um / mm / cm / dm / m / km / cun / chi / zhang / li / in / ft / yd / mi / nmi / px / au / ly |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 换算结果 |
| `info` | object<string, string> | 换算详情 |
| `table` | object[] | 全部单位（列：`unit`, `key`, `value`, `scientific`） |

**示例请求**

```http
POST /api/v1/calc/length-convert
Content-Type: application/json

{
  "value": 1,
  "from": "m",
  "to": "ft"
}
```

### 重量换算 `POST /api/v1/calc/weight-convert`

克、千克、吨、斤、两、磅、盎司等重量单位互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `value` | number | 是 | 1 | — |
| `from` | string | 否 | `kg` | ug / mg / g / kg / t / qian / liang / jin / dan / oz / lb / st / gr / ct / ton_us / ton_uk |
| `to` | string | 否 | `jin` | ug / mg / g / kg / t / qian / liang / jin / dan / oz / lb / st / gr / ct / ton_us / ton_uk |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 换算结果 |
| `info` | object<string, string> | 换算详情 |
| `table` | object[] | 全部单位（列：`unit`, `key`, `value`, `scientific`） |

**示例请求**

```http
POST /api/v1/calc/weight-convert
Content-Type: application/json

{
  "value": 1,
  "from": "kg",
  "to": "jin"
}
```

### 面积换算 `POST /api/v1/calc/area-convert`

平方米、公顷、亩、平方公里、平方英尺、英亩等面积单位互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `value` | number | 是 | 100 | — |
| `from` | string | 否 | `m2` | mm2 / cm2 / m2 / are / ha / km2 / mu / fen / in2 / ft2 / yd2 / acre / mi2 |
| `to` | string | 否 | `mu` | mm2 / cm2 / m2 / are / ha / km2 / mu / fen / in2 / ft2 / yd2 / acre / mi2 |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 换算结果 |
| `info` | object<string, string> | 换算详情 |
| `table` | object[] | 全部单位（列：`unit`, `key`, `value`, `scientific`） |

**示例请求**

```http
POST /api/v1/calc/area-convert
Content-Type: application/json

{
  "value": 100,
  "from": "m2",
  "to": "mu"
}
```

### 速度换算 `POST /api/v1/calc/speed-convert`

米/秒、千米/时、英里/时、节、马赫、光速等速度单位互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `value` | number | 是 | 100 | — |
| `from` | string | 否 | `km_h` | mm_s / cm_s / m_s / km_s / km_h / m_h / ft_s / mph / kn / mach / c |
| `to` | string | 否 | `m_s` | mm_s / cm_s / m_s / km_s / km_h / m_h / ft_s / mph / kn / mach / c |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 换算结果 |
| `info` | object<string, string> | 换算详情 |
| `table` | object[] | 全部单位（列：`unit`, `key`, `value`, `scientific`） |

**示例请求**

```http
POST /api/v1/calc/speed-convert
Content-Type: application/json

{
  "value": 100,
  "from": "km_h",
  "to": "m_s"
}
```

### 存储容量换算 `POST /api/v1/calc/data-size-convert`

bit、B、KB、MB、GB、TB 与 KiB/MiB/GiB（1024 进制）互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `value` | number | 是 | 1 | — |
| `from` | string | 否 | `GB` | bit / B / KB / MB / GB / TB / PB / KiB / MiB / GiB / TiB / PiB |
| `to` | string | 否 | `MiB` | bit / B / KB / MB / GB / TB / PB / KiB / MiB / GiB / TiB / PiB |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 换算结果 |
| `info` | object<string, string> | 换算详情 |
| `table` | object[] | 全部单位（列：`unit`, `key`, `value`, `scientific`） |

**示例请求**

```http
POST /api/v1/calc/data-size-convert
Content-Type: application/json

{
  "value": 1,
  "from": "GB",
  "to": "MiB"
}
```

### 温度换算 `POST /api/v1/calc/temperature-convert`

摄氏度、华氏度、开尔文、兰氏度互转

**请求参数**

| 参数 | 类型 | 必填 | 默认值 | 可选值 / 说明 |
| --- | --- | --- | --- | --- |
| `value` | number | 是 | 25 | — |
| `from` | string | 否 | `c` | c / f / k / r |
| `to` | string | 否 | `f` | c / f / k / r |

**响应 data**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `result` | string | 换算结果 |
| `info` | object<string, string> | 换算详情 |
| `table` | object[] | 全部温标（列：`scale`, `value`, `formula`） |

**示例请求**

```http
POST /api/v1/calc/temperature-convert
Content-Type: application/json

{
  "value": 25,
  "from": "c",
  "to": "f"
}
```

## 11. 后端存储与实现建议

以下数据建议使用 SQLite 表持久化，并提供管理入口：

| 表 | 用途 | 关联接口 |
| --- | --- | --- |
| `currency_rate` | 实时/每日汇率（code, name, cny, updated_at） | currency-converter |
| `holiday` | 节假日与调休（date, name, is_workday, year） | holiday-lookup |
| `oui_vendor` | IEEE OUI 厂商前缀库 | mac-address-lookup |
| `port_info` | IANA 端口注册表 | port-lookup |
| `http_status` | HTTP 状态码说明 | http-status-lookup |
| `mime_type` | MIME 类型表 | mime-lookup |
| `tax_bracket` | 个税税率表（月度/年度） | tax-calculator |
| `tool_usage` | 工具调用统计（tool_id, count, last_used_at），用于首页「常用」 | 全部 |

实现要点：

1. 表达式类接口（basic-calculator / scientific-calculator）必须自建解析器，禁止 eval / goja 直接执行用户输入。
2. 网络类接口（ping / dns / whois / ssl）建议设置 5~10s 超时并缓存结果 60s，避免被前端自动执行打爆。
3. 所有接口应为无状态纯计算，除 `tool_usage` 外不需要写库，便于水平扩展。
4. 建议为 `/api/v1/*` 增加限流中间件（如每 IP 60 req/min）。
