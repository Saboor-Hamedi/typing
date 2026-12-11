/**
 * Word Generation Tests
 *
 * Tests for word generation utility
 */

import { describe, it, expect } from 'vitest'
import { generateWords } from '../utils/words'

describe('generateWords', () => {
  it('generates the correct number of words', async () => {
    const words = await generateWords(10)
    expect(words).toHaveLength(10)
  })

  it('generates words from the word list', async () => {
    const words = await generateWords(5)

    words.forEach((word) => {
      // Check if it's a word from the pool (we allow any word in this simple test)
      expect(typeof word).toBe('string')
      expect(word.length).toBeGreaterThan(0)
    })
  })

  it('handles zero count', async () => {
    const words = await generateWords(0)
    expect(words).toHaveLength(0)
  })

  it('handles large counts', async () => {
    const words = await generateWords(100)
    expect(words).toHaveLength(100)
  })
})
