import raw from '../data/words.json'
import type { Difficulty } from '../types'

type Json = { [key: string]: unknown }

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

const beginner = flatten(data.beginner).filter((w) => w.split(/\s+/).length === 1)
const intermediate = flatten(data.intermediate).filter((w) => w.split(/\s+/).length === 1)
const advanced = flatten(data.advanced).filter((w) => w.split(/\s+/).length === 1)
const mixed = [...new Set([...beginner, ...intermediate, ...advanced])]

const quotes: Record<string, string[]> = {
  easy: flatten((data.sentences as Json)?.easy),
  medium: flatten((data.sentences as Json)?.medium),
  hard: flatten((data.sentences as Json)?.hard)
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

export function fallbackQuote(difficulty: Difficulty): string {
  const key = difficulty === 'beginner' ? 'easy' : difficulty === 'advanced' ? 'hard' : 'medium'
  const pool = quotes[key]?.length ? quotes[key] : Object.values(quotes).flat()
  if (!pool.length) {
    return 'Practice makes progress — type with rhythm, breathe, and let the words flow.'
  }
  return pool[Math.floor(Math.random() * pool.length)]
}

export const FALLBACK_POOL_SIZE = mixed.length
