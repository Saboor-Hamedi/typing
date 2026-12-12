import type { Settings } from '../types'

const PUNCTUATION = ['.', '.', '.', ',', ',', '!', '?', ';', ':']

/**
 * Applies optional typing modifiers while keeping base text clean lowercase.
 * Capitalization is controlled directly via Caps Lock in the typing engine.
 */
export function decorateWords(
  words: string[],
  options: Pick<Settings, 'punctuation' | 'numbers'>
): string[] {
  const result = words.map((word) => word.toLowerCase())

  if (options.numbers) {
    for (let i = 0; i < result.length; i++) {
      if (Math.random() < 0.08) {
        const value = Math.floor(Math.random() * 10000)
        result[i] = String(value)
      }
    }
  }

  if (options.punctuation) {
    for (let i = 0; i < result.length; i++) {
      const isLast = i === result.length - 1
      if (Math.random() < 0.12 || isLast) {
        const mark = PUNCTUATION[Math.floor(Math.random() * PUNCTUATION.length)]
        result[i] = result[i] + mark
      }
    }
  }

  return result
}
