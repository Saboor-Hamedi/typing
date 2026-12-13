/**
 * Shared offline word dispenser used by every arcade typing game.
 * Supports length bounds, starting-letter filtering (for Word Chain),
 * and collision avoidance (for multi-word games like Falling Words & Core Defense).
 */

import { FALLBACK_WORDS } from '../lib/words'
import type { Difficulty } from '../types'

export interface WordPickOptions {
  minLength?: number
  maxLength?: number
  startsWith?: string
  excludeFirstLetters?: Iterable<string>
  excludeWords?: Iterable<string>
}

export interface WordDispenser {
  next: (options?: WordPickOptions) => string
  reset: () => void
}

export function createWordDispenser(difficulty: Difficulty = 'mixed'): WordDispenser {
  const source = FALLBACK_WORDS[difficulty]?.length
    ? FALLBACK_WORDS[difficulty]
    : FALLBACK_WORDS.mixed
  const recent: string[] = []

  const next = (options: WordPickOptions = {}): string => {
    const minLength = options.minLength ?? 3
    const maxLength = options.maxLength ?? 12
    const requiredStart = options.startsWith?.toLowerCase()
    const blockedLetters = new Set(
      Array.from(options.excludeFirstLetters ?? [], (ch) => ch.toLowerCase())
    )
    const blockedWords = new Set(
      Array.from(options.excludeWords ?? [], (w) => w.toLowerCase())
    )
    const recentSet = new Set(recent)

    // Filter by requested length and optional starting letter first
    const byLength = source.filter(
      (word) =>
        word.length >= minLength &&
        word.length <= maxLength &&
        (!requiredStart || word.startsWith(requiredStart))
    )
    const byStartOnly =
      byLength.length > 0
        ? byLength
        : requiredStart
          ? source.filter((word) => word.startsWith(requiredStart))
          : source
    const basePool = byStartOnly.length > 0 ? byStartOnly : source

    const strictPool = basePool.filter(
      (word) =>
        !blockedWords.has(word) &&
        !recentSet.has(word) &&
        !blockedLetters.has(word[0] ?? '')
    )

    const fallbackPool =
      strictPool.length > 0
        ? strictPool
        : basePool.filter((word) => !blockedWords.has(word) && !blockedLetters.has(word[0] ?? ''))

    const finalPool = fallbackPool.length > 0 ? fallbackPool : basePool
    const pick = finalPool[Math.floor(Math.random() * finalPool.length)] ?? 'focus'

    recent.push(pick)
    if (recent.length > 24) recent.shift()
    return pick
  }

  const reset = () => {
    recent.length = 0
  }

  return { next, reset }
}
