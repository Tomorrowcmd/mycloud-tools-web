<script setup lang="ts">
import { ref } from 'vue'
import { Check, CopyDocument } from '@element-plus/icons-vue'
import { copyText } from '@/lib/common'

const props = withDefaults(
  defineProps<{
    text: string
    size?: 'small' | 'default'
    circle?: boolean
    label?: string
  }>(),
  { size: 'small', circle: false, label: '' },
)

const done = ref(false)

async function onClick(): Promise<void> {
  const ok = await copyText(props.text)
  if (!ok) return
  done.value = true
  window.setTimeout(() => {
    done.value = false
  }, 1400)
}
</script>

<template>
  <el-tooltip :content="done ? '已复制' : '复制'" placement="top" :show-after="300">
    <el-button
      :size="size"
      :circle="circle"
      :type="done ? 'success' : 'default'"
      text
      class="!px-1.5"
      @click.stop="onClick"
    >
      <el-icon :size="14">
        <Check v-if="done" />
        <CopyDocument v-else />
      </el-icon>
      <span v-if="label && !circle" class="ml-1 text-xs">{{ done ? '已复制' : label }}</span>
    </el-button>
  </el-tooltip>
</template>
