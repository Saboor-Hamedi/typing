import type { Difficulty, Settings, TestResult, HistoryStats } from '../types'

/**
 * Bridge to the Rust backend. When running with `vite` alone (no Tauri),
 * everything gracefully falls back to localStorage so the UI stays usable.
 */
declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown
  }
}

export const isTauri = (): boolean =>
  typeof window !== 'undefined' && !!window.__TAURI_INTERNALS__

async function invokeCommand<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke<T>(cmd, args)
}

const LS_RESULTS = 'tz.results'
const LS_SETTINGS = 'tz.settings'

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
      console.error('get_words failed, using fallback', error)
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
      console.error('get_quote failed, using fallback', error)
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
      console.error('get_quote_count failed, using fallback', error)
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
      console.error('save_result failed, using fallback', error)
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
      console.error('get_history failed, using fallback', error)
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
      console.error('delete_result failed, using fallback', error)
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
      console.error('clear_history failed, using fallback', error)
    }
  }
  writeLocalResults([])
}

export async function getStats(): Promise<HistoryStats> {
  if (isTauri()) {
    try {
      return await invokeCommand<HistoryStats>('get_stats')
    } catch (error) {
      console.error('get_stats failed, using fallback', error)
    }
  }
  const results = readLocalResults()
  if (!results.length) {
    return { total_tests: 0, avg_wpm: 0, best_wpm: 0, avg_accuracy: 0, total_seconds: 0, total_words: 0 }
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

export async function getSetting(key: string): Promise<string | null> {
  if (isTauri()) {
    try {
      return await invokeCommand<string | null>('get_setting', { key })
    } catch (error) {
      console.error('get_setting failed, using fallback', error)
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
      console.error('set_setting failed, using fallback', error)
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
      console.error('get_all_settings failed, using fallback', error)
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
  await Promise.all(entries.map(([key, value]) => setSetting(`settings.${String(key)}`, JSON.stringify(value))))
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
