/**
 * GENERATED CODE - DO NOT MODIFY
 */
import { ValidationResult } from '@atproto/lexicon'
import { isObj, hasProp } from '../../../util'
import { lexicons } from '../../../lexicons'

export interface Record {
  title: string
  filename?: string
  /** Display name of the language, matching the app's picker. */
  lang:
    | 'TypeScript'
    | 'JavaScript'
    | 'Python'
    | 'Go'
    | 'Rust'
    | 'Bash'
    | 'SQL'
    | (string & {})
  description?: string
  code: string
  /** Markdown. */
  notes?: string
  tags?: string[]
  createdAt: string
  updatedAt?: string
  [k: string]: unknown
}

export function isRecord(v: unknown): v is Record {
  return (
    isObj(v) &&
    hasProp(v, '$type') &&
    (v.$type === 'com.pixlalima.snippet#main' ||
      v.$type === 'com.pixlalima.snippet')
  )
}

export function validateRecord(v: unknown): ValidationResult {
  return lexicons.validate('com.pixlalima.snippet#main', v)
}
