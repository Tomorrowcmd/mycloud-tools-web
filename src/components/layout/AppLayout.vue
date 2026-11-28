<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppHeader from './AppHeader.vue'
import AppSidebar from './AppSidebar.vue'

const COLLAPSE_KEY = 'ct-sidebar-collapsed'

const collapsed = ref(localStorage.getItem(COLLAPSE_KEY) === '1')
const mobileOpen = ref(false)
const route = useRoute()

watch(collapsed, (value) => localStorage.setItem(COLLAPSE_KEY, value ? '1' : '0'))
watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false
  },
)
</script>

<template>
  <div class="flex h-full w-full overflow-hidden">
    <div class="hidden shrink-0 lg:block">
      <AppSidebar v-model:collapsed="collapsed" @toggle-mobile="mobileOpen = true" />
    </div>

    <el-drawer
      v-model="mobileOpen"
      direction="ltr"
      size="264px"
      :with-header="false"
      class="lg:!hidden"
    >
      <AppSidebar :collapsed="false" @toggle-mobile="mobileOpen = false" />
    </el-drawer>

    <div class="flex min-w-0 flex-1 flex-col">
      <AppHeader />
      <main class="min-h-0 flex-1 overflow-y-auto">
        <div class="mx-auto w-full max-w-[1400px] px-4 py-5 lg:px-6 lg:py-6">
          <RouterView v-slot="{ Component }">
            <transition name="fade" mode="out-in">
              <component :is="Component" />
            </transition>
          </RouterView>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.14s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
