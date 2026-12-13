/**
 * Separate per-game high score persistence backed by SQLite in Tauri desktop
 * mode, with an instant localStorage cache/fallback for browser previews.
 */

import { isTauri } from '../lib/api'
import { emitDataChange } from '../lib/dataBus'
import type { GameHighScore, GameId, GameMetrics } from './types'

const STORAGE_KEY = 'tz.gameScores.v1'

export const ALL_GAME_IDS: GameId[] = [
  'flame-jumper',
  'neon-snake',
  'brick-breaker',
  'dodge-storm',
  'raindrops',
  'street-racer',
  'cyber-duel',
  'rooftop-runner',
  'sky-tower',
  'code-terminal',
  'falling-words',
  'speed-blitz',
  'memory-flash',
  'core-defense',
  'anagram-burst',
  'word-chain',
  'track-runner',
  'boss-raid',
  'mirror-mind',
  'pulse-cadence'
]

export const EMPTY_HIGH_SCORE: GameHighScore = {
  bestScore: 0,
  bestWpm: 0,
  bestCombo: 0,
  bestWords: 0,
  plays: 0,
  isFavorite: false,
  updatedAt: null
}

interface SqliteGameScoreRow {
  game_id: string
  best_score: number
  best_wpm: number
  best_combo: number
  best_words: number
  plays: number
  is_favorite: boolean
  updated_at: string
}

function defaultStore(): Record<GameId, GameHighScore> {
  const store = {} as Record<GameId, GameHighScore>
  for (const id of ALL_GAME_IDS) {
    store[id] = { ...EMPTY_HIGH_SCORE }
  }
  return store
}

function writeCache(store: Record<GameId, GameHighScore>): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(store))
    emitDataChange('games')
  } catch {
    // ignore storage failures
  }
}

export function loadGameScores(): Record<GameId, GameHighScore> {
  const base = defaultStore()
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY)
    if (!raw) return base
    const parsed = JSON.parse(raw) as Partial<Record<GameId, Partial<GameHighScore>>>
    for (const id of ALL_GAME_IDS) {
      const entry = parsed[id]
      if (!entry) continue
      base[id] = {
        bestScore: Number(entry.bestScore) || 0,
        bestWpm: Number(entry.bestWpm) || 0,
        bestCombo: Number(entry.bestCombo) || 0,
        bestWords: Number(entry.bestWords) || 0,
        plays: Number(entry.plays) || 0,
        isFavorite: Boolean(entry.isFavorite),
        updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : null
      }
    }
  } catch {
    // ignore storage failures
  }
  return base
}

export function getGameHighScore(gameId: GameId): GameHighScore {
  return loadGameScores()[gameId] ?? { ...EMPTY_HIGH_SCORE }
}

export function recordGameScore(
  gameId: GameId,
  metrics: Pick<GameMetrics, 'score' | 'wpm' | 'maxCombo' | 'wordsCleared'>
): { record: GameHighScore; isNewBest: boolean } {
  const store = loadGameScores()
  const prev = store[gameId] ?? { ...EMPTY_HIGH_SCORE }
  const isNewBest = metrics.score > 0 && metrics.score > prev.bestScore
  const next: GameHighScore = {
    bestScore: Math.max(prev.bestScore, metrics.score),
    bestWpm: Math.max(prev.bestWpm, metrics.wpm),
    bestCombo: Math.max(prev.bestCombo, metrics.maxCombo),
    bestWords: Math.max(prev.bestWords, metrics.wordsCleared),
    plays: prev.plays + 1,
    isFavorite: prev.isFavorite,
    updatedAt: new Date().toISOString()
  }
  store[gameId] = next
  writeCache(store)
  return { record: next, isNewBest }
}

export function toggleFavoriteGame(gameId: GameId): GameHighScore {
  const store = loadGameScores()
  const prev = store[gameId] ?? { ...EMPTY_HIGH_SCORE }
  const next: GameHighScore = {
    ...prev,
    isFavorite: !prev.isFavorite,
    updatedAt: new Date().toISOString()
  }
  store[gameId] = next
  writeCache(store)
  return next
}

export interface UpdateGameScorePatch {
  bestScore?: number
  bestWpm?: number
  bestCombo?: number
  bestWords?: number
  plays?: number
  isFavorite?: boolean
}

export function updateGameScore(gameId: GameId, patch: UpdateGameScorePatch): GameHighScore {
  const store = loadGameScores()
  const prev = store[gameId] ?? { ...EMPTY_HIGH_SCORE }
  const next: GameHighScore = {
    bestScore:
      patch.bestScore !== undefined
        ? Math.max(0, Math.round(Number(patch.bestScore) || 0))
        : prev.bestScore,
    bestWpm:
      patch.bestWpm !== undefined
        ? Math.max(0, Math.min(500, Math.round(Number(patch.bestWpm) || 0)))
        : prev.bestWpm,
    bestCombo:
      patch.bestCombo !== undefined
        ? Math.max(0, Math.round(Number(patch.bestCombo) || 0))
        : prev.bestCombo,
    bestWords:
      patch.bestWords !== undefined
        ? Math.max(0, Math.round(Number(patch.bestWords) || 0))
        : prev.bestWords,
    plays:
      patch.plays !== undefined ? Math.max(0, Math.round(Number(patch.plays) || 0)) : prev.plays,
    isFavorite: patch.isFavorite !== undefined ? Boolean(patch.isFavorite) : prev.isFavorite,
    updatedAt: new Date().toISOString()
  }
  store[gameId] = next
  writeCache(store)
  return next
}

export function resetGameScore(gameId: GameId): GameHighScore {
  const store = loadGameScores()
  const empty: GameHighScore = { ...EMPTY_HIGH_SCORE }
  store[gameId] = empty
  writeCache(store)
  return empty
}

export function clearGameScores(): void {
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY)
    emitDataChange('games')
  } catch {
    // ignore storage failures
  }
}

/** Pull authoritative game scores from SQLite when running in Tauri. */
export async function syncGameScoresFromDb(): Promise<Record<GameId, GameHighScore>> {
  const store = loadGameScores()
  if (!isTauri()) return store
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    const rows = await invoke<SqliteGameScoreRow[]>('get_game_scores')
    for (const row of rows) {
      if (!(row.game_id in store)) continue
      const id = row.game_id as GameId
      store[id] = {
        bestScore: Math.max(store[id].bestScore, Math.round(row.best_score)),
        bestWpm: Math.max(store[id].bestWpm, Math.round(row.best_wpm)),
        bestCombo: Math.max(store[id].bestCombo, Math.round(row.best_combo)),
        bestWords: Math.max(store[id].bestWords, Math.round(row.best_words)),
        plays: Math.max(store[id].plays, Math.round(row.plays)),
        isFavorite: Boolean(row.is_favorite),
        updatedAt: row.updated_at || store[id].updatedAt
      }
    }
    writeCache(store)
  } catch {
    // keep cached values if SQLite invoke fails
  }
  return store
}

/** Persist a finished run into the Tauri SQLite game_scores table. */
export async function persistGameScoreToDb(
  gameId: GameId,
  metrics: Pick<GameMetrics, 'score' | 'wpm' | 'maxCombo' | 'wordsCleared'>
): Promise<void> {
  if (!isTauri()) return
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke<SqliteGameScoreRow>('save_game_score', {
      gameId,
      score: Math.round(metrics.score),
      wpm: metrics.wpm,
      maxCombo: Math.round(metrics.maxCombo),
      wordsCleared: Math.round(metrics.wordsCleared)
    })
  } catch {
    // local cache already updated
  }
}

/** Toggle a game's favorite flag in SQLite + local cache. */
export async function toggleFavoriteGameInDb(gameId: GameId): Promise<GameHighScore> {
  const local = toggleFavoriteGame(gameId)
  if (!isTauri()) return local
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    const row = await invoke<SqliteGameScoreRow>('toggle_favorite_game', { gameId })
    const store = loadGameScores()
    store[gameId] = {
      ...store[gameId],
      isFavorite: Boolean(row.is_favorite),
      updatedAt: row.updated_at || store[gameId].updatedAt
    }
    writeCache(store)
    return store[gameId]
  } catch {
    return local
  }
}

/** Clear all arcade game scores in SQLite + local cache. */
export async function clearGameScoresInDb(): Promise<void> {
  clearGameScores()
  if (!isTauri()) return
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke('clear_game_scores')
  } catch {
    // ignore
  }
}
