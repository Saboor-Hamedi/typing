import type { Settings } from '../types'

const PUNCTUATION = ['.', '.', '.', ',', ',', '!', '?', ';', ':']

function capitalize(word: string): string {
  if (!word) return word
  return word.charAt(0).toUpperCase() + word.slice(1)
}

/**
 * Applies Monkeytype-style modifiers to a raw word list.
 * Punctuation: occasionally ends a "sentence" and capitalizes the next word.
 * Numbers: replaces occasional words with numeric tokens.
 */
export function decorateWords(
  words: string[],
  options: Pick<Settings, 'punctuation' | 'numbers'>
): string[] {
  const result = [...words]

  if (options.numbers) {
    for (let i = 0; i < result.length; i++) {
      if (Math.random() < 0.08) {
        const value = Math.floor(Math.random() * 10000)
        result[i] = String(value)
      }
    }
  }

  if (options.punctuation) {
    let capitalizeNext = true
    for (let i = 0; i < result.length; i++) {
      if (capitalizeNext) result[i] = capitalize(result[i])

      const isLast = i === result.length - 1
      if (Math.random() < 0.12 || isLast) {
        const mark = PUNCTUATION[Math.floor(Math.random() * PUNCTUATION.length)]
        result[i] = result[i] + mark
        capitalizeNext = true
      } else {
        capitalizeNext = false
      }
    }
  }

  return result
}
