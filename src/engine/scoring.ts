/**
 * Shared arcade scoring helpers with finite-number guards so corrupt or edge-case
 * runtime values can never produce NaN/Infinity scores or WPM.
 */

function safeFinite(value: number, fallback = 0): number {
  return Number.isFinite(value) ? value : fallback
}

export function computeMultiplier(combo: number): number {
  const safeCombo = safeFinite(combo, 0)
  if (safeCombo <= 0) return 1
  return 1 + Math.min(4, Math.floor(safeCombo / 5))
}

export function computeWordScore(wordLength: number, combo: number, bonusPoints = 0): number {
  const base = Math.max(1, safeFinite(wordLength, 1)) * 10
  const multiplier = computeMultiplier(combo)
  return Math.round((base + Math.max(0, safeFinite(bonusPoints, 0))) * multiplier)
}

export function computeAccuracy(correctChars: number, totalChars: number): number {
  const safeTotal = safeFinite(totalChars, 0)
  if (safeTotal <= 0) return 100
  const safeCorrect = safeFinite(correctChars, 0)
  return Math.max(0, Math.min(100, Math.round((safeCorrect / safeTotal) * 100)))
}

export function computeLiveWpm(correctChars: number, elapsedSeconds: number): number {
  const safeCorrect = safeFinite(correctChars, 0)
  const safeElapsed = safeFinite(elapsedSeconds, 0)
  if (safeCorrect <= 0 || safeElapsed < 0.5) return 0
  return Math.max(0, Math.round(safeCorrect / 5 / (safeElapsed / 60)))
}

export function computeWaveLevel(wordsCleared: number): number {
  return 1 + Math.floor(Math.max(0, safeFinite(wordsCleared, 0)) / 8)
}
