import type { ToolDefinition } from '@/core/types'
import { codecFormatTools } from './format'
import { codecEncodingTools } from './encoding'

export const codecTools: ToolDefinition[] = [...codecFormatTools, ...codecEncodingTools]
