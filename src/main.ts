import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

import App from './App.vue'
import router from './router'
import { stats, validateRegistry } from './core/registry'

if (import.meta.env.DEV) {
  const problems = validateRegistry()
  if (problems.length === 0) {
    console.info(`[registry] ${stats.categories} 个分类 / ${stats.tools} 个工具，自检通过`)
  } else {
    console.warn(`[registry] 发现 ${problems.length} 个配置问题：`)
    for (const problem of problems) console.warn(` - ${problem}`)
  }
}

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(ElementPlus, { locale: zhCn })

app.mount('#app')
