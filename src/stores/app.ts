import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

export type ThemeMode = 'light' | 'dark' | 'system'

const THEME_KEY = 'ct-theme'
const BACKEND_KEY = 'ct-use-backend'
const FALLBACK_KEY = 'ct-backend-fallback'

function readTheme(): ThemeMode {
  const saved = localStorage.getItem(THEME_KEY)
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
}

function readBool(key: string, fallback: string): boolean {
  const saved = localStorage.getItem(key)
  return saved === null ? fallback === 'true' : saved === 'true'
}

export const useAppStore = defineStore('app', () => {
  const themeMode = ref<ThemeMode>(readTheme())
  const systemDark = ref(window.matchMedia('(prefers-color-scheme: dark)').matches)
  const useBackend = ref<boolean>(readBool(BACKEND_KEY, import.meta.env.VITE_USE_BACKEND || 'false'))
  const backendFallback = ref<boolean>(
    readBool(FALLBACK_KEY, import.meta.env.VITE_BACKEND_FALLBACK || 'true'),
  )

  const isDark = computed(() =>
    themeMode.value === 'system' ? systemDark.value : themeMode.value === 'dark',
  )

  const media = window.matchMedia('(prefers-color-scheme: dark)')
  media.addEventListener('change', (event) => {
    systemDark.value = event.matches
  })

  watch(
    isDark,
    (dark) => {
      document.documentElement.classList.toggle('dark', dark)
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
      localStorage.setItem(THEME_KEY, themeMode.value)
    },
    { immediate: true },
  )

  watch(useBackend, (value) => localStorage.setItem(BACKEND_KEY, String(value)))
  watch(backendFallback, (value) => localStorage.setItem(FALLBACK_KEY, String(value)))

  function toggleTheme(): void {
    themeMode.value = isDark.value ? 'light' : 'dark'
  }

  return { themeMode, isDark, useBackend, backendFallback, toggleTheme }
})
