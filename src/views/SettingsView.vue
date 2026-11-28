<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Connection, Refresh } from '@element-plus/icons-vue'
import { API_VERSION } from '@/api/http'
import { BACKEND_TOOL_IDS } from '@/core/backend-tools'
import { pingBackend } from '@/api/invoke'
import type { ThemeMode } from '@/stores/app'
import { useAppStore } from '@/stores/app'
import { categories, categoryIndex, tools, validateRegistry } from '@/core/registry'
import { copyText } from '@/lib/common'

const app = useAppStore()

const base = computed(() => import.meta.env.VITE_API_BASE_URL || '/api')
const backendCount = BACKEND_TOOL_IDS.size
const localCount = computed(() => tools.length - backendCount)
const checking = ref(false)
const reachable = ref<boolean | null>(null)

async function testConnection(): Promise<void> {
  checking.value = true
  reachable.value = null
  reachable.value = await pingBackend()
  checking.value = false
  ElMessage[reachable.value ? 'success' : 'error'](
    reachable.value ? '后端连通正常' : '无法连接后端，请确认 Go 服务已启动',
  )
}

const keyword = ref('')
const endpointRows = computed(() => {
  const query = keyword.value.trim().toLowerCase()
  return tools
    .filter((tool) => {
      if (!query) return true
      return `${tool.name} ${tool.id} ${tool.api.path}`.toLowerCase().includes(query)
    })
    .map((tool) => ({
      category: categoryIndex.get(tool.category)?.name ?? tool.category,
      name: tool.name,
      method: tool.api.method,
      path: `${base.value}${API_VERSION}${tool.api.path}`,
    }))
})

const markdownTable = computed(
  () =>
    [
      '| 分类 | 工具 | 方法 | 路径 |',
      '| --- | --- | --- | --- |',
      ...endpointRows.value.map(
        (row) => `| ${row.category} | ${row.name} | ${row.method} | ${row.path} |`,
      ),
    ].join('\n'),
)

async function copyEndpoints(): Promise<void> {
  const ok = await copyText(markdownTable.value)
  ElMessage[ok ? 'success' : 'error'](ok ? '接口清单已复制为 Markdown 表格' : '复制失败')
}

const problems = import.meta.env.DEV ? validateRegistry() : []

onMounted(() => {
  if (app.useBackend) void testConnection()
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <header>
      <h1 class="text-xl font-semibold tracking-tight">运行设置</h1>
      <p class="mt-1 text-[13px] text-[var(--ct-text-secondary)]">
        切换计算模式、检查后端连通性，并查看全部工具对应的接口清单。
      </p>
    </header>

    <section class="ct-card p-5">
      <h2 class="ct-section-title mb-4">计算模式</h2>
      <div class="flex flex-col gap-4">
        <div class="flex items-start justify-between gap-4">
          <div>
            <div class="text-[13px] font-medium">调用后端接口</div>
            <p class="mt-0.5 text-xs leading-relaxed text-[var(--ct-text-secondary)]">
              关闭时所有工具在浏览器本地计算（无需启动 Go 服务）；开启后，
              <span class="font-medium text-[var(--ct-text)]">
                后端已实现的 {{ backendCount }} 个工具
              </span>
              改走 Gin 接口，其余 {{ localCount }} 个仍保持本地计算。
            </p>
            <p class="mt-1 text-[11px] leading-relaxed text-[var(--ct-text-muted)]">
              走后端：网络诊断 11 个 · 节假日/校时 2 个 · 个税/汇率 2 个 · RSA 密钥 1 个 ·
              状态码/MIME 2 个。白名单见
              <code class="ct-mono">src/api/invoke.ts</code> 的
              <code class="ct-mono">BACKEND_TOOL_IDS</code>。
            </p>
          </div>
          <el-switch v-model="app.useBackend" />
        </div>

        <el-divider class="!my-0" />

        <div class="flex items-start justify-between gap-4">
          <div>
            <div class="text-[13px] font-medium">失败自动回退本地</div>
            <p class="mt-0.5 text-xs leading-relaxed text-[var(--ct-text-secondary)]">
              后端超时或报错时，自动改用本地实现并在结果区给出黄色提示，保证页面始终可用。
            </p>
          </div>
          <el-switch v-model="app.backendFallback" :disabled="!app.useBackend" />
        </div>

        <el-divider class="!my-0" />

        <div class="flex flex-wrap items-center gap-3">
          <div class="min-w-0">
            <div class="text-[13px] font-medium">接口基础路径</div>
            <code class="ct-mono mt-0.5 block text-xs text-[var(--ct-text-secondary)]">
              {{ base }}{{ API_VERSION }}
            </code>
          </div>
          <el-button
            class="ml-auto"
            :icon="Connection"
            :loading="checking"
            @click="testConnection"
          >
            测试连通性
          </el-button>
          <el-tag
            v-if="reachable !== null"
            :type="reachable ? 'success' : 'danger'"
            effect="light"
            round
          >
            <code class="ct-mono">GET {{ base }}{{ API_VERSION }}/health</code>
            {{ reachable ? '正常' : '不可达' }}
          </el-tag>
        </div>
      </div>
    </section>

    <section class="ct-card p-5">
      <h2 class="ct-section-title mb-4">外观</h2>
      <el-radio-group v-model="app.themeMode">
        <el-radio-button value="light">亮色</el-radio-button>
        <el-radio-button value="dark">暗色</el-radio-button>
        <el-radio-button value="system">跟随系统</el-radio-button>
      </el-radio-group>
      <span class="ml-3 text-xs text-[var(--ct-text-muted)]">
        当前生效：{{ app.isDark ? '暗色' : '亮色' }}（偏好保存在 localStorage）
      </span>
    </section>

    <section class="ct-card p-5">
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <h2 class="ct-section-title">
          接口清单
          <span class="ct-mono ml-1 text-[var(--ct-text-muted)]">({{ endpointRows.length }})</span>
        </h2>
        <el-input
          v-model="keyword"
          placeholder="搜索工具名或路径"
          size="small"
          clearable
          class="!w-56"
        />
        <el-button size="small" class="ml-auto" :icon="Refresh" @click="copyEndpoints">
          复制 Markdown 表格
        </el-button>
      </div>

      <el-table :data="endpointRows" size="small" border max-height="520" class="w-full">
        <el-table-column prop="category" label="分类" width="110" />
        <el-table-column prop="name" label="工具" width="200" show-overflow-tooltip />
        <el-table-column prop="method" label="方法" width="80">
          <template #default="{ row }">
            <el-tag size="small" :type="row.method === 'GET' ? 'success' : 'primary'" effect="plain">
              {{ row.method }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="path" label="路径" class-name="ct-mono" show-overflow-tooltip />
      </el-table>

      <p class="mt-3 text-xs leading-relaxed text-[var(--ct-text-muted)]">
        分类前缀：
        <span v-for="(category, index) in categories" :key="category.id">
          <code class="ct-mono">{{ category.name }}=/{{ category.id }}</code
          ><span v-if="index < categories.length - 1"> · </span>
        </span>
      </p>
    </section>

    <section v-if="problems.length" class="ct-card p-5">
      <h2 class="ct-section-title mb-3">注册表自检（仅开发环境）</h2>
      <ul class="flex flex-col gap-1">
        <li v-for="problem in problems" :key="problem" class="ct-mono text-xs text-red-500">
          {{ problem }}
        </li>
      </ul>
    </section>
  </div>
</template>
