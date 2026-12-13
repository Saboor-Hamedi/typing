/**
 * Core type contracts shared by the typing game engine and all 14 arcade games.
 */

export type GameId =
  | 'flame-jumper'
  | 'neon-snake'
  | 'brick-breaker'
  | 'dodge-storm'
  | 'raindrops'
  | 'street-racer'
  | 'cyber-duel'
  | 'rooftop-runner'
  | 'sky-tower'
  | 'code-terminal'
  | 'falling-words'
  | 'speed-blitz'
  | 'memory-flash'
  | 'core-defense'
  | 'anagram-burst'
  | 'word-chain'
  | 'track-runner'
  | 'boss-raid'
  | 'mirror-mind'
  | 'pulse-cadence'

export type GameStatus = 'idle' | 'playing' | 'paused' | 'gameover'

export interface GameMeta {
  id: GameId
  title: string
  tagline: string
  description: string
  rules: string[]
  accentBadge: string
}

export interface GameMetrics {
  score: number
  combo: number
  maxCombo: number
  multiplier: number
  wordsCleared: number
  correctChars: number
  totalChars: number
  accuracy: number
  wpm: number
  elapsed: number
  lives: number
  maxLives: number
  level: number
}

export interface GameHighScore {
  bestScore: number
  bestWpm: number
  bestCombo: number
  bestWords: number
  plays: number
  isFavorite: boolean
  updatedAt: string | null
}

/** Requirement tier for unlocking a profile level from an endless game run. */
export interface ArcadeLevelRequirement {
  level: number
  tierLabel: 'Easy' | 'Moderate' | 'Hard' | 'Very Hard'
  minWpm: number
  minAccuracy: number
  minWords: number
  minCombo: number
}

/** Outcome of evaluating a finished game run against the active profile level. */
export interface LevelUnlockOutcome {
  evaluatedLevel: number
  unlocked: boolean
  nextLevelName: string | null
  requirement: ArcadeLevelRequirement
  reason?: string
}

export type ArcadePace = 'chill' | 'standard' | 'pro'

/** Transient HUD feedback event emitted by the shared engine for all 20 games. */
export interface GameFeedbackEvent {
  id: number
  kind: 'clear' | 'waveup' | 'damage' | 'milestone' | 'heal' | 'powerup'
  label?: string
}
