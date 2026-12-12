import type {
  Difficulty,
  Settings,
  TestResult,
  HistoryStats,
  LevelAttempt,
  LevelRecord
} from '../types'
import { emitIssue } from './issueBus'
import { LEVELS, getLevel } from './levels'

/**
 * Bridge to the Rust backend. When running with `vite` alone (no Tauri),
 * everything gracefully falls back to localStorage so the UI stays usable.
 */
declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown
  }
}

export const isTauri = (): boolean => typeof window !== 'undefined' && !!window.__TAURI_INTERNALS__

async function invokeCommand<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<T>(cmd, args)
}

function reportInvokeFailure(message: string, error: unknown) {
  console.error(message, error)
  emitIssue({
    level: 'warning',
    message,
    source: 'api',
    detail: error instanceof Error ? error.stack : String(error)
  })
}

const LS_RESULTS = 'tz.results'
const LS_SETTINGS = 'tz.settings'
const LS_LEVELS = 'tz.levels'

function readLocalResults(): TestResult[] {
  try {
    const raw = localStorage.getItem(LS_RESULTS)
    return raw ? (JSON.parse(raw) as TestResult[]) : []
  } catch {
    return []
  }
}

function writeLocalResults(results: TestResult[]) {
  localStorage.setItem(LS_RESULTS, JSON.stringify(results))
}

export async function getWords(difficulty: Difficulty, count: number): Promise<string[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<string[]>('get_words', { difficulty, count })
    } catch (error) {
      reportInvokeFailure('get_words failed, using fallback', error)
    }
  }
  const { fallbackWords } = await import('./words')
  return fallbackWords(difficulty, count)
}

export async function getQuote(difficulty: Difficulty): Promise<string> {
  if (isTauri()) {
    try {
      return await invokeCommand<string>('get_quote', { difficulty })
    } catch (error) {
      reportInvokeFailure('get_quote failed, using fallback', error)
    }
  }
  const { fallbackQuote } = await import('./words')
  return fallbackQuote(difficulty)
}

export interface QuoteImport {
  imported: number
  total: number
}

export async function getQuoteCount(): Promise<number> {
  if (isTauri()) {
    try {
      return await invokeCommand<number>('get_quote_count')
    } catch (error) {
      reportInvokeFailure('get_quote_count failed, using fallback', error)
    }
  }
  return 30
}

export async function importGutenbergQuotes(count = 60): Promise<QuoteImport> {
  if (!isTauri()) {
    throw new Error('Project Gutenberg sync is available in the desktop app.')
  }
  return invokeCommand<QuoteImport>('import_gutenberg_quotes', { count })
}

export interface SaveResultPayload {
  wpm: number
  raw_wpm: number
  accuracy: number
  mode: string
  mode_limit: number
  errors: number
  duration: number
}

export async function saveResult(payload: SaveResultPayload): Promise<TestResult> {
  if (isTauri()) {
    try {
      return await invokeCommand<TestResult>('save_result', { result: payload })
    } catch (error) {
      reportInvokeFailure('save_result failed, using fallback', error)
    }
  }
  const results = readLocalResults()
  const record: TestResult = {
    id: Date.now(),
    ...payload,
    created_at: new Date().toISOString()
  }
  writeLocalResults([record, ...results].slice(0, 500))
  return record
}

export async function getHistory(limit = 100): Promise<TestResult[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<TestResult[]>('get_history', { limit })
    } catch (error) {
      reportInvokeFailure('get_history failed, using fallback', error)
    }
  }
  return readLocalResults().slice(0, limit)
}

export async function deleteResult(id: number): Promise<void> {
  if (isTauri()) {
    try {
      await invokeCommand<void>('delete_result', { id })
      return
    } catch (error) {
      reportInvokeFailure('delete_result failed, using fallback', error)
    }
  }
  writeLocalResults(readLocalResults().filter((r) => r.id !== id))
}

export async function clearHistory(): Promise<void> {
  if (isTauri()) {
    try {
      await invokeCommand<void>('clear_history')
      return
    } catch (error) {
      reportInvokeFailure('clear_history failed, using fallback', error)
    }
  }
  writeLocalResults([])
}

export async function getStats(): Promise<HistoryStats> {
  if (isTauri()) {
    try {
      return await invokeCommand<HistoryStats>('get_stats')
    } catch (error) {
      reportInvokeFailure('get_stats failed, using fallback', error)
    }
  }
  const results = readLocalResults()
  if (!results.length) {
    return {
      total_tests: 0,
      avg_wpm: 0,
      best_wpm: 0,
      avg_accuracy: 0,
      total_seconds: 0,
      total_words: 0
    }
  }
  const avg_wpm = results.reduce((s, r) => s + r.wpm, 0) / results.length
  const avg_accuracy = results.reduce((s, r) => s + r.accuracy, 0) / results.length
  return {
    total_tests: results.length,
    avg_wpm,
    best_wpm: Math.max(...results.map((r) => r.wpm)),
    avg_accuracy,
    total_seconds: results.reduce((s, r) => s + r.duration, 0),
    total_words: Math.round(results.reduce((s, r) => s + (r.wpm * r.duration) / 60, 0))
  }
}

function readLocalLevels(): Record<string, LevelRecord> {
  try {
    const raw = localStorage.getItem(LS_LEVELS)
    const parsed = raw ? (JSON.parse(raw) as Record<string, LevelRecord>) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function emptyLevel(level: number): LevelRecord {
  return {
    level,
    image_name: getLevel(level).imageName,
    best_wpm: 0,
    best_accuracy: 0,
    attempts: 0,
    completed_at: null
  }
}

export async function getLevels(): Promise<LevelRecord[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<LevelRecord[]>('get_levels')
    } catch (error) {
      reportInvokeFailure('get_levels failed, using fallback', error)
    }
  }
  const saved = readLocalLevels()
  return LEVELS.map((definition) => ({
    ...(saved[String(definition.level)] ?? emptyLevel(definition.level)),
    image_name: definition.imageName
  }))
}

export async function saveLevelAttempt(attempt: LevelAttempt): Promise<LevelRecord> {
  if (isTauri()) {
    try {
      return await invokeCommand<LevelRecord>('save_level_attempt', {
        level: attempt.level,
        wpm: attempt.wpm,
        accuracy: attempt.accuracy
      })
    } catch (error) {
      reportInvokeFailure('save_level_attempt failed, using fallback', error)
    }
  }

  const saved = readLocalLevels()
  const previous = saved[String(attempt.level)] ?? emptyLevel(attempt.level)
  const next: LevelRecord = {
    ...previous,
    image_name: getLevel(attempt.level).imageName,
    best_wpm: Math.max(previous.best_wpm, attempt.wpm),
    best_accuracy: Math.max(previous.best_accuracy, attempt.accuracy),
    attempts: previous.attempts + 1,
    completed_at: previous.completed_at ?? (attempt.passed ? new Date().toISOString() : null)
  }
  saved[String(attempt.level)] = next
  localStorage.setItem(LS_LEVELS, JSON.stringify(saved))
  return next
}

export async function getSetting(key: string): Promise<string | null> {
  if (isTauri()) {
    try {
      return await invokeCommand<string | null>('get_setting', { key })
    } catch (error) {
      reportInvokeFailure('get_setting failed, using fallback', error)
    }
  }
  try {
    const map = JSON.parse(localStorage.getItem(LS_SETTINGS) ?? '{}') as Record<string, string>
    return map[key] ?? null
  } catch {
    return null
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  if (isTauri()) {
    try {
      await invokeCommand<void>('set_setting', { key, value })
      return
    } catch (error) {
      reportInvokeFailure('set_setting failed, using fallback', error)
    }
  }
  const map = JSON.parse(localStorage.getItem(LS_SETTINGS) ?? '{}') as Record<string, string>
  map[key] = value
  localStorage.setItem(LS_SETTINGS, JSON.stringify(map))
}

export async function getAllSettings(): Promise<Record<string, string>> {
  if (isTauri()) {
    try {
      return await invokeCommand<Record<string, string>>('get_all_settings')
    } catch (error) {
      reportInvokeFailure('get_all_settings failed, using fallback', error)
    }
  }
  try {
    return JSON.parse(localStorage.getItem(LS_SETTINGS) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

export async function persistAllSettings(settings: Settings): Promise<void> {
  const entries = Object.entries(settings) as [keyof Settings, unknown][]
  await Promise.all(
    entries.map(([key, value]) => setSetting(`settings.${String(key)}`, JSON.stringify(value)))
  )
}

export async function loadAllSettings(): Promise<Partial<Settings>> {
  const map = await getAllSettings()
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(map)) {
    if (!key.startsWith('settings.')) continue
    try {
      out[key.slice('settings.'.length)] = JSON.parse(value)
    } catch {
      out[key.slice('settings.'.length)] = value
    }
  }
  return out as Partial<Settings>
}
