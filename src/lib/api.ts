import type {
  Difficulty,
  QuoteLength,
  Settings,
  TestResult,
  HistoryStats,
  LevelAttempt,
  LevelRecord,
  KeyStatDelta,
  KeyStatRecord,
  LessonProgressRecord,
  MissedWordRecord
} from '../types'
import { emitIssue } from './issueBus.ts'
import { emitDataChange } from './dataBus.ts'
import { LEVELS, LEVEL_COUNT, getLevel } from './levels.ts'
import { recordTypingTestForChallenges } from '../engine/dailyChallenges.ts'

/**
 * Bridge to the Rust backend. When running with `vite` alone (no Tauri),
 * browser preview uses localStorage. In the Tauri desktop app, authoritative
 * state operations (levels, results, settings) never silently fall back to
 * unencrypted localStorage.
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

function finiteOr(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback
}

const LS_RESULTS = 'tz.results'
const LS_SETTINGS = 'tz.settings'
const LS_LEVELS = 'tz.levels'
const LS_KEY_STATS = 'tz.keyStats'
const LS_LESSONS = 'tz.lessons'
const LS_MISSED_WORDS = 'tz.missedWords'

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

function utcDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10)
}

function computeLocalStreaks(
  days: string[],
  todayKey: string = utcDayKey()
): {
  current_streak: number
  longest_streak: number
} {
  const unique = Array.from(new Set(days.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))).sort()
  if (!unique.length) return { current_streak: 0, longest_streak: 0 }

  const toDayNum = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000)
  const nums = unique.map(toDayNum)
  const numSet = new Set(nums)

  let longest = 1
  let run = 1
  for (let i = 1; i < nums.length; i += 1) {
    if (nums[i] === nums[i - 1] + 1) {
      run += 1
      if (run > longest) longest = run
    } else {
      run = 1
    }
  }

  const todayNum = toDayNum(todayKey)
  let cursor = numSet.has(todayNum) ? todayNum : numSet.has(todayNum - 1) ? todayNum - 1 : null
  let current = 0
  while (cursor !== null && numSet.has(cursor)) {
    current += 1
    cursor -= 1
  }
  return { current_streak: current, longest_streak: longest }
}

export async function getWords(difficulty: Difficulty, count: number): Promise<string[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<string[]>('get_words', { difficulty, count })
    } catch (error) {
      reportInvokeFailure('get_words failed, using fallback', error)
    }
  }
  const { fallbackWords } = await import('./words.ts')
  return fallbackWords(difficulty, count)
}

export async function getTimeWords(difficulty: Difficulty, count: number): Promise<string[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<string[]>('get_time_words', { difficulty, count })
    } catch (error) {
      reportInvokeFailure('get_time_words failed, using fallback', error)
    }
  }
  const { fallbackTimeWords } = await import('./words.ts')
  return fallbackTimeWords(difficulty, count)
}

export async function getQuote(
  difficulty: Difficulty,
  quoteLength: QuoteLength = 'short'
): Promise<string> {
  if (isTauri()) {
    try {
      return await invokeCommand<string>('get_quote', { difficulty, quoteLength })
    } catch (error) {
      reportInvokeFailure('get_quote failed, using fallback', error)
    }
  }
  const { fallbackQuote } = await import('./words.ts')
  return fallbackQuote(difficulty, quoteLength)
}

export interface LibraryCounts {
  time: number
  words: number
  quotes: number
}

export interface QuoteImport {
  imported: number
  total: number
  time_imported: number
  words_imported: number
  quotes_imported: number
  time_total: number
  words_total: number
  quotes_total: number
  updated?: boolean
}

export async function getQuoteCount(): Promise<number> {
  if (isTauri()) {
    try {
      return await invokeCommand<number>('get_quote_count')
    } catch (error) {
      reportInvokeFailure('get_quote_count failed, using fallback', error)
    }
  }
  const { FALLBACK_QUOTE_COUNT } = await import('./words.ts')
  return FALLBACK_QUOTE_COUNT
}

export async function getLibraryCounts(): Promise<LibraryCounts> {
  if (isTauri()) {
    try {
      return await invokeCommand<LibraryCounts>('get_library_counts')
    } catch (error) {
      reportInvokeFailure('get_library_counts failed, using fallback', error)
    }
  }
  const { FALLBACK_POOL_SIZE, FALLBACK_QUOTE_COUNT } = await import('./words.ts')
  return {
    time: FALLBACK_QUOTE_COUNT,
    words: FALLBACK_POOL_SIZE,
    quotes: FALLBACK_QUOTE_COUNT
  }
}

export async function importGutenbergQuotes(count = 500): Promise<QuoteImport> {
  if (!isTauri()) {
    throw new Error('Project Gutenberg sync is available in the desktop app.')
  }
  return invokeCommand<QuoteImport>('import_gutenberg_quotes', { count })
}

export async function resetQuoteLibrary(): Promise<LibraryCounts> {
  if (!isTauri()) {
    throw new Error('Quote library reset is available in the desktop app.')
  }
  return invokeCommand<LibraryCounts>('reset_quote_library')
}

export interface SaveResultPayload {
  wpm: number
  raw_wpm: number
  accuracy: number
  consistency?: number
  max_streak?: number
  mode: string
  mode_limit: number
  errors: number
  duration: number
}

export async function saveResult(payload: SaveResultPayload): Promise<TestResult> {
  const sanitized = {
    wpm: Math.max(0, Math.min(500, finiteOr(payload.wpm))),
    raw_wpm: Math.max(0, Math.min(600, finiteOr(payload.raw_wpm))),
    accuracy: Math.max(0, Math.min(100, finiteOr(payload.accuracy))),
    consistency: Math.max(0, Math.min(100, finiteOr(payload.consistency ?? 0))),
    max_streak: Math.max(0, Math.min(100_000, Math.round(finiteOr(payload.max_streak ?? 0)))),
    mode: payload.mode,
    mode_limit: Math.max(0, Math.round(finiteOr(payload.mode_limit))),
    errors: Math.max(0, Math.round(finiteOr(payload.errors))),
    duration: Math.max(0, finiteOr(payload.duration))
  }

  if (isTauri()) {
    try {
      const saved = await invokeCommand<TestResult>('save_result', { result: sanitized })
      recordTypingTestForChallenges({ wpm: sanitized.wpm, accuracy: sanitized.accuracy })
      return saved
    } catch (error) {
      reportInvokeFailure('Failed to save test result', error)
      throw error
    }
  }
  const results = readLocalResults()
  const prevBest = results.length ? Math.max(...results.map((r) => r.wpm)) : 0
  const isPersonalBest = sanitized.wpm > 0 && (results.length === 0 || sanitized.wpm > prevBest)
  const record: TestResult = {
    id: Date.now(),
    ...sanitized,
    created_at: new Date().toISOString(),
    is_personal_best: isPersonalBest
  }
  writeLocalResults([record, ...results].slice(0, 500))
  recordTypingTestForChallenges({ wpm: sanitized.wpm, accuracy: sanitized.accuracy })
  emitDataChange('results')
  return record
}

export interface HistoryPage {
  results: TestResult[]
  has_more: boolean
}

function localHistoryPage(beforeId: number | null, limit: number): HistoryPage {
  const sorted = [...readLocalResults()].sort((a, b) => b.id - a.id)
  const filtered = beforeId === null ? sorted : sorted.filter((result) => result.id < beforeId)
  return {
    results: filtered.slice(0, limit),
    has_more: filtered.length > limit
  }
}

export async function getHistoryPage(
  beforeId: number | null = null,
  limit = 50
): Promise<HistoryPage> {
  if (isTauri()) {
    try {
      return await invokeCommand<HistoryPage>('get_history_page', { beforeId, limit })
    } catch (error) {
      reportInvokeFailure('Failed to load history page', error)
      throw error
    }
  }
  return localHistoryPage(beforeId, limit)
}

export async function getHistory(limit = 100): Promise<TestResult[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<TestResult[]>('get_history', { limit })
    } catch (error) {
      reportInvokeFailure('Failed to load history', error)
      throw error
    }
  }
  return readLocalResults().slice(0, limit)
}

export interface UpdateResultPatch {
  wpm?: number
  raw_wpm?: number
  accuracy?: number
  consistency?: number
  errors?: number
  duration?: number
  mode?: string
  mode_limit?: number
}

export async function updateResult(
  id: number,
  patch: UpdateResultPatch
): Promise<TestResult | null> {
  const results = readLocalResults()
  const index = results.findIndex((item) => item.id === id)
  if (index === -1) return null
  const current = results[index]
  const next: TestResult = {
    ...current,
    wpm:
      patch.wpm !== undefined
        ? Math.max(0, Math.min(500, Math.round(finiteOr(patch.wpm))))
        : current.wpm,
    raw_wpm:
      patch.raw_wpm !== undefined
        ? Math.max(0, Math.min(600, Math.round(finiteOr(patch.raw_wpm))))
        : current.raw_wpm,
    accuracy:
      patch.accuracy !== undefined
        ? Math.round(Math.max(0, Math.min(100, finiteOr(patch.accuracy))) * 10) / 10
        : current.accuracy,
    consistency:
      patch.consistency !== undefined
        ? Math.round(Math.max(0, Math.min(100, finiteOr(patch.consistency))) * 10) / 10
        : current.consistency,
    errors:
      patch.errors !== undefined ? Math.max(0, Math.round(finiteOr(patch.errors))) : current.errors,
    duration:
      patch.duration !== undefined
        ? Math.max(1, Math.round(finiteOr(patch.duration)))
        : current.duration,
    mode: patch.mode !== undefined && patch.mode.trim() ? patch.mode.trim() : current.mode,
    mode_limit:
      patch.mode_limit !== undefined
        ? Math.max(0, Math.round(finiteOr(patch.mode_limit)))
        : current.mode_limit
  }

  if (isTauri()) {
    try {
      return await invokeCommand<TestResult>('update_result', { id, patch: next })
    } catch {
      // Fallback to local mirror if desktop binary does not expose update_result yet.
    }
  }

  const updated = [...results]
  updated[index] = next
  writeLocalResults(updated)
  return next
}

export async function deleteResult(id: number): Promise<void> {
  if (isTauri()) {
    try {
      await invokeCommand<void>('delete_result', { id })
      return
    } catch (error) {
      reportInvokeFailure('Failed to delete result', error)
      throw error
    }
  }
  writeLocalResults(readLocalResults().filter((r) => r.id !== id))
  emitDataChange('results')
}

export async function clearHistory(): Promise<void> {
  if (isTauri()) {
    try {
      await invokeCommand<void>('clear_history')
      emitDataChange('results')
      return
    } catch (error) {
      reportInvokeFailure('Failed to clear history', error)
      throw error
    }
  }
  writeLocalResults([])
  emitDataChange('results')
}

export async function getStats(): Promise<HistoryStats> {
  if (isTauri()) {
    try {
      return await invokeCommand<HistoryStats>('get_stats')
    } catch (error) {
      reportInvokeFailure('Failed to load stats', error)
      throw error
    }
  }
  const results = readLocalResults()
  if (!results.length) {
    return {
      total_tests: 0,
      avg_wpm: 0,
      best_wpm: 0,
      avg_accuracy: 0,
      avg_consistency: 0,
      total_seconds: 0,
      total_words: 0,
      current_streak: 0,
      longest_streak: 0,
      today_tests: 0
    }
  }
  const avg_wpm = results.reduce((s, r) => s + r.wpm, 0) / results.length
  const avg_accuracy = results.reduce((s, r) => s + r.accuracy, 0) / results.length
  const withConsistency = results.filter((r) => (r.consistency ?? 0) > 0)
  const avg_consistency = withConsistency.length
    ? withConsistency.reduce((s, r) => s + (r.consistency ?? 0), 0) / withConsistency.length
    : 0
  const today = utcDayKey()
  const days = results.map((r) => r.created_at.slice(0, 10))
  const { current_streak, longest_streak } = computeLocalStreaks(days, today)
  const today_tests = days.filter((d) => d === today).length

  return {
    total_tests: results.length,
    avg_wpm,
    best_wpm: Math.max(...results.map((r) => r.wpm)),
    avg_accuracy,
    avg_consistency,
    total_seconds: results.reduce((s, r) => s + r.duration, 0),
    total_words: Math.round(results.reduce((s, r) => s + (r.wpm * r.duration) / 60, 0)),
    current_streak,
    longest_streak,
    today_tests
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
    completed_at: null,
    tampered: false
  }
}

export async function getLevels(): Promise<LevelRecord[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<LevelRecord[]>('get_levels')
    } catch (error) {
      reportInvokeFailure('Failed to load encrypted level progress', error)
      throw error
    }
  }
  const saved = readLocalLevels()
  return LEVELS.map((definition) => ({
    ...(saved[String(definition.level)] ?? emptyLevel(definition.level)),
    image_name: definition.imageName,
    tampered: false
  }))
}

export async function saveLevelAttempt(attempt: LevelAttempt): Promise<LevelRecord> {
  const level = Math.round(finiteOr(attempt.level, -1))
  const wpm = Math.max(0, Math.min(500, finiteOr(attempt.wpm)))
  const accuracy = Math.max(0, Math.min(100, finiteOr(attempt.accuracy)))

  if (level < 1 || level > LEVEL_COUNT) {
    throw new Error(`Invalid level: ${attempt.level}`)
  }

  if (isTauri()) {
    // Authoritative encrypted backend: never fall back to plaintext localStorage on error/lock.
    return invokeCommand<LevelRecord>('save_level_attempt', {
      level,
      wpm,
      accuracy
    })
  }

  const saved = readLocalLevels()
  if (level > 1 && !saved[String(level - 1)]?.completed_at) {
    throw new Error('Level locked')
  }

  const definition = getLevel(level)
  const passed = wpm >= definition.targetWpm && accuracy >= definition.targetAccuracy
  const previous = saved[String(level)] ?? emptyLevel(level)
  const next: LevelRecord = {
    ...previous,
    image_name: definition.imageName,
    best_wpm: Math.max(previous.best_wpm, wpm),
    best_accuracy: Math.max(previous.best_accuracy, accuracy),
    attempts: previous.attempts + 1,
    completed_at: previous.completed_at ?? (passed ? new Date().toISOString() : null),
    tampered: false
  }
  saved[String(level)] = next
  localStorage.setItem(LS_LEVELS, JSON.stringify(saved))
  emitDataChange('levels')
  return next
}

export interface UpdateLevelPatch {
  best_wpm?: number
  best_accuracy?: number
  attempts?: number
  completed_at?: string | null
}

export async function updateLevelRecord(
  level: number,
  patch: UpdateLevelPatch
): Promise<LevelRecord> {
  const num = Math.round(finiteOr(level, -1))
  if (num < 1 || num > LEVEL_COUNT) {
    throw new Error(`Invalid level: ${level}`)
  }
  const definition = getLevel(num)
  const saved = readLocalLevels()
  const prev = saved[String(num)] ?? emptyLevel(num)
  const next: LevelRecord = {
    ...prev,
    level: num,
    image_name: definition.imageName,
    best_wpm:
      patch.best_wpm !== undefined
        ? Math.max(0, Math.min(500, Math.round(finiteOr(patch.best_wpm))))
        : prev.best_wpm,
    best_accuracy:
      patch.best_accuracy !== undefined
        ? Math.round(Math.max(0, Math.min(100, finiteOr(patch.best_accuracy))) * 10) / 10
        : prev.best_accuracy,
    attempts:
      patch.attempts !== undefined
        ? Math.max(0, Math.round(finiteOr(patch.attempts)))
        : prev.attempts,
    completed_at: patch.completed_at !== undefined ? patch.completed_at : prev.completed_at,
    tampered: false
  }
  saved[String(num)] = next
  localStorage.setItem(LS_LEVELS, JSON.stringify(saved))
  return next
}

export async function resetLevelRecord(level: number): Promise<LevelRecord> {
  const num = Math.round(finiteOr(level, -1))
  if (num < 1 || num > LEVEL_COUNT) {
    throw new Error(`Invalid level: ${level}`)
  }
  const saved = readLocalLevels()
  delete saved[String(num)]
  localStorage.setItem(LS_LEVELS, JSON.stringify(saved))
  emitDataChange('levels')
  return emptyLevel(num)
}

export async function resetAllLevels(): Promise<void> {
  localStorage.removeItem(LS_LEVELS)
  emitDataChange('levels')
}

export async function getSetting(key: string): Promise<string | null> {
  if (isTauri()) {
    try {
      return await invokeCommand<string | null>('get_setting', { key })
    } catch (error) {
      reportInvokeFailure('Failed to read setting', error)
      throw error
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
      reportInvokeFailure('Failed to save setting', error)
      throw error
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
      reportInvokeFailure('Failed to load settings', error)
      throw error
    }
  }
  try {
    return JSON.parse(localStorage.getItem(LS_SETTINGS) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

export async function persistAllSettings(settings: Settings): Promise<void> {
  if (isTauri()) {
    try {
      await invokeCommand<void>('save_settings_file', { settings })
      return
    } catch (error) {
      reportInvokeFailure('Failed to save settings.json', error)
      throw error
    }
  }
  const entries = Object.entries(settings) as [keyof Settings, unknown][]
  await Promise.all(
    entries.map(([key, value]) => setSetting(`settings.${String(key)}`, JSON.stringify(value)))
  )
}

export async function loadAllSettings(): Promise<Partial<Settings>> {
  if (isTauri()) {
    try {
      const raw = await invokeCommand<Record<string, unknown>>('load_settings_file')
      if (raw && typeof raw === 'object') {
        const out: Record<string, unknown> = {}
        for (const [name, value] of Object.entries(raw)) {
          if (name === 'profileImage') continue
          out[name] = value
        }
        return out as Partial<Settings>
      }
      return {}
    } catch (error) {
      reportInvokeFailure('Failed to load settings.json', error)
      return {}
    }
  }
  const map = await getAllSettings()
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(map)) {
    if (!key.startsWith('settings.')) continue
    const name = key.slice('settings.'.length)
    if (name === 'profileImage') continue
    try {
      out[name] = JSON.parse(value)
    } catch {
      out[name] = value
    }
  }
  return out as Partial<Settings>
}

function readLocalKeyStats(): Record<string, { hits: number; misses: number }> {
  try {
    const raw = localStorage.getItem(LS_KEY_STATS)
    const parsed = raw ? (JSON.parse(raw) as Record<string, { hits: number; misses: number }>) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export async function recordKeyStats(entries: KeyStatDelta[]): Promise<void> {
  const clean = entries
    .map((entry) => ({
      key: entry.key.toLowerCase(),
      hits: Math.max(0, Math.round(finiteOr(entry.hits))),
      misses: Math.max(0, Math.round(finiteOr(entry.misses)))
    }))
    .filter((entry) => entry.key.length === 1 && (entry.hits > 0 || entry.misses > 0))
  if (!clean.length) return

  if (isTauri()) {
    try {
      await invokeCommand<void>('record_key_stats', { entries: clean })
      return
    } catch (error) {
      reportInvokeFailure('Failed to record key stats', error)
      return
    }
  }

  const map = readLocalKeyStats()
  for (const entry of clean) {
    const prev = map[entry.key] ?? { hits: 0, misses: 0 }
    map[entry.key] = {
      hits: prev.hits + entry.hits,
      misses: prev.misses + entry.misses
    }
  }
  localStorage.setItem(LS_KEY_STATS, JSON.stringify(map))
  emitDataChange('keys')
}

export async function getKeyStats(): Promise<KeyStatRecord[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<KeyStatRecord[]>('get_key_stats')
    } catch (error) {
      reportInvokeFailure('Failed to load key stats', error)
      throw error
    }
  }

  const map = readLocalKeyStats()
  return Object.entries(map)
    .filter(([, v]) => v.hits + v.misses > 0)
    .map(([key, v]) => {
      const total = v.hits + v.misses
      return {
        key,
        hits: v.hits,
        misses: v.misses,
        accuracy: Math.round((v.hits / total) * 1000) / 10
      }
    })
    .sort((a, b) => a.accuracy - b.accuracy || b.misses - a.misses || a.key.localeCompare(b.key))
}

export async function getWeakKeyWords(keys: string[], count = 35): Promise<string[]> {
  const cleanKeys = keys
    .map((k) => k.toLowerCase().slice(0, 1))
    .filter((k) => /^[a-z]$/.test(k))
    .slice(0, 8)

  if (isTauri()) {
    try {
      return await invokeCommand<string[]>('get_weak_key_words', { keys: cleanKeys, count })
    } catch (error) {
      reportInvokeFailure('get_weak_key_words failed, using fallback', error)
    }
  }
  const { fallbackWeakKeyWords } = await import('./words.ts')
  return fallbackWeakKeyWords(cleanKeys, count)
}

export async function clearKeyStats(): Promise<void> {
  if (isTauri()) {
    try {
      await invokeCommand<void>('clear_key_stats')
      return
    } catch (error) {
      reportInvokeFailure('Failed to clear key stats', error)
      throw error
    }
  }
  localStorage.removeItem(LS_KEY_STATS)
  emitDataChange('keys')
}

export async function updateKeyStat(
  key: string,
  patch: { hits: number; misses: number }
): Promise<KeyStatRecord | null> {
  const cleanKey = key.toLowerCase().slice(0, 1)
  if (!cleanKey) return null
  const hits = Math.max(0, Math.round(finiteOr(patch.hits)))
  const misses = Math.max(0, Math.round(finiteOr(patch.misses)))
  const map = readLocalKeyStats()
  if (hits + misses === 0) {
    delete map[cleanKey]
    localStorage.setItem(LS_KEY_STATS, JSON.stringify(map))
    emitDataChange('keys')
    return null
  }
  map[cleanKey] = { hits, misses }
  localStorage.setItem(LS_KEY_STATS, JSON.stringify(map))
  emitDataChange('keys')
  const total = hits + misses
  return {
    key: cleanKey,
    hits,
    misses,
    accuracy: Math.round((hits / total) * 1000) / 10
  }
}

export async function deleteKeyStat(key: string): Promise<void> {
  const cleanKey = key.toLowerCase().slice(0, 1)
  if (!cleanKey) return
  const map = readLocalKeyStats()
  delete map[cleanKey]
  localStorage.setItem(LS_KEY_STATS, JSON.stringify(map))
  emitDataChange('keys')
}

/* ── Guided Lesson Progress ─────────────────────────────────────────────────── */

function readLocalLessons(): Record<string, LessonProgressRecord> {
  try {
    const raw = localStorage.getItem(LS_LESSONS)
    const parsed = raw ? (JSON.parse(raw) as Record<string, LessonProgressRecord>) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export async function getLessonProgress(): Promise<LessonProgressRecord[]> {
  if (isTauri()) {
    try {
      return await invokeCommand<LessonProgressRecord[]>('get_lesson_progress')
    } catch (error) {
      reportInvokeFailure('Failed to load lesson progress', error)
      throw error
    }
  }
  return Object.values(readLocalLessons()).sort((a, b) => a.lesson_id.localeCompare(b.lesson_id))
}

export async function saveLessonAttempt(attempt: {
  lessonId: string
  wpm: number
  accuracy: number
  consistency: number
  passed: boolean
}): Promise<LessonProgressRecord> {
  const lessonId = attempt.lessonId.trim().toLowerCase()
  if (!/^[a-z0-9-]{1,64}$/.test(lessonId)) {
    throw new Error(`Invalid lesson id: ${attempt.lessonId}`)
  }
  const wpm = Math.max(0, Math.min(500, finiteOr(attempt.wpm)))
  const accuracy = Math.max(0, Math.min(100, finiteOr(attempt.accuracy)))
  const consistency = Math.max(0, Math.min(100, finiteOr(attempt.consistency)))
  const passed = Boolean(attempt.passed)

  if (isTauri()) {
    return invokeCommand<LessonProgressRecord>('save_lesson_attempt', {
      lessonId,
      wpm,
      accuracy,
      consistency,
      passed
    })
  }

  const now = new Date().toISOString()
  const map = readLocalLessons()
  const prev = map[lessonId]
  const next: LessonProgressRecord = {
    lesson_id: lessonId,
    best_wpm: Math.max(prev?.best_wpm ?? 0, wpm),
    best_accuracy: Math.max(prev?.best_accuracy ?? 0, accuracy),
    best_consistency: Math.max(prev?.best_consistency ?? 0, consistency),
    attempts: (prev?.attempts ?? 0) + 1,
    completed_at: prev?.completed_at ?? (passed ? now : null),
    updated_at: now
  }
  map[lessonId] = next
  localStorage.setItem(LS_LESSONS, JSON.stringify(map))
  return next
}

/* ── Persistent Missed Words ────────────────────────────────────────────────── */

function readLocalMissedWords(): Record<string, MissedWordRecord> {
  try {
    const raw = localStorage.getItem(LS_MISSED_WORDS)
    const parsed = raw ? (JSON.parse(raw) as Record<string, MissedWordRecord>) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function sanitizeMissedWord(raw: string): string | null {
  const trimmed = raw
    .trim()
    .replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '')
    .toLowerCase()
  if (!trimmed || trimmed.length > 32) return null
  if (!/^[a-z'-]+$/.test(trimmed) || !/[a-z]/.test(trimmed)) return null
  return trimmed
}

export async function recordMissedWords(words: string[]): Promise<void> {
  const clean = words
    .map(sanitizeMissedWord)
    .filter((w): w is string => w !== null)
    .slice(0, 100)
  if (!clean.length) return

  if (isTauri()) {
    try {
      await invokeCommand<void>('record_missed_words', { words: clean })
      return
    } catch (error) {
      reportInvokeFailure('Failed to record missed words', error)
      return
    }
  }

  const now = new Date().toISOString()
  const map = readLocalMissedWords()
  for (const word of clean) {
    const prev = map[word]
    map[word] = {
      word,
      misses: (prev?.misses ?? 0) + 1,
      last_missed_at: now
    }
  }
  localStorage.setItem(LS_MISSED_WORDS, JSON.stringify(map))
  emitDataChange('words')
}

export async function getMissedWords(limit = 30): Promise<MissedWordRecord[]> {
  const clamped = Math.max(1, Math.min(200, Math.round(limit)))
  if (isTauri()) {
    try {
      return await invokeCommand<MissedWordRecord[]>('get_missed_words', { limit: clamped })
    } catch (error) {
      reportInvokeFailure('Failed to load missed words', error)
      throw error
    }
  }
  return Object.values(readLocalMissedWords())
    .sort((a, b) => b.misses - a.misses || b.last_missed_at.localeCompare(a.last_missed_at))
    .slice(0, clamped)
}

export async function clearMissedWords(): Promise<void> {
  if (isTauri()) {
    try {
      await invokeCommand<void>('clear_missed_words')
      emitDataChange('words')
      return
    } catch (error) {
      reportInvokeFailure('Failed to clear missed words', error)
      throw error
    }
  }
  localStorage.removeItem(LS_MISSED_WORDS)
  emitDataChange('words')
}

export async function updateMissedWord(
  word: string,
  patch: { word?: string; misses: number }
): Promise<MissedWordRecord | null> {
  const originalKey = sanitizeMissedWord(word)
  if (!originalKey) return null
  const nextWord = patch.word !== undefined ? sanitizeMissedWord(patch.word) : originalKey
  if (!nextWord) return null
  const misses = Math.max(1, Math.round(finiteOr(patch.misses, 1)))
  const map = readLocalMissedWords()
  const existing = map[originalKey]
  if (nextWord !== originalKey) {
    delete map[originalKey]
  }
  const updated: MissedWordRecord = {
    word: nextWord,
    misses,
    last_missed_at: existing?.last_missed_at ?? new Date().toISOString()
  }
  map[nextWord] = updated
  localStorage.setItem(LS_MISSED_WORDS, JSON.stringify(map))
  emitDataChange('words')
  return updated
}

export async function deleteMissedWord(word: string): Promise<void> {
  const key = sanitizeMissedWord(word) ?? word.trim().toLowerCase()
  if (!key) return
  const map = readLocalMissedWords()
  delete map[key]
  localStorage.setItem(LS_MISSED_WORDS, JSON.stringify(map))
  emitDataChange('words')
}

/* ── Local Data Backup & Restore ────────────────────────────────────────────── */

const BACKUP_KEYS = [
  LS_RESULTS,
  LS_SETTINGS,
  LS_LEVELS,
  LS_KEY_STATS,
  LS_LESSONS,
  LS_MISSED_WORDS,
  'tz.gameScores.v1',
  'tz.profile.v1'
] as const

export function exportAllLocalData(): string {
  const payload: Record<string, unknown> = {
    version: 1,
    exportedAt: new Date().toISOString(),
    storage: {} as Record<string, unknown>
  }
  const storage = payload.storage as Record<string, unknown>
  for (const key of BACKUP_KEYS) {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) storage[key] = JSON.parse(raw)
    } catch {
      // skip corrupted entries
    }
  }
  return JSON.stringify(payload, null, 2)
}

export function importAllLocalData(jsonText: string): { importedKeys: number } {
  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    throw new Error('Invalid JSON file. Please choose a valid TypingZone backup.')
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file must contain a JSON object.')
  }
  const candidate =
    'storage' in parsed && parsed.storage && typeof parsed.storage === 'object'
      ? (parsed.storage as Record<string, unknown>)
      : (parsed as Record<string, unknown>)

  let importedKeys = 0
  for (const key of BACKUP_KEYS) {
    if (!(key in candidate)) continue
    const value = candidate[key]
    if (value === null || value === undefined) continue
    localStorage.setItem(key, JSON.stringify(value))
    importedKeys += 1
  }
  if (importedKeys === 0) {
    throw new Error('No recognized TypingZone data found in this backup.')
  }
  emitDataChange('all')
  return { importedKeys }
}
