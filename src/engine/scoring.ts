export function computeMultiplier(combo: number): number {
  if (combo <= 0) return 1
  return 1 + Math.min(4, Math.floor(combo / 5))
}

export function computeWordScore(
  wordLength: number,
  combo: number,
  bonusPoints = 0
): number {
  const base = Math.max(1, wordLength) * 10
  const multiplier = computeMultiplier(combo)
  return Math.round((base + Math.max(0, bonusPoints)) * multiplier)
}

export function computeAccuracy(correctChars: number, totalChars: number): number {
  if (totalChars <= 0) return 100
  return Math.max(0, Math.min(100, Math.round((correctChars / totalChars) * 100)))
}

export function computeLiveWpm(correctChars: number, elapsedSeconds: number): number {
  if (correctChars <= 0 || elapsedSeconds < 0.5) return 0
  return Math.round(correctChars / 5 / (elapsedSeconds / 60))
}

export function computeWaveLevel(wordsCleared: number): number {
  return 1 + Math.floor(Math.max(0, wordsCleared) / 8)
}
