/**
 * Profile-avatar level unlock rules for arcade games.
 *
 * Difficulty curve:
 * - Levels 1-5:   Easy      (8+ words, low WPM/acc targets, no combo gate)
 * - Levels 6-10:  Moderate  (12+ words, rising WPM/acc, combo >= 3)
 * - Levels 11-20: Hard      (18+ words, 30-57 WPM, 95% acc, combo >= 6)
 * - Levels 21-30: Very Hard (25+ words, 60-87 WPM, 97% acc, combo >= 12)
 */

import { getLevel, LEVEL_COUNT } from '../lib/levels'
import type { ArcadeLevelRequirement, GameMetrics, LevelUnlockOutcome } from './types'

export function getArcadeLevelRequirement(levelNumber: number): ArcadeLevelRequirement {
  const def = getLevel(levelNumber)

  if (def.level <= 5) {
    return {
      level: def.level,
      tierLabel: 'Easy',
      minWpm: def.targetWpm,
      minAccuracy: def.targetAccuracy,
      minWords: 8,
      minCombo: 0
    }
  }

  if (def.level <= 10) {
    return {
      level: def.level,
      tierLabel: 'Moderate',
      minWpm: def.targetWpm,
      minAccuracy: def.targetAccuracy,
      minWords: 12,
      minCombo: 3
    }
  }

  if (def.level <= 20) {
    return {
      level: def.level,
      tierLabel: 'Hard',
      minWpm: def.targetWpm,
      minAccuracy: def.targetAccuracy,
      minWords: 18,
      minCombo: 6
    }
  }

  return {
    level: def.level,
    tierLabel: 'Very Hard',
    minWpm: def.targetWpm,
    minAccuracy: def.targetAccuracy,
    minWords: 25,
    minCombo: 12
  }
}

export function evaluateArcadeLevelUnlock(
  levelNumber: number,
  metrics: Pick<GameMetrics, 'wpm' | 'accuracy' | 'wordsCleared' | 'maxCombo'>
): LevelUnlockOutcome {
  const requirement = getArcadeLevelRequirement(levelNumber)
  const missing: string[] = []

  if (metrics.wordsCleared < requirement.minWords) {
    missing.push(`${requirement.minWords} words`)
  }
  if (metrics.wpm < requirement.minWpm) {
    missing.push(`${requirement.minWpm} WPM`)
  }
  if (metrics.accuracy < requirement.minAccuracy) {
    missing.push(`${requirement.minAccuracy}% acc`)
  }
  if (requirement.minCombo > 0 && metrics.maxCombo < requirement.minCombo) {
    missing.push(`${requirement.minCombo}× combo`)
  }

  const unlocked = missing.length === 0
  const nextDef =
    levelNumber < LEVEL_COUNT ? getLevel(levelNumber + 1) : getLevel(LEVEL_COUNT)

  return {
    evaluatedLevel: requirement.level,
    unlocked,
    nextLevelName: unlocked ? nextDef.name : null,
    requirement,
    reason: unlocked ? undefined : `Need ${missing.join(' · ')}`
  }
}
