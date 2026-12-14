/**
 * Daily Challenges & Speedrun Bounties engine.
 * Generates 3 deterministic date-seeded daily objectives spanning Arcade games
 * and Classic Typing, tracks live progress in localStorage, and broadcasts
 * updates over the shared dataBus.
 */

import { emitDataChange } from '../lib/dataBus.ts'
import type { GameId } from './types.ts'

export type DailyChallengeKind =
  | 'arcade_words'
  | 'boss_kills'
  | 'arcade_combo'
  | 'classic_accuracy'
  | 'speed_target'
  | 'sessions_played'

export interface DailyChallengeItem {
  id: string
  kind: DailyChallengeKind
  title: string
  detail: string
  scope: 'Arcade' | 'Shooters' | 'Classic' | 'Any Mode'
  target: number
  progress: number
  unit: string
  completed: boolean
}

export interface DailyChallengeSnapshot {
  dateKey: string
  challenges: DailyChallengeItem[]
  completedCount: number
  totalCount: number
  allCompleted: boolean
  streakDays: number
}

interface StoredDailyState {
  dateKey: string
  progress: Record<string, number>
  completedDates: string[]
}

const STORAGE_KEY = 'tz.dailyChallenges.v1'

interface ChallengeTemplate {
  id: string
  kind: DailyChallengeKind
  title: string
  detail: string
  scope: DailyChallengeItem['scope']
  target: number
  unit: string
}

const SLOT_A_POOL: ChallengeTemplate[] = [
  {
    id: 'arcade-words-25',
    kind: 'arcade_words',
    title: 'Arcade Warmup',
    detail: 'Clear 25 words across any arcade game',
    scope: 'Arcade',
    target: 25,
    unit: 'words'
  },
  {
    id: 'arcade-words-40',
    kind: 'arcade_words',
    title: 'Word Wave Clear',
    detail: 'Clear 40 words across any arcade game',
    scope: 'Arcade',
    target: 40,
    unit: 'words'
  },
  {
    id: 'boss-hunter-2',
    kind: 'boss_kills',
    title: 'Boss Hunter',
    detail: 'Defeat 2 armored wave bosses in shooters',
    scope: 'Shooters',
    target: 2,
    unit: 'bosses'
  }
]

const SLOT_B_POOL: ChallengeTemplate[] = [
  {
    id: 'combo-streak-10',
    kind: 'arcade_combo',
    title: 'Flow State',
    detail: 'Reach a 10× word combo streak in any game',
    scope: 'Arcade',
    target: 10,
    unit: '× combo'
  },
  {
    id: 'combo-streak-14',
    kind: 'arcade_combo',
    title: 'Unbroken Rhythm',
    detail: 'Reach a 14× word combo streak in any game',
    scope: 'Arcade',
    target: 14,
    unit: '× combo'
  },
  {
    id: 'classic-acc-96',
    kind: 'classic_accuracy',
    title: 'Clean Precision',
    detail: 'Finish a Classic Typing test at 96%+ accuracy',
    scope: 'Classic',
    target: 96,
    unit: '% acc'
  }
]

const SLOT_C_POOL: ChallengeTemplate[] = [
  {
    id: 'boss-slayer-1',
    kind: 'boss_kills',
    title: 'Armor Breaker',
    detail: 'Defeat a wave boss in any shooter or Aegis Fleet',
    scope: 'Shooters',
    target: 1,
    unit: 'boss'
  },
  {
    id: 'speed-run-55',
    kind: 'speed_target',
    title: 'Speedrun Pace',
    detail: 'Hit 55+ WPM in any arcade run or typing test',
    scope: 'Any Mode',
    target: 55,
    unit: 'WPM'
  },
  {
    id: 'sessions-3',
    kind: 'sessions_played',
    title: 'Daily Grind',
    detail: 'Complete 3 arcade runs or Classic tests today',
    scope: 'Any Mode',
    target: 3,
    unit: 'runs'
  }
]

function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function hashDateKey(dateKey: string): number {
  let hash = 2166136261
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return Math.abs(hash >>> 0)
}

function selectDailyTemplates(dateKey: string): ChallengeTemplate[] {
  const seed = hashDateKey(dateKey)
  const a = SLOT_A_POOL[seed % SLOT_A_POOL.length]
  const b = SLOT_B_POOL[Math.floor(seed / 7) % SLOT_B_POOL.length]
  let c = SLOT_C_POOL[Math.floor(seed / 19) % SLOT_C_POOL.length]
  // Avoid duplicate boss_kills on the same day
  if (a.kind === 'boss_kills' && c.kind === 'boss_kills') {
    c = SLOT_C_POOL[1]
  }
  return [a, b, c]
}

function computeStreakDays(completedDates: string[], todayKey: string): number {
  const unique = Array.from(new Set(completedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))))
  if (unique.length === 0) return 0
  const toDayNum = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000)
  const numSet = new Set(unique.map(toDayNum))
  const todayNum = toDayNum(todayKey)
  let cursor = numSet.has(todayNum) ? todayNum : numSet.has(todayNum - 1) ? todayNum - 1 : null
  let streak = 0
  while (cursor !== null && numSet.has(cursor)) {
    streak += 1
    cursor -= 1
  }
  return streak
}

function readState(dateKey: string): StoredDailyState {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredDailyState>
      const completedDates = Array.isArray(parsed.completedDates)
        ? parsed.completedDates.filter((d): d is string => typeof d === 'string')
        : []
      if (parsed.dateKey === dateKey && parsed.progress && typeof parsed.progress === 'object') {
        return {
          dateKey,
          progress: { ...parsed.progress },
          completedDates
        }
      }
      return {
        dateKey,
        progress: {},
        completedDates
      }
    }
  } catch {
    // ignore storage errors
  }
  return { dateKey, progress: {}, completedDates: [] }
}

function writeState(state: StoredDailyState): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore storage errors
  }
}

function buildSnapshot(state: StoredDailyState): DailyChallengeSnapshot {
  const templates = selectDailyTemplates(state.dateKey)
  const challenges: DailyChallengeItem[] = templates.map((tpl) => {
    const raw = Math.max(0, Math.floor(state.progress[tpl.id] ?? 0))
    const progress = Math.min(tpl.target, raw)
    return {
      ...tpl,
      progress,
      completed: progress >= tpl.target
    }
  })

  const completedCount = challenges.filter((c) => c.completed).length
  const allCompleted = completedCount === challenges.length && challenges.length > 0

  return {
    dateKey: state.dateKey,
    challenges,
    completedCount,
    totalCount: challenges.length,
    allCompleted,
    streakDays: computeStreakDays(state.completedDates, state.dateKey)
  }
}

function mutateDailyProgress(
  updater: (templates: ChallengeTemplate[], progress: Record<string, number>) => boolean
): DailyChallengeSnapshot {
  const dateKey = getLocalDateKey()
  const state = readState(dateKey)
  const templates = selectDailyTemplates(dateKey)
  const changed = updater(templates, state.progress)
  if (!changed) {
    return buildSnapshot(state)
  }

  const allDone = templates.every((tpl) => (state.progress[tpl.id] ?? 0) >= tpl.target)
  if (allDone && !state.completedDates.includes(dateKey)) {
    state.completedDates = [...state.completedDates, dateKey].slice(-120)
  }

  writeState(state)
  emitDataChange('games')
  return buildSnapshot(state)
}

export function loadDailyChallenges(date: Date = new Date()): DailyChallengeSnapshot {
  const dateKey = getLocalDateKey(date)
  const state = readState(dateKey)
  return buildSnapshot(state)
}

export function recordArcadeWordForChallenges(
  _gameId: GameId,
  combo: number
): DailyChallengeSnapshot {
  return mutateDailyProgress((templates, progress) => {
    let changed = false
    for (const tpl of templates) {
      if (tpl.kind === 'arcade_words') {
        const prev = progress[tpl.id] ?? 0
        if (prev < tpl.target) {
          progress[tpl.id] = Math.min(tpl.target, prev + 1)
          changed = true
        }
      } else if (tpl.kind === 'arcade_combo') {
        const prev = progress[tpl.id] ?? 0
        const next = Math.min(tpl.target, Math.max(prev, Math.floor(combo)))
        if (next > prev) {
          progress[tpl.id] = next
          changed = true
        }
      }
    }
    return changed
  })
}

export function recordBossKillForChallenges(_gameId: GameId): DailyChallengeSnapshot {
  return mutateDailyProgress((templates, progress) => {
    let changed = false
    for (const tpl of templates) {
      if (tpl.kind === 'boss_kills') {
        const prev = progress[tpl.id] ?? 0
        if (prev < tpl.target) {
          progress[tpl.id] = Math.min(tpl.target, prev + 1)
          changed = true
        }
      }
    }
    return changed
  })
}

export function recordArcadeRunForChallenges(
  _gameId: GameId,
  metrics: { wpm: number; accuracy: number; wordsCleared: number; maxCombo: number }
): DailyChallengeSnapshot {
  return mutateDailyProgress((templates, progress) => {
    let changed = false
    for (const tpl of templates) {
      if (tpl.kind === 'speed_target') {
        const prev = progress[tpl.id] ?? 0
        const next = Math.min(tpl.target, Math.max(prev, Math.round(metrics.wpm)))
        if (next > prev && metrics.wordsCleared >= 3) {
          progress[tpl.id] = next
          changed = true
        }
      } else if (tpl.kind === 'arcade_combo') {
        const prev = progress[tpl.id] ?? 0
        const next = Math.min(tpl.target, Math.max(prev, Math.floor(metrics.maxCombo)))
        if (next > prev) {
          progress[tpl.id] = next
          changed = true
        }
      } else if (tpl.kind === 'sessions_played' && metrics.wordsCleared >= 3) {
        const prev = progress[tpl.id] ?? 0
        if (prev < tpl.target) {
          progress[tpl.id] = Math.min(tpl.target, prev + 1)
          changed = true
        }
      }
    }
    return changed
  })
}

export function recordTypingTestForChallenges(result: {
  wpm: number
  accuracy: number
}): DailyChallengeSnapshot {
  return mutateDailyProgress((templates, progress) => {
    let changed = false
    for (const tpl of templates) {
      if (tpl.kind === 'classic_accuracy') {
        const prev = progress[tpl.id] ?? 0
        const next = Math.min(tpl.target, Math.max(prev, Math.round(result.accuracy)))
        if (next > prev) {
          progress[tpl.id] = next
          changed = true
        }
      } else if (tpl.kind === 'speed_target') {
        const prev = progress[tpl.id] ?? 0
        const next = Math.min(tpl.target, Math.max(prev, Math.round(result.wpm)))
        if (next > prev) {
          progress[tpl.id] = next
          changed = true
        }
      } else if (tpl.kind === 'sessions_played') {
        const prev = progress[tpl.id] ?? 0
        if (prev < tpl.target) {
          progress[tpl.id] = Math.min(tpl.target, prev + 1)
          changed = true
        }
      }
    }
    return changed
  })
}
