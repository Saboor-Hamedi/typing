import raw from '../data/words.json' with { type: 'json' }
import texts from '../data/texts.json' with { type: 'json' }
import type { Difficulty, QuoteLength } from '../types'

type Json = { [key: string]: unknown }

function cleanLowercaseQuote(rawText: string): string {
  return rawText
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '.')
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanLowercasePassage(rawText: string): string {
  return rawText
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[^a-z'\s]+/g, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/^'+|'+$/g, ''))
    .filter(Boolean)
    .join(' ')
}

function flatten(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) flatten(item, out)
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value as Json)) flatten(item, out)
  } else if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed) out.push(trimmed)
  }
  return out
}

const data = raw as Json

const beginner = flatten(data.beginner)
  .map((w) => w.toLowerCase())
  .filter((w) => /^[a-z]{2,14}$/.test(w))
const intermediate = flatten(data.intermediate)
  .map((w) => w.toLowerCase())
  .filter((w) => /^[a-z]{2,14}$/.test(w))
const advanced = flatten(data.advanced)
  .map((w) => w.toLowerCase())
  .filter((w) => /^[a-z]{2,14}$/.test(w))
const mixed = [...new Set([...beginner, ...intermediate, ...advanced])]

const quotes: Record<string, string[]> = {
  easy: flatten(texts.easy).map(cleanLowercaseQuote).filter(Boolean),
  medium: flatten(texts.medium).map(cleanLowercaseQuote).filter(Boolean),
  hard: flatten(texts.hard).map(cleanLowercaseQuote).filter(Boolean)
}

const timePassages: Record<string, string[]> = {
  easy: flatten(texts.easy).map(cleanLowercasePassage).filter(Boolean),
  medium: flatten(texts.medium).map(cleanLowercasePassage).filter(Boolean),
  hard: flatten(texts.hard).map(cleanLowercasePassage).filter(Boolean)
}

export const FALLBACK_WORDS: Record<Difficulty, string[]> = {
  beginner,
  intermediate,
  advanced,
  mixed
}

export function fallbackWords(difficulty: Difficulty, count: number): string[] {
  const pool = FALLBACK_WORDS[difficulty]?.length ? FALLBACK_WORDS[difficulty] : mixed
  const out: string[] = []
  let last = ''
  for (let i = 0; i < count; i++) {
    let word = pool[Math.floor(Math.random() * pool.length)] ?? 'the'
    let guard = 0
    while (word === last && guard++ < 8 && pool.length > 1) {
      word = pool[Math.floor(Math.random() * pool.length)]
    }
    last = word
    out.push(word)
  }
  return out
}

export function fallbackTimeWords(difficulty: Difficulty, count: number): string[] {
  const key = difficulty === 'beginner' ? 'easy' : difficulty === 'advanced' ? 'hard' : 'medium'
  const pool = timePassages[key]?.length ? timePassages[key] : Object.values(timePassages).flat()
  const out: string[] = []
  if (pool.length) {
    while (out.length < count) {
      const passage = pool[Math.floor(Math.random() * pool.length)]
      for (const word of passage.split(/\s+/)) {
        if (!word) continue
        out.push(word)
        if (out.length >= count) break
      }
    }
    return out
  }
  return fallbackWords(difficulty, count)
}

function matchesQuoteLength(quote: string, length: QuoteLength): boolean {
  const wordCount = quote.split(/\s+/).length
  return length === 'short' ? wordCount >= 7 && wordCount <= 16 : wordCount >= 17
}

export function fallbackQuote(difficulty: Difficulty, length: QuoteLength = 'short'): string {
  const key = difficulty === 'beginner' ? 'easy' : difficulty === 'advanced' ? 'hard' : 'medium'
  const matchingDifficulty = quotes[key]?.filter((quote) => matchesQuoteLength(quote, length)) ?? []
  const matchingAnyDifficulty = Object.values(quotes)
    .flat()
    .filter((quote) => matchesQuoteLength(quote, length))
  const pool = matchingDifficulty.length ? matchingDifficulty : matchingAnyDifficulty
  if (!pool.length) {
    return length === 'short'
      ? 'practice makes progress. type with rhythm, breathe, and let the words flow.'
      : 'a steady practice routine makes difficult skills feel familiar. begin with patience, keep your eyes on the words, and let a calm rhythm guide each movement until the whole passage flows naturally.'
  }
  return pool[Math.floor(Math.random() * pool.length)]
}

export function fallbackWeakKeyWords(keys: string[], count: number): string[] {
  const target = keys.map((k) => k.toLowerCase()).filter((k) => /^[a-z]$/.test(k))
  if (!target.length) return fallbackWords('mixed', count)

  const scored = mixed
    .map((word) => {
      let score = 0
      for (const ch of word) {
        if (target.includes(ch)) score += 1
      }
      return { word, score }
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)

  if (!scored.length) return fallbackWords('mixed', count)
  const top = scored.slice(0, Math.max(40, count * 3)).map((item) => item.word)
  const out: string[] = []
  let last = ''
  for (let i = 0; i < count; i += 1) {
    let pick = top[Math.floor(Math.random() * top.length)]
    let guard = 0
    while (pick === last && guard++ < 6 && top.length > 1) {
      pick = top[Math.floor(Math.random() * top.length)]
    }
    last = pick
    out.push(pick)
  }
  return out
}

export const FALLBACK_POOL_SIZE = mixed.length
export const FALLBACK_QUOTE_COUNT = quotes.easy.length + quotes.medium.length + quotes.hard.length
