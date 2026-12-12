const SENTENCE_END_RE = /[.!?]["']?$/

export function capitalizeFirstLetter(word: string): string {
  const lower = word.toLowerCase()
  const idx = lower.search(/[a-z]/)
  if (idx === -1) return lower
  return lower.slice(0, idx) + lower[idx].toUpperCase() + lower.slice(idx + 1)
}

export function shouldCapitalizeAt(words: string[], index: number): boolean {
  if (index === 0) return true
  const prev = words[index - 1]
  return Boolean(prev && SENTENCE_END_RE.test(prev))
}

/**
 * Applies standard sentence capitalization:
 * - Beginning of text (word 0)
 * - First word after a full stop / sentence end (., !, ?)
 * All other words stay clean lowercase.
 */
export function applySentenceCase(words: string[], capitalize: boolean): string[] {
  if (!capitalize) return words.map((word) => word.toLowerCase())
  return words.map((word, index) =>
    shouldCapitalizeAt(words, index) ? capitalizeFirstLetter(word) : word.toLowerCase()
  )
}

/**
 * Updates only the untyped portion of remaining words when Caps Lock toggles mid-test,
 * preserving everything already typed.
 */
export function applySentenceCaseToRemaining(
  currentWords: string[],
  typedWords: string[],
  activeIndex: number,
  capitalize: boolean
): string[] {
  let changed = false
  const next = currentWords.map((word, index) => {
    if (index < activeIndex) return word
    const target =
      capitalize && shouldCapitalizeAt(currentWords, index)
        ? capitalizeFirstLetter(word)
        : word.toLowerCase()

    if (index === activeIndex) {
      const typedLen = typedWords[index]?.length ?? 0
      const updated = word.slice(0, typedLen) + target.slice(typedLen)
      if (updated !== word) changed = true
      return updated
    }

    if (target !== word) changed = true
    return target
  })
  return changed ? next : currentWords
}
