<script setup lang="ts">
import { computed } from 'vue'
import type { Field, FieldValue } from '@/core/types'
import { asBool, asNumber, asString } from '@/lib/common'

const props = defineProps<{ field: Field; modelValue: FieldValue | undefined }>()
const emit = defineEmits<{ 'update:modelValue': [value: FieldValue] }>()

const text = computed<string>({
  get: () => asString(props.modelValue),
  set: (value) => emit('update:modelValue', value),
})

const numeric = computed<number>({
  get: () => asNumber(props.modelValue, props.field.min ?? 0),
  set: (value) => emit('update:modelValue', value),
})

const flag = computed<boolean>({
  get: () => asBool(props.modelValue),
  set: (value) => emit('update:modelValue', value),
})

const list = computed<string[]>({
  get: () => (Array.isArray(props.modelValue) ? props.modelValue.map((item) => asString(item)) : []),
  set: (value) => emit('update:modelValue', value),
})

const raw = computed<string | number | boolean>({
  get: () => {
    const value = props.modelValue
    return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
      ? value
      : asString(value)
  },
  set: (value) => emit('update:modelValue', value),
})

const numberStep = computed(() => props.field.step ?? (props.field.kind === 'int' ? 1 : 0.01))
</script>

<template>
  <div class="w-full">
    <el-input
      v-if="field.kind === 'text'"
      v-model="text"
      :placeholder="field.placeholder"
      :maxlength="field.maxlength"
      clearable
      :class="{ 'ct-mono-inner': field.mono }"
    />

    <el-input
      v-else-if="field.kind === 'textarea'"
      v-model="text"
      type="textarea"
      :rows="field.rows ?? 6"
      :placeholder="field.placeholder"
      :maxlength="field.maxlength"
      show-word-limit
      :resize="field.resizable === false ? 'none' : 'vertical'"
      :class="field.mono === false ? '' : 'ct-mono'"
      class="tool-textarea"
    />

    <el-input-number
      v-else-if="field.kind === 'number' || field.kind === 'int'"
      v-model="numeric"
      :min="field.min"
      :max="field.max"
      :step="numberStep"
      :precision="field.kind === 'int' ? 0 : undefined"
      :placeholder="field.placeholder"
      controls-position="right"
      class="!w-full"
    />

    <el-select
      v-else-if="field.kind === 'select'"
      v-model="raw"
      :placeholder="field.placeholder ?? '请选择'"
      class="w-full"
    >
      <el-option
        v-for="option in field.options ?? []"
        :key="String(option.value)"
        :label="option.label"
        :value="option.value"
      />
    </el-select>

    <el-select
      v-else-if="field.kind === 'multiselect'"
      v-model="list"
      multiple
      collapse-tags
      collapse-tags-tooltip
      :placeholder="field.placeholder ?? '可多选'"
      class="w-full"
    >
      <el-option
        v-for="option in field.options ?? []"
        :key="String(option.value)"
        :label="option.label"
        :value="String(option.value)"
      />
    </el-select>

    <el-radio-group v-else-if="field.kind === 'radio'" v-model="raw">
      <el-radio-button
        v-for="option in field.options ?? []"
        :key="String(option.value)"
        :value="option.value"
      >
        {{ option.label }}
      </el-radio-button>
    </el-radio-group>

    <el-switch v-else-if="field.kind === 'switch'" v-model="flag" />

    <el-slider
      v-else-if="field.kind === 'slider'"
      v-model="numeric"
      :min="field.min ?? 0"
      :max="field.max ?? 100"
      :step="field.step ?? 1"
      show-input
      :show-input-controls="false"
      class="!pr-4"
    />

    <el-select
      v-else-if="field.kind === 'tags'"
      v-model="list"
      multiple
      filterable
      allow-create
      default-first-option
      :reserve-keyword="false"
      :placeholder="field.placeholder ?? '输入后回车添加'"
      class="w-full"
    >
      <el-option
        v-for="option in field.options ?? []"
        :key="String(option.value)"
        :label="option.label"
        :value="String(option.value)"
      />
    </el-select>

    <el-date-picker
      v-else-if="field.kind === 'datetime'"
      v-model="text"
      type="datetime"
      value-format="YYYY-MM-DD HH:mm:ss"
      format="YYYY-MM-DD HH:mm:ss"
      :placeholder="field.placeholder ?? '选择日期时间'"
      class="!w-full"
    />

    <el-date-picker
      v-else-if="field.kind === 'date'"
      v-model="text"
      type="date"
      value-format="YYYY-MM-DD"
      format="YYYY-MM-DD"
      :placeholder="field.placeholder ?? '选择日期'"
      class="!w-full"
    />

    <el-color-picker v-else-if="field.kind === 'color'" v-model="text" show-alpha />

    <p v-if="field.tip" class="mt-1.5 text-xs leading-relaxed text-[var(--ct-text-muted)]">
      {{ field.tip }}
    </p>
  </div>
</template>

<style scoped>
.tool-textarea :deep(.el-textarea__inner) {
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.7;
}
</style>
