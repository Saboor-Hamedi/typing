import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  isTauri,
  getWords,
  getTimeWords,
  getQuote,
  getQuoteCount,
  getLibraryCounts,
  importGutenbergQuotes,
  resetQuoteLibrary,
  saveResult,
  getHistory,
  getHistoryPage,
  deleteResult,
  clearHistory,
  getStats,
  getLevels,
  saveLevelAttempt,
  getSetting,
  setSetting,
  getAllSettings,
  persistAllSettings,
  loadAllSettings,
  recordKeyStats,
  getKeyStats,
  getWeakKeyWords,
  clearKeyStats,
  getLessonProgress,
  saveLessonAttempt,
  recordMissedWords,
  getMissedWords,
  clearMissedWords
} from '../src/lib/api.ts'
import { FALLBACK_WORDS, FALLBACK_POOL_SIZE, FALLBACK_QUOTE_COUNT } from '../src/lib/words.ts'
import { DEFAULT_SETTINGS } from '../src/types.ts'
import { getFingerForCode } from '../src/components/typing/VirtualKeyboard.tsx'
import { readCanvasPalette, fitCanvasToContainer } from '../src/engine/canvasTheme.ts'
import { ALL_GAME_IDS } from '../src/engine/scores.ts'
import { GAMES } from '../src/components/games/registry.ts'
import { decorateWords } from '../src/lib/modifiers.ts'

function memoryStore() {
  const store = new Map()
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear()
  }
}

function browserEnv() {
  globalThis.localStorage = memoryStore()
  globalThis.window = {}
}

const today = () => new Date().toISOString().slice(0, 10)
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

test('extra api: fallback content helpers', async (t) => {
  browserEnv()
  await t.test('isTauri false in browser preview', () => {
    assert.equal(isTauri(), false)
    delete globalThis.window
    assert.equal(isTauri(), false)
    globalThis.window = {}
  })

  for (const difficulty of ['beginner', 'intermediate', 'advanced', 'mixed']) {
    for (const count of [0, 1, 10]) {
      await t.test(`getWords(${difficulty}, ${count})`, async () => {
        const words = await getWords(difficulty, count)
        assert.equal(words.length, count)
        assert.ok(words.every((word) => /^[a-z]+$/.test(word)))
      })
    }
    for (const count of [0, 5, 25]) {
      await t.test(`getTimeWords(${difficulty}, ${count})`, async () => {
        const words = await getTimeWords(difficulty, count)
        assert.equal(words.length, count)
        assert.ok(words.every((word) => word === word.toLowerCase()))
      })
    }
    for (const length of ['short', 'long']) {
      await t.test(`getQuote(${difficulty}, ${length})`, async () => {
        const quote = await getQuote(difficulty, length)
        const words = quote.split(/\s+/).length
        assert.equal(quote, quote.toLowerCase())
        if (length === 'short') assert.ok(words >= 7 && words <= 16)
        else assert.ok(words >= 17)
      })
    }
  }

  await t.test('getQuoteCount matches fallback pool', async () => {
    assert.equal(await getQuoteCount(), FALLBACK_QUOTE_COUNT)
  })
  await t.test('getLibraryCounts exposes numbers', async () => {
    const counts = await getLibraryCounts()
    assert.deepEqual(counts, {
      time: FALLBACK_QUOTE_COUNT,
      words: FALLBACK_POOL_SIZE,
      quotes: FALLBACK_QUOTE_COUNT
    })
  })
  await t.test('gutenberg sync is desktop only', async () => {
    await assert.rejects(() => importGutenbergQuotes(5), /desktop app/)
  })
  await t.test('library reset is desktop only', async () => {
    await assert.rejects(() => resetQuoteLibrary(), /desktop app/)
  })
})

test('extra api: result lifecycle, paging, and stats', async (t) => {
  browserEnv()

  await t.test('first result becomes personal best', async () => {
    browserEnv()
    const record = await saveResult({
      wpm: 42,
      raw_wpm: 50,
      accuracy: 96,
      consistency: 88,
      max_streak: 20,
      mode: 'words',
      mode_limit: 25,
      errors: 2,
      duration: 30
    })
    assert.equal(record.wpm, 42)
    assert.equal(record.is_personal_best, true)
    assert.equal(record.consistency, 88)
    assert.equal(typeof record.created_at, 'string')
  })

  await t.test('slower result is not a personal best', async () => {
    browserEnv()
    await saveResult({
      wpm: 42,
      raw_wpm: 45,
      accuracy: 95,
      mode: 'words',
      mode_limit: 25,
      errors: 2,
      duration: 30
    })
    const slower = await saveResult({
      wpm: 30,
      raw_wpm: 32,
      accuracy: 90,
      mode: 'words',
      mode_limit: 25,
      errors: 4,
      duration: 30
    })
    assert.equal(slower.is_personal_best, false)
  })

  await t.test('saveResult sanitizes hostile numbers', async () => {
    browserEnv()
    const record = await saveResult({
      wpm: Number.NaN,
      raw_wpm: Number.POSITIVE_INFINITY,
      accuracy: 500,
      consistency: -20,
      max_streak: Number.NaN,
      mode: 'words',
      mode_limit: -5,
      errors: -5,
      duration: Number.NaN
    })
    assert.equal(record.wpm, 0)
    assert.equal(record.raw_wpm, 0)
    assert.equal(record.accuracy, 100)
    assert.equal(record.consistency, 0)
    assert.equal(record.max_streak, 0)
    assert.equal(record.mode_limit, 0)
    assert.equal(record.errors, 0)
    assert.equal(record.duration, 0)
  })

  const seed = [
    {
      id: 3,
      wpm: 60,
      raw_wpm: 65,
      accuracy: 95,
      consistency: 80,
      max_streak: 30,
      mode: 'words',
      mode_limit: 25,
      errors: 1,
      duration: 60,
      created_at: `${today()}T10:00:00.000Z`
    },
    {
      id: 2,
      wpm: 40,
      raw_wpm: 44,
      accuracy: 90,
      consistency: 0,
      max_streak: 10,
      mode: 'time',
      mode_limit: 30,
      errors: 3,
      duration: 30,
      created_at: `${daysAgo(1)}T10:00:00.000Z`
    },
    {
      id: 1,
      wpm: 50,
      raw_wpm: 55,
      accuracy: 85,
      consistency: 90,
      max_streak: 20,
      mode: 'quote',
      mode_limit: 0,
      errors: 5,
      duration: 20,
      created_at: `${today()}T09:00:00.000Z`
    }
  ]

  await t.test('history pages walk backwards by id', async () => {
    browserEnv()
    globalThis.localStorage.setItem('tz.results', JSON.stringify(seed))
    const first = await getHistoryPage(null, 2)
    assert.deepEqual(
      first.results.map((r) => r.id),
      [3, 2]
    )
    assert.equal(first.has_more, true)
    const second = await getHistoryPage(2, 2)
    assert.deepEqual(
      second.results.map((r) => r.id),
      [1]
    )
    assert.equal(second.has_more, false)
    assert.equal((await getHistory(1)).length, 1)
    assert.equal((await getHistory()).length, 3)
  })

  await t.test('deleteResult removes one record', async () => {
    browserEnv()
    globalThis.localStorage.setItem('tz.results', JSON.stringify(seed))
    await deleteResult(2)
    const remaining = await getHistory()
    assert.deepEqual(
      remaining.map((r) => r.id),
      [3, 1]
    )
  })

  await t.test('clearHistory empties results and stats', async () => {
    browserEnv()
    globalThis.localStorage.setItem('tz.results', JSON.stringify(seed))
    await clearHistory()
    assert.deepEqual(await getHistory(), [])
    const stats = await getStats()
    assert.equal(stats.total_tests, 0)
    assert.equal(stats.best_wpm, 0)
  })

  await t.test('getStats aggregates seeded history', async () => {
    browserEnv()
    globalThis.localStorage.setItem('tz.results', JSON.stringify(seed))
    const stats = await getStats()
    assert.equal(stats.total_tests, 3)
    assert.equal(stats.best_wpm, 60)
    assert.equal(stats.today_tests, 2)
    assert.equal(stats.current_streak, 2)
    assert.equal(stats.longest_streak, 2)
    assert.equal(stats.total_seconds, 110)
    assert.equal(stats.avg_wpm, (60 + 40 + 50) / 3)
    assert.equal(stats.avg_accuracy, (95 + 90 + 85) / 3)
    assert.equal(stats.avg_consistency, (80 + 90) / 2)
    assert.equal(stats.total_words, Math.round((60 * 60 + 40 * 30 + 50 * 20) / 60))
  })
})

test('extra api: settings round-trip', async (t) => {
  browserEnv()

  await t.test('missing setting is null', async () => {
    assert.equal(await getSetting('settings.missing'), null)
  })

  await t.test('set and get a setting', async () => {
    await setSetting('settings.custom', 'hello')
    assert.equal(await getSetting('settings.custom'), 'hello')
    assert.equal((await getAllSettings())['settings.custom'], 'hello')
  })

  await t.test('persistAllSettings round-trips defaults', async () => {
    browserEnv()
    await persistAllSettings({ ...DEFAULT_SETTINGS })
    assert.deepEqual(await loadAllSettings(), { ...DEFAULT_SETTINGS })
  })

  await t.test('loadAllSettings ignores unrelated and deprecated keys', async () => {
    browserEnv()
    await setSetting('other.key', '1')
    await setSetting('settings.profileImage', '"old"')
    await setSetting('settings.mode', '"time"')
    const loaded = await loadAllSettings()
    assert.equal(loaded.mode, 'time')
    assert.equal('profileImage' in loaded, false)
    assert.equal('key' in loaded, false)
  })

  await t.test('corrupt settings JSON degrades safely', async () => {
    browserEnv()
    globalThis.localStorage.setItem('tz.settings', '{broken')
    assert.deepEqual(await getAllSettings(), {})
    assert.equal(await getSetting('settings.mode'), null)
  })
})

test('extra api: level attempts and locking', async (t) => {
  browserEnv()

  await t.test('fresh levels are all incomplete', async () => {
    const levels = await getLevels()
    assert.equal(levels.length, 30)
    assert.ok(levels.every((level) => level.completed_at === null))
    assert.ok(levels.every((level) => level.attempts === 0))
  })

  for (const level of [0, 31, -100]) {
    await t.test(`invalid level ${level} rejects`, async () => {
      await assert.rejects(
        () => saveLevelAttempt({ level, wpm: 50, accuracy: 99, passed: true }),
        /Invalid level/
      )
    })
  }

  await t.test('locked level rejects until predecessor completes', async () => {
    await assert.rejects(
      () => saveLevelAttempt({ level: 2, wpm: 50, accuracy: 99, passed: true }),
      /Level locked/
    )
  })

  await t.test('failing level 1 does not complete it', async () => {
    const attempt = await saveLevelAttempt({ level: 1, wpm: 0, accuracy: 0, passed: true })
    assert.equal(attempt.completed_at, null)
    assert.equal(attempt.attempts, 1)
    assert.equal(attempt.best_wpm, 0)
  })

  await t.test('passing level 1 completes and unlocks level 2', async () => {
    const attempt = await saveLevelAttempt({ level: 1, wpm: 30, accuracy: 100, passed: false })
    assert.ok(attempt.completed_at)
    const level2 = await saveLevelAttempt({ level: 2, wpm: 30, accuracy: 100, passed: true })
    assert.ok(level2.completed_at)
    const levels = await getLevels()
    assert.ok(levels[0].completed_at)
    assert.ok(levels[1].completed_at)
    assert.equal(levels[2].completed_at, null)
  })

  await t.test('attempt values are clamped', async () => {
    const attempt = await saveLevelAttempt({
      level: 1,
      wpm: Number.NaN,
      accuracy: 200,
      passed: false
    })
    assert.equal(Number.isFinite(attempt.best_wpm), true)
    assert.equal(attempt.best_accuracy, 100)
  })
})

test('extra api: key stats and weak-key drills', async (t) => {
  browserEnv()
  await clearKeyStats()

  await t.test('invalid entries are ignored', async () => {
    await recordKeyStats([
      { key: 'ab', hits: 5, misses: 1 },
      { key: '1', hits: 0, misses: 0 },
      { key: '', hits: 3, misses: 3 }
    ])
    assert.deepEqual(await getKeyStats(), [])
  })

  await t.test('stats accumulate and sort by accuracy', async () => {
    await recordKeyStats([
      { key: 'P', hits: 7, misses: 3 },
      { key: 'e', hits: 19, misses: 1 }
    ])
    const stats = await getKeyStats()
    assert.equal(stats.length, 2)
    assert.equal(stats[0].key, 'p')
    assert.equal(stats[0].accuracy, 70)
    assert.equal(stats[1].key, 'e')
    assert.equal(stats[1].accuracy, 95)
  })

  await t.test('recording again accumulates totals', async () => {
    await recordKeyStats([{ key: 'p', hits: 1, misses: 0 }])
    const p = (await getKeyStats()).find((entry) => entry.key === 'p')
    assert.equal(p.hits, 8)
    assert.equal(p.misses, 3)
    assert.equal(p.accuracy, 72.7)
  })

  for (const count of [1, 5, 25]) {
    await t.test(`getWeakKeyWords count ${count}`, async () => {
      const words = await getWeakKeyWords(['p'], count)
      assert.equal(words.length, count)
      assert.ok(words.every((word) => word.includes('p')))
    })
  }

  await t.test('weak-key input is filtered', async () => {
    const words = await getWeakKeyWords(['P', '!!', ''], 5)
    assert.equal(words.length, 5)
  })

  await t.test('clearKeyStats wipes everything', async () => {
    await clearKeyStats()
    assert.deepEqual(await getKeyStats(), [])
  })
})

test('extra api: lesson progress and missed words', async (t) => {
  browserEnv()

  await t.test('invalid lesson id rejects', async () => {
    await assert.rejects(
      () =>
        saveLessonAttempt({
          lessonId: 'bad id!',
          wpm: 20,
          accuracy: 90,
          consistency: 80,
          passed: true
        }),
      /Invalid lesson id/
    )
  })

  await t.test('lesson attempt completes and improves bests', async () => {
    const first = await saveLessonAttempt({
      lessonId: 'Home-Left',
      wpm: 20,
      accuracy: 90,
      consistency: 80,
      passed: true
    })
    assert.equal(first.lesson_id, 'home-left')
    assert.ok(first.completed_at)
    assert.equal(first.attempts, 1)

    const second = await saveLessonAttempt({
      lessonId: 'home-left',
      wpm: 30,
      accuracy: 95,
      consistency: 90,
      passed: false
    })
    assert.equal(second.attempts, 2)
    assert.equal(second.best_wpm, 30)
    assert.equal(second.best_accuracy, 95)
    assert.equal(second.best_consistency, 90)
    assert.equal(second.completed_at, first.completed_at)
  })

  await t.test('failed new lesson stays incomplete', async () => {
    const failed = await saveLessonAttempt({
      lessonId: 'home-right',
      wpm: 0,
      accuracy: 0,
      consistency: 0,
      passed: false
    })
    assert.equal(failed.completed_at, null)
  })

  await t.test('lesson progress is sorted by id', async () => {
    const progress = await getLessonProgress()
    const ids = progress.map((record) => record.lesson_id)
    assert.deepEqual(ids, [...ids].sort())
    assert.ok(ids.includes('home-left'))
    assert.ok(ids.includes('home-right'))
  })

  await t.test('missed words are sanitized and ranked', async () => {
    await recordMissedWords(['Mail', 'mail', 'Typing!!', '', 'x'.repeat(33), '123'])
    const missed = await getMissedWords(10)
    assert.equal(missed[0].word, 'mail')
    assert.equal(missed[0].misses, 2)
    assert.equal(missed[1].word, 'typing')
    assert.equal(missed[1].misses, 1)
  })

  for (const limit of [0, -5, 1, 999]) {
    await t.test(`getMissedWords limit ${limit}`, async () => {
      const missed = await getMissedWords(limit)
      assert.ok(missed.length <= 200)
    })
  }

  await t.test('clearMissedWords empties the list', async () => {
    await clearMissedWords()
    assert.deepEqual(await getMissedWords(10), [])
  })
})

test('extra canvas: palette defaults and canvas sizing', async (t) => {
  const originalWindow = globalThis.window
  const originalDocument = globalThis.document
  const originalGetComputedStyle = globalThis.getComputedStyle

  try {
    delete globalThis.window
    await t.test('palette defaults without window', () => {
      const palette = readCanvasPalette()
      assert.deepEqual(Object.keys(palette).sort(), [
        'accent',
        'bg',
        'elevated',
        'error',
        'line',
        'sub',
        'surface',
        'text'
      ])
      assert.equal(palette.bg, '#0a0b0e')
      assert.equal(palette.accent, '#f2c14e')
    })

    await t.test('palette reads CSS variables with fallbacks', () => {
      globalThis.window = {}
      globalThis.document = { documentElement: {} }
      const values = { '--c-bg': '#111111', '--c-accent': '#abcdef' }
      globalThis.getComputedStyle = () => ({
        getPropertyValue: (name) => values[name] ?? ''
      })
      const palette = readCanvasPalette()
      assert.equal(palette.bg, '#111111')
      assert.equal(palette.accent, '#abcdef')
      assert.equal(palette.text, '#e9ebf1')
    })

    await t.test('canvas is resized with capped device pixel ratio', () => {
      globalThis.window = { devicePixelRatio: 3 }
      let transform = null
      const canvas = {
        width: 0,
        height: 0,
        getBoundingClientRect: () => ({ width: 500, height: 300 }),
        getContext: () => ({
          setTransform: (...args) => {
            transform = args
          }
        })
      }
      const result = fitCanvasToContainer(canvas)
      assert.equal(result.width, 500)
      assert.equal(result.height, 300)
      assert.equal(canvas.width, 1000)
      assert.equal(canvas.height, 600)
      assert.deepEqual(transform, [2, 0, 0, 2, 0, 0])
    })

    await t.test('tiny canvases clamp to minimum size', () => {
      globalThis.window = { devicePixelRatio: 1 }
      const canvas = {
        width: 0,
        height: 0,
        getBoundingClientRect: () => ({ width: 10, height: 10 }),
        getContext: () => null
      }
      const result = fitCanvasToContainer(canvas)
      assert.equal(result.width, 300)
      assert.equal(result.height, 240)
      assert.equal(result.ctx, null)
    })
  } finally {
    globalThis.window = originalWindow
    globalThis.document = originalDocument
    globalThis.getComputedStyle = originalGetComputedStyle
  }
})

test('extra virtual keyboard: exhaustive finger map', async (t) => {
  const mapping = {
    Backquote: 'l-pinky',
    Digit1: 'l-pinky',
    Digit2: 'l-ring',
    Digit3: 'l-middle',
    Digit4: 'l-index',
    Digit5: 'l-index',
    Digit6: 'r-index',
    Digit7: 'r-index',
    Digit8: 'r-middle',
    Digit9: 'r-ring',
    Digit0: 'r-pinky',
    Minus: 'r-pinky',
    Equal: 'r-pinky',
    Backspace: 'r-pinky',
    Tab: 'l-pinky',
    KeyQ: 'l-pinky',
    KeyW: 'l-ring',
    KeyE: 'l-middle',
    KeyR: 'l-index',
    KeyT: 'l-index',
    KeyY: 'r-index',
    KeyU: 'r-index',
    KeyI: 'r-middle',
    KeyO: 'r-ring',
    KeyP: 'r-pinky',
    BracketLeft: 'r-pinky',
    BracketRight: 'r-pinky',
    Backslash: 'r-pinky',
    CapsLock: 'l-pinky',
    KeyA: 'l-pinky',
    KeyS: 'l-ring',
    KeyD: 'l-middle',
    KeyF: 'l-index',
    KeyG: 'l-index',
    KeyH: 'r-index',
    KeyJ: 'r-index',
    KeyK: 'r-middle',
    KeyL: 'r-ring',
    Semicolon: 'r-pinky',
    Quote: 'r-pinky',
    Enter: 'r-pinky',
    ShiftLeft: 'l-pinky',
    KeyZ: 'l-pinky',
    KeyX: 'l-ring',
    KeyC: 'l-middle',
    KeyV: 'l-index',
    KeyB: 'l-index',
    KeyN: 'r-index',
    KeyM: 'r-index',
    Comma: 'r-middle',
    Period: 'r-ring',
    Slash: 'r-pinky',
    ShiftRight: 'r-pinky',
    ControlLeft: 'l-pinky',
    AltLeft: 'l-pinky',
    Space: 'thumb',
    AltRight: 'r-pinky',
    ControlRight: 'r-pinky'
  }

  for (const [code, finger] of Object.entries(mapping)) {
    await t.test(`finger ${code}`, () => {
      assert.equal(getFingerForCode(code), finger)
    })
  }

  for (const code of ['KeyUnknown', 'F1', '', 'keya', 'Digit11']) {
    await t.test(`unmapped ${JSON.stringify(code)}`, () => {
      assert.equal(getFingerForCode(code), undefined)
    })
  }
})

test('extra registry: metadata and game folders', async (t) => {
  await t.test('registry matches score ids', () => {
    assert.equal(GAMES.length, ALL_GAME_IDS.length)
    assert.deepEqual([...GAMES.map((game) => game.id)].sort(), [...ALL_GAME_IDS].sort())
  })

  await t.test('game ids are unique', () => {
    const ids = GAMES.map((game) => game.id)
    assert.equal(new Set(ids).size, ids.length)
  })

  for (const game of GAMES) {
    await t.test(`metadata ${game.id}`, () => {
      assert.ok(game.title.length > 0)
      assert.ok(game.tagline.length > 0)
      assert.ok(game.description.length > 0)
      assert.ok(game.accentBadge.length > 0)
      assert.ok(Array.isArray(game.rules) && game.rules.length >= 1)
      assert.ok(game.rules.every((rule) => typeof rule === 'string' && rule.length > 0))
      assert.equal(
        fs.existsSync(path.resolve('src/components/games', game.id)),
        true,
        `missing folder for ${game.id}`
      )
    })
  }
})

test('extra words: every pool entry satisfies the contract', async (t) => {
  for (const [difficulty, words] of Object.entries(FALLBACK_WORDS)) {
    for (const [index, word] of words.entries()) {
      await t.test(`pool ${difficulty} #${index} ${JSON.stringify(word)}`, () => {
        assert.match(word, /^[a-z]{2,14}$/)
      })
    }
  }

  await t.test('mixed pool is the unique union of tiers', () => {
    const union = new Set([
      ...FALLBACK_WORDS.beginner,
      ...FALLBACK_WORDS.intermediate,
      ...FALLBACK_WORDS.advanced
    ])
    assert.equal(union.size, FALLBACK_WORDS.mixed.length)
    assert.ok(FALLBACK_WORDS.mixed.every((word) => union.has(word)))
  })
})

test('extra texts: every passage is usable', async (t) => {
  const texts = JSON.parse(fs.readFileSync(path.resolve('src/data/texts.json'), 'utf8'))
  let total = 0
  for (const key of ['easy', 'medium', 'hard']) {
    await t.test(`text pool ${key} exists`, () => {
      assert.ok(Array.isArray(texts[key]) && texts[key].length > 0)
    })
    for (const [index, passage] of texts[key].entries()) {
      total += 1
      await t.test(`passage ${key} #${index}`, () => {
        assert.equal(typeof passage, 'string')
        assert.ok(passage.trim().length > 10)
        assert.ok(passage.trim().split(/\s+/).length >= 3)
      })
    }
  }
  await t.test('passage total matches fallback quote count', () => {
    assert.equal(total, FALLBACK_QUOTE_COUNT)
  })
})

test('extra modifiers: deterministic random branches', async (t) => {
  const originalRandom = Math.random
  try {
    await t.test('punctuation marks the final word only when random is high', () => {
      Math.random = () => 0.99
      const result = decorateWords(['alpha', 'beta'], { punctuation: true, numbers: false })
      assert.equal(result[0], 'alpha')
      assert.match(result[1], /^beta[.,!?;:]$/)
    })

    await t.test('numbers replace words when random is low', () => {
      Math.random = () => 0
      const result = decorateWords(['alpha', 'beta'], { punctuation: false, numbers: true })
      assert.deepEqual(result, ['0', '0'])
    })

    await t.test('no modifiers keeps words lowercase', () => {
      Math.random = () => 0
      const result = decorateWords(['Alpha', 'BETA'], { punctuation: false, numbers: false })
      assert.deepEqual(result, ['alpha', 'beta'])
    })
  } finally {
    Math.random = originalRandom
  }
})

test('extra rust: migrations, capabilities, and config invariants', async (t) => {
  const lib = fs.readFileSync(path.resolve('src-tauri/src/lib.rs'), 'utf8')
  await t.test('schema version is declared', () => {
    assert.match(lib, /const SCHEMA_VERSION: i64 = \d+;/)
  })

  const tables = [
    'levels',
    'level_attempts',
    'words',
    'quotes',
    'time_texts',
    'results',
    'settings',
    'key_stats',
    'lesson_progress',
    'missed_words',
    'daily_activity',
    'game_scores'
  ]
  for (const table of tables) {
    await t.test(`schema table ${table}`, () => {
      assert.ok(lib.includes(`CREATE TABLE IF NOT EXISTS ${table}`))
    })
  }

  const commands = [
    'get_game_scores',
    'save_game_score',
    'toggle_favorite_game',
    'clear_game_scores'
  ]
  for (const command of commands) {
    await t.test(`game command ${command}`, () => {
      assert.ok(lib.includes(command))
    })
  }

  await t.test('plaintext settings key is migrated away', () => {
    assert.ok(lib.includes("DELETE FROM settings WHERE key = 'settings.profileImage'"))
  })
  await t.test('schema migrations bump user_version', () => {
    assert.ok(lib.includes('PRAGMA user_version'))
    assert.ok(lib.includes('pragma_update'))
  })

  const capabilities = JSON.parse(
    fs.readFileSync(path.resolve('src-tauri/capabilities/default.json'), 'utf8')
  )
  await t.test('capabilities target the main window', () => {
    assert.equal(capabilities.identifier, 'default')
    assert.deepEqual(capabilities.windows, ['main'])
  })
  for (const permission of [
    'core:default',
    'core:window:allow-minimize',
    'core:window:allow-close',
    'updater:default',
    'process:allow-restart'
  ]) {
    await t.test(`capability ${permission}`, () => {
      assert.ok(capabilities.permissions.includes(permission))
    })
  }

  const conf = JSON.parse(fs.readFileSync(path.resolve('src-tauri/tauri.conf.json'), 'utf8'))
  await t.test('tauri identifier is stable', () => {
    assert.equal(conf.identifier, 'com.typingzone.app')
  })
  await t.test('csp blocks frames and objects', () => {
    const csp = conf.app.security.csp
    assert.ok(csp.includes("object-src 'none'"))
    assert.ok(csp.includes("frame-ancestors 'none'"))
    assert.ok(csp.includes("default-src 'self'"))
  })
  await t.test('updater endpoint and public key are configured', () => {
    const updater = conf.plugins.updater
    assert.ok(updater.endpoints.some((endpoint) => endpoint.includes('github.com')))
    assert.ok(updater.pubkey.length > 20)
  })
  await t.test('no duplicate bundled resources', () => {
    assert.equal(conf.bundle?.resources, undefined)
  })
})
