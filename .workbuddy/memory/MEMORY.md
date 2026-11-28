# mycloud-tools-web · 项目长期记忆

## 项目性质
「云工具集」前端工程：8 大类 / 131 个在线小工具。后端 `D:\code\mycloud-tools-admin`（Go + Gin + SQLite，监听 9020）已实现 18 个接口并与前端接通。
历史完整对话从 Qoder 迁移而来，见 `.workbuddy/migration/`（`交接说明.md` 是索引入口）。

## 前后端分工（重要）
- 白名单唯一事实来源：`src/core/backend-tools.ts` 的 `BACKEND_TOOL_IDS`（18 个）。`runTool()` 只有「开关开 && 在白名单」才发请求，其余一律本地，避免未实现工具弹回退警告。
- 新增后端接口时：把工具 id 加进该白名单即可，工具本身不用改；若后端入参语义与前端不同，在 `invoke.ts` 的 `toBackendValues()` 里翻译（已处理 user-agent-parse、current-timestamp）。
- 后端契约核对脚本：`.workbuddy/migration/verify-backend.py`（逐接口）与 `test-invoke.mjs`（真实 runTool 集成测试）。

## 技术栈
Vue 3.5 + Vite 8 + TS 6（strict + noUncheckedIndexedAccess）+ Pinia 4 + vue-router 5 + Element Plus 2.14 + Tailwind v4 + axios。重依赖（js-yaml、fast-xml-parser、sql-formatter、cronstrue、marked、opencc-js、pinyin-pro、diff、crypto-js、bcryptjs、jsencrypt）一律在 `run()` 内动态 import。

## 架构铁律
- `src/core/types.ts` 是契约；工具=数据声明（fields/results/run）+ 通用组件渲染，不要为每个工具写 .vue。只有 `kind:'custom'` 才允许独立组件，props 固定 `{ tool, runner }`。
- 唯一执行入口 `runTool()`（`src/api/invoke.ts`）：本地 `tool.run()` ↔ axios `/api/v1/<category>/<id>`，失败可回退本地。
- 请求只有 3 处：`api/http.ts`、`api/invoke.ts`、`tools/network/lib.ts` 的 `external` 实例。前端不写死后端地址，只用相对路径 `/api/v1/...`。
- 新增/修改工具后必须跑 `node scripts/gen-docs.mjs` 重新生成 `docs/功能说明书.md` 与 `docs/API接口文档.md`，再跑 `npm run type-check`。
- 禁用 `Math.random`（用 Web Crypto）；禁用 `eval`（计算器是手写 Parser）；任何 `v-html` 前先 `escapeHtml`。

## 约定
- 后端端口 **9020**（明确不用 8080）。
- 主题只需 暗/亮/跟随系统（localStorage `ct-theme`）；不做全局搜索、收藏/最近。
- 去重策略：同功能不重复实现，codec=单向简单、crypto=双向多参数；HTTP 状态码只在 codec。

## 已知坑
- 无 `Calculator` 图标（用 `Coin`）；`Uint8Array` 要标 `Uint8Array<ArrayBuffer>`；对象 key 含 `/` 需加引号；块注释禁 `*/`；dayjs 无 zh-cn locale（用 `WEEKDAY_CN`）。
- 结果区 kv 不要设 `colSpan: 12`（右半栏会被挤成竖排）。
