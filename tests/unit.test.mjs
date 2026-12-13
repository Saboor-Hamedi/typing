import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { clamp, formatTime, formatDuration, timeAgo, cn } from '../src/lib/utils.ts'
import { THEMES, DEFAULT_THEME, normalizeThemeId, getTheme } from '../src/lib/themes.ts'
import { CARET_STYLES } from '../src/lib/carets.ts'
import { SOUND_PROFILES } from '../src/lib/sound.ts'
import { LEVELS, LEVEL_COUNT, getLevel, levelImageSrc, levelTier } from '../src/lib/levels.ts'
import {
  applySentenceCase,
  applySentenceCaseToRemaining,
  capitalizeFirstLetter,
  shouldCapitalizeAt
} from '../src/lib/capitalize.ts'
import { decorateWords } from '../src/lib/modifiers.ts'
import {
  FALLBACK_WORDS,
  fallbackWords,
  fallbackTimeWords,
  fallbackQuote,
  fallbackWeakKeyWords,
  FALLBACK_POOL_SIZE,
  FALLBACK_QUOTE_COUNT
} from '../src/lib/words.ts'
import {
  LESSONS,
  LESSON_STAGES,
  getLesson,
  getNextLesson,
  buildLessonWords,
  buildMissedWordsDrill,
  computeConsistency
} from '../src/lib/lessons.ts'
import {
  computeMultiplier,
  computeWordScore,
  computeAccuracy,
  computeLiveWpm,
  computeWaveLevel
} from '../src/engine/scoring.ts'
import { getArcadeLevelRequirement, evaluateArcadeLevelUnlock } from '../src/engine/progression.ts'
import {
  ALL_GAME_IDS,
  EMPTY_HIGH_SCORE,
  clearGameScores,
  loadGameScores,
  recordGameScore,
  getGameHighScore,
  toggleFavoriteGame
} from '../src/engine/scores.ts'
import { createWordDispenser } from '../src/engine/wordPool.ts'
import { GAMES } from '../src/components/games/registry.ts'

function memoryStore() {
  const store = new Map()
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear()
  }
}

const lower = (word) => word.toLowerCase()

function firstAlphaUpper(word) {
  const idx = word.search(/[a-z]/)
  if (idx === -1) return word
  return word.slice(0, idx) + word[idx].toUpperCase() + word.slice(idx + 1)
}

function expectedMultiplier(combo) {
  return combo <= 0 ? 1 : 1 + Math.min(4, Math.floor(combo / 5))
}

function expectedWordScore(wordLength, combo, bonus = 0) {
  return Math.round((Math.max(1, wordLength) * 10 + Math.max(0, bonus)) * expectedMultiplier(combo))
}

function expectedAccuracy(correct, total) {
  if (total <= 0) return 100
  return Math.max(0, Math.min(100, Math.round((correct / total) * 100)))
}

function expectedLiveWpm(correct, elapsed) {
  if (correct <= 0 || elapsed < 0.5) return 0
  return Math.round(correct / 5 / (elapsed / 60))
}

function expectedWaveLevel(words) {
  return 1 + Math.floor(Math.max(0, words) / 8)
}

function expectedLevel(level) {
  const beginner = level <= 10
  const intermediate = level >= 11 && level <= 20
  const difficulty = beginner ? 'beginner' : intermediate ? 'intermediate' : 'advanced'
  const wordCount = beginner
    ? 10 + (level - 1) * 2
    : intermediate
      ? 30 + (level - 11) * 2
      : 50 + (level - 21) * 2
  const targetWpm = beginner
    ? 10 + (level - 1) * 2
    : intermediate
      ? 30 + (level - 11) * 3
      : 60 + (level - 21) * 3
  const targetAccuracy = beginner ? 90 + Math.floor((level - 1) / 2) : intermediate ? 95 : 97
  return {
    difficulty,
    wordCount,
    targetWpm,
    targetAccuracy,
    punctuation: !beginner,
    numbers: level >= 16
  }
}

test('unit: clamp grid', async (t) => {
  const values = [-100, -10, -1, 0, 1, 5, 10, 100]
  const mins = [-5, 0, 5, 10]
  const maxs = [0, 5, 10, 20]
  for (const value of values) {
    for (const min of mins) {
      for (const max of maxs) {
        await t.test(`clamp(${value}, ${min}, ${max})`, () => {
          assert.equal(clamp(value, min, max), Math.min(max, Math.max(min, value)))
        })
      }
    }
  }
})

test('unit: time formatters', async (t) => {
  const times = [
    -10, -1, 0, 0.4, 1, 9, 10, 59, 59.9, 60, 61, 65, 119, 120, 121, 3599, 3600, 3601, 7325
  ]
  for (const seconds of times) {
    await t.test(`formatTime(${seconds})`, () => {
      const s = Math.max(0, Math.floor(seconds))
      const m = Math.floor(s / 60)
      const r = s % 60
      assert.equal(formatTime(seconds), m > 0 ? `${m}:${String(r).padStart(2, '0')}` : String(r))
    })
    await t.test(`formatDuration(${seconds})`, () => {
      let expected
      if (seconds < 60) expected = `${Math.round(seconds)}s`
      else {
        const m = Math.floor(seconds / 60)
        const s = Math.round(seconds % 60)
        expected = m < 60 ? `${m}m ${s}s` : `${Math.floor(m / 60)}h ${m % 60}m`
      }
      assert.equal(formatDuration(seconds), expected)
    })
  }
})

test('unit: captions and theme normalization', async (t) => {
  const capitalCases = [
    ['hello', 'Hello'],
    ['HELLO', 'Hello'],
    ['...hello', '...Hello'],
    ['123abc', '123Abc'],
    ['123', '123'],
    ['', ''],
    ['  spaced', '  Spaced'],
    ['éclair', 'éClair'],
    ["don't", "Don't"],
    ['a', 'A']
  ]
  for (const [input, expected] of capitalCases) {
    await t.test(`capitalizeFirstLetter(${JSON.stringify(input)})`, () => {
      assert.equal(capitalizeFirstLetter(input), expected)
    })
  }

  const themeCases = [
    ['dark', 'dark'],
    ['white', 'white'],
    ['parchment', 'parchment'],
    ['paper', 'parchment'],
    ['DARK', 'dark'],
    ['White', 'dark'],
    ['', 'dark'],
    ['sepia', 'dark'],
    [undefined, 'dark']
  ]
  for (const [input, expected] of themeCases) {
    await t.test(`normalizeThemeId(${JSON.stringify(input)})`, () => {
      assert.equal(normalizeThemeId(input), expected)
      assert.equal(getTheme(input).id, expected)
    })
  }

  await t.test('default theme is dark', () => assert.equal(DEFAULT_THEME.id, 'dark'))
  for (const theme of THEMES) {
    await t.test(`theme ${theme.id} exposes complete surface`, () => {
      assert.equal(typeof theme.name, 'string')
      assert.match(theme.accent, /^#[0-9a-f]{6}$/i)
      assert.match(theme.bg, /^#[0-9a-f]{6}$/i)
      assert.match(theme.surface, /^#[0-9a-f]{6}$/i)
    })
  }
})

test('unit: sentence boundaries', async (t) => {
  const cases = [
    [['a', 'b'], 0, true],
    [['a', 'b'], 1, false],
    [['end.', 'next'], 1, true],
    [['end!', 'next'], 1, true],
    [['end?', 'next'], 1, true],
    [['end."', 'next'], 1, true],
    [['end', 'next'], 1, false],
    [['end,', 'next'], 1, false],
    [['end;', 'next'], 1, false]
  ]
  for (const [words, index, expected] of cases) {
    await t.test(`shouldCapitalizeAt(${JSON.stringify(words)}, ${index})`, () => {
      assert.equal(shouldCapitalizeAt(words, index), expected)
    })
  }

  const samples = [
    ['alpha', 'beta', 'gamma'],
    ['one.', 'two', 'three'],
    ['one!', 'two?', 'three.'],
    ['the', 'quick', 'brown', 'fox.', 'it', 'jumps'],
    ['a', 'b.', 'c', 'd!', 'e'],
    ['hello', 'world!', 'ready?', 'go.']
  ]
  for (const sample of samples) {
    for (const capitalize of [true, false]) {
      await t.test(`applySentenceCase(${JSON.stringify(sample)}, ${capitalize})`, () => {
        const result = applySentenceCase(sample, capitalize)
        assert.equal(result.length, sample.length)
        for (let i = 0; i < sample.length; i += 1) {
          const expected =
            capitalize && shouldCapitalizeAt(sample, i)
              ? firstAlphaUpper(lower(sample[i]))
              : lower(sample[i])
          assert.equal(result[i], expected)
        }
      })
    }
  }

  const remainingCases = [
    { words: ['one.', 'two', 'three'], typed: ['one.', 'tw'], active: 1, capitalize: true },
    { words: ['one.', 'two', 'three'], typed: ['one.', 'tw'], active: 1, capitalize: false },
    { words: ['alpha', 'beta.', 'gamma'], typed: ['alpha'], active: 1, capitalize: true },
    { words: ['alpha', 'beta.', 'gamma'], typed: [], active: 0, capitalize: true }
  ]
  for (const scenario of remainingCases) {
    await t.test(`applySentenceCaseToRemaining(${JSON.stringify(scenario)})`, () => {
      const result = applySentenceCaseToRemaining(
        scenario.words,
        scenario.typed,
        scenario.active,
        scenario.capitalize
      )
      assert.equal(result.length, scenario.words.length)
      for (let i = 0; i < scenario.words.length; i += 1) {
        if (i < scenario.active) {
          assert.equal(result[i], scenario.words[i], `typed prefix ${i} must stay unchanged`)
        } else {
          const prefix = scenario.typed[i] ?? ''
          assert.ok(result[i].startsWith(prefix), `active prefix ${i} must be preserved`)
        }
      }
    })
  }
})

test('unit: scoring multipliers and word scores', async (t) => {
  for (let combo = 0; combo <= 100; combo += 1) {
    await t.test(`computeMultiplier(${combo})`, () => {
      assert.equal(computeMultiplier(combo), expectedMultiplier(combo))
    })
  }

  for (let wordLength = 0; wordLength <= 10; wordLength += 1) {
    for (const combo of [0, 1, 4, 5, 9, 10, 15, 20, 25]) {
      for (const bonus of [-5, 0, 5, 20]) {
        await t.test(`computeWordScore(${wordLength}, ${combo}, ${bonus})`, () => {
          assert.equal(
            computeWordScore(wordLength, combo, bonus),
            expectedWordScore(wordLength, combo, bonus)
          )
        })
      }
    }
  }
})

test('unit: accuracy and live wpm grids', async (t) => {
  const totals = [0, 1, 2, 5, 10, 12]
  for (let correct = 0; correct <= 12; correct += 1) {
    for (const total of totals) {
      await t.test(`computeAccuracy(${correct}, ${total})`, () => {
        assert.equal(computeAccuracy(correct, total), expectedAccuracy(correct, total))
      })
    }
  }

  const corrects = [0, 1, 4, 5, 10, 50, 100, 250]
  const elapsed = [0, 0.4, 0.5, 1, 2, 5, 10, 30, 60, 120]
  for (const correct of corrects) {
    for (const seconds of elapsed) {
      await t.test(`computeLiveWpm(${correct}, ${seconds})`, () => {
        assert.equal(computeLiveWpm(correct, seconds), expectedLiveWpm(correct, seconds))
      })
    }
  }

  for (let words = 0; words <= 100; words += 1) {
    await t.test(`computeWaveLevel(${words})`, () => {
      assert.equal(computeWaveLevel(words), expectedWaveLevel(words))
    })
  }
})

test('unit: level definitions and tiering', async (t) => {
  assert.equal(LEVELS.length, LEVEL_COUNT)
  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    await t.test(`getLevel(${level})`, () => {
      const def = getLevel(level)
      const expected = expectedLevel(level)
      assert.equal(def.level, level)
      assert.equal(def.imageName, `level-${level}.webp`)
      assert.equal(def.difficulty, expected.difficulty)
      assert.equal(def.wordCount, expected.wordCount)
      assert.equal(def.targetWpm, expected.targetWpm)
      assert.equal(def.targetAccuracy, expected.targetAccuracy)
      assert.equal(def.punctuation, expected.punctuation)
      assert.equal(def.numbers, expected.numbers)
      assert.ok(def.name.length > 0)
    })

    await t.test(`levelTier(${level})`, () => {
      assert.equal(
        levelTier(level),
        level <= 10 ? 'Foundation' : level <= 20 ? 'Momentum' : 'Mastery'
      )
    })
  }

  const imageCases = [
    ['level-1.webp', '/level-pics/level-1.webp'],
    ['../../etc/passwd', '/level-pics/etcpasswd'],
    ['..hidden', '/level-pics/hidden'],
    ['with space.webp', '/level-pics/withspace.webp']
  ]
  for (const [input, expected] of imageCases) {
    await t.test(`levelImageSrc(${JSON.stringify(input)})`, () => {
      assert.equal(levelImageSrc(input), expected)
    })
  }
})

test('unit: arcade progression requirements and unlocks', async (t) => {
  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    await t.test(`requirement ${level}`, () => {
      const req = getArcadeLevelRequirement(level)
      const def = getLevel(level)
      assert.equal(req.level, def.level)
      assert.equal(req.minWpm, def.targetWpm)
      assert.equal(req.minAccuracy, def.targetAccuracy)
      assert.equal(
        req.tierLabel,
        level <= 5 ? 'Easy' : level <= 10 ? 'Moderate' : level <= 20 ? 'Hard' : 'Very Hard'
      )
      assert.equal(req.minWords, level <= 5 ? 8 : level <= 10 ? 12 : level <= 20 ? 18 : 25)
      assert.equal(req.minCombo, level <= 5 ? 0 : level <= 10 ? 3 : level <= 20 ? 6 : 12)
    })
  }

  for (let level = 1; level <= LEVEL_COUNT; level += 1) {
    await t.test(`perfect run unlocks ${level}`, () => {
      const outcome = evaluateArcadeLevelUnlock(level, {
        wpm: 999,
        accuracy: 100,
        wordsCleared: 999,
        maxCombo: 999
      })
      assert.equal(outcome.unlocked, true)
      assert.equal(outcome.evaluatedLevel, level)
      assert.equal(
        outcome.nextLevelName,
        level < LEVEL_COUNT ? getLevel(level + 1).name : getLevel(LEVEL_COUNT).name
      )
      assert.equal(outcome.reason, undefined)
    })
  }

  for (const level of [1, 6, 11, 21, 30]) {
    await t.test(`zero run fails ${level}`, () => {
      const outcome = evaluateArcadeLevelUnlock(level, {
        wpm: 0,
        accuracy: 0,
        wordsCleared: 0,
        maxCombo: 0
      })
      assert.equal(outcome.unlocked, false)
      assert.equal(outcome.nextLevelName, null)
      assert.ok(outcome.reason.includes(`${outcome.requirement.minWords} words`))
      assert.ok(outcome.reason.includes(`${outcome.requirement.minWpm} WPM`))
      assert.ok(outcome.reason.includes(`${outcome.requirement.minAccuracy}% acc`))
    })
  }
})

test('unit: fallback word pools', async (t) => {
  for (const difficulty of ['beginner', 'intermediate', 'advanced', 'mixed']) {
    for (const count of [0, 1, 5, 20]) {
      await t.test(`fallbackWords(${difficulty}, ${count})`, () => {
        const words = fallbackWords(difficulty, count)
        assert.equal(words.length, count)
        assert.ok(words.every((word) => /^[a-z]+$/.test(word)))
      })

      await t.test(`fallbackTimeWords(${difficulty}, ${count})`, () => {
        const words = fallbackTimeWords(difficulty, count)
        assert.equal(words.length, count)
        assert.ok(words.every((word) => word === lower(word)))
      })
    }
  }

  for (const difficulty of ['beginner', 'intermediate', 'advanced', 'mixed']) {
    for (const length of ['short', 'long']) {
      await t.test(`fallbackQuote(${difficulty}, ${length})`, () => {
        const quote = fallbackQuote(difficulty, length)
        const count = quote.split(/\s+/).length
        assert.equal(quote, lower(quote))
        if (length === 'short') assert.ok(count >= 7 && count <= 16)
        else assert.ok(count >= 17)
      })
    }
  }

  for (const key of 'abcdefghijklmnopqrstuvwxyz') {
    if (!FALLBACK_WORDS.mixed.some((word) => word.includes(key))) continue
    await t.test(`fallbackWeakKeyWords(${key})`, () => {
      const words = fallbackWeakKeyWords([key], 6)
      assert.equal(words.length, 6)
      assert.ok(words.every((word) => word.includes(key)))
    })
  }

  await t.test('pool constants stay positive', () => {
    assert.ok(FALLBACK_POOL_SIZE > 0)
    assert.ok(FALLBACK_QUOTE_COUNT > 0)
  })
})

test('unit: modifier decoration', async (t) => {
  const arrays = [
    ['Alpha', 'Beta', 'Gamma'],
    ['one', 'two'],
    ['Hello', 'WORLD', 'Typing', 'Keys'],
    ['a'],
    ['zig', 'zag', 'zog']
  ]
  for (const words of arrays) {
    for (const punctuation of [true, false]) {
      for (const numbers of [true, false]) {
        await t.test(
          `decorateWords(${JSON.stringify(words)}, p=${punctuation}, n=${numbers})`,
          () => {
            const result = decorateWords(words, { punctuation, numbers })
            assert.equal(result.length, words.length)
            assert.ok(result.every((word) => word === lower(word) && word.length > 0))
            if (!punctuation && !numbers) {
              assert.deepEqual(result, words.map(lower))
            }
            if (punctuation) {
              assert.match(result[result.length - 1], /[.,!?;:]$/)
            }
          }
        )
      }
    }
  }
})

test('unit: lessons and drills', async (t) => {
  assert.deepEqual(LESSON_STAGES, ['Home Row', 'Top Row', 'Bottom Row', 'Mastery'])

  for (const lesson of LESSONS) {
    await t.test(`getLesson(${lesson.id})`, () => {
      assert.equal(getLesson(lesson.id)?.order, lesson.order)
      assert.ok(lesson.targetWpm > 0)
      assert.ok(lesson.targetAccuracy > 0)
      assert.ok(lesson.wordCount > 0)
    })

    await t.test(`buildLessonWords(${lesson.id})`, () => {
      const words = buildLessonWords(lesson)
      assert.equal(words.length, lesson.wordCount)
      assert.ok(words.every((word) => word.length > 0))
    })
  }

  for (let i = 0; i < LESSONS.length - 1; i += 1) {
    await t.test(`getNextLesson(${LESSONS[i].id})`, () => {
      assert.equal(getNextLesson(LESSONS[i].id)?.id, LESSONS[i + 1].id)
    })
  }
  await t.test('last lesson has no successor', () => {
    assert.equal(getNextLesson(LESSONS[LESSONS.length - 1].id), undefined)
  })
  await t.test('unknown lesson has no successor', () => {
    assert.equal(getNextLesson('missing'), undefined)
  })

  const drillCases = [
    [[], 10],
    [['one'], 12],
    [['one', 'two'], 1],
    [['one', 'two'], 100],
    [['rhythm', 'queue', 'rhythm'], 12],
    [['x'.repeat(33)], 10]
  ]
  for (const [missed, count] of drillCases) {
    await t.test(`buildMissedWordsDrill(${JSON.stringify(missed)}, ${count})`, () => {
      const result = buildMissedWordsDrill(missed, count)
      const unique = Array.from(
        new Set(missed.map((w) => w.trim()).filter((w) => w.length > 0 && w.length <= 32))
      )
      if (!unique.length) {
        assert.deepEqual(result, [])
        return
      }
      const target = Math.max(12, Math.min(40, count))
      assert.equal(result.length, target)
      assert.ok(result.every((word) => unique.includes(word)))
    })
  }
})

test('unit: consistency scoring', async (t) => {
  const constantSamples = [3, 4, 5, 8].map((n) =>
    Array.from({ length: n }, (_, i) => ({ second: i + 1, wpm: 60, raw: 60, errors: 0 }))
  )
  for (const [index, samples] of constantSamples.entries()) {
    await t.test(`constant samples ${index}`, () => {
      assert.equal(computeConsistency(samples), 100)
    })
  }

  for (const fallback of [0, 73.4, 88, 100]) {
    await t.test(`empty samples use fallback ${fallback}`, () => {
      assert.equal(
        computeConsistency([], fallback),
        Math.round(Math.max(0, Math.min(100, fallback)) * 10) / 10
      )
    })
  }

  const jitter = [
    [60, 62, 58, 61],
    [20, 100, 15, 110],
    [40, 40, 41, 39, 40],
    [80, 20, 90, 10, 70]
  ]
  for (const [index, values] of jitter.entries()) {
    await t.test(`jitter stays bounded ${index}`, () => {
      const samples = values.map((wpm, i) => ({ second: i + 1, wpm, raw: wpm, errors: 0 }))
      const score = computeConsistency(samples)
      assert.ok(score >= 0 && score <= 100)
    })
  }
})

test('unit: word dispenser', async (t) => {
  for (const difficulty of ['beginner', 'intermediate', 'advanced', 'mixed']) {
    await t.test(`dispenser emits clean words (${difficulty})`, () => {
      const dispenser = createWordDispenser(difficulty)
      for (let i = 0; i < 5; i += 1) {
        const word = dispenser.next()
        assert.match(word, /^[a-z]+$/)
      }
    })
  }

  const sample = FALLBACK_WORDS.mixed[0]
  const length = sample.length
  const startLetter = sample[0]

  await t.test('length bounds are honored', () => {
    const dispenser = createWordDispenser('mixed')
    for (let i = 0; i < 5; i += 1) {
      const word = dispenser.next({ minLength: length, maxLength: length })
      assert.equal(word.length, length)
    }
  })

  await t.test('starting letter is honored', () => {
    const dispenser = createWordDispenser('mixed')
    for (let i = 0; i < 5; i += 1) {
      const word = dispenser.next({ startsWith: startLetter })
      assert.equal(word[0], startLetter)
    }
  })

  await t.test('excluded first letters are honored', () => {
    const dispenser = createWordDispenser('mixed')
    const blocked = ['a', 'e', 'i', 'o', 'u']
    for (let i = 0; i < 5; i += 1) {
      const word = dispenser.next({ excludeFirstLetters: blocked })
      assert.equal(blocked.includes(word[0]), false)
    }
  })

  await t.test('excluded words are honored', () => {
    const dispenser = createWordDispenser('mixed')
    const first = dispenser.next()
    const excluded = new Set([first])
    for (let i = 0; i < 5; i += 1) {
      const word = dispenser.next({ excludeWords: excluded })
      assert.equal(excluded.has(word), false)
      excluded.add(word)
    }
  })

  await t.test('reset keeps dispenser usable', () => {
    const dispenser = createWordDispenser('mixed')
    dispenser.next()
    dispenser.reset()
    assert.match(dispenser.next(), /^[a-z]+$/)
  })
})

test('unit: caret styles, sound profiles, and themes', async (t) => {
  await t.test('six caret styles', () => assert.equal(CARET_STYLES.length, 6))
  for (const caret of CARET_STYLES) {
    await t.test(`caret ${caret.id}`, () => {
      assert.ok(caret.label.length > 0)
      assert.ok(caret.hint.length > 0)
    })
  }

  await t.test('four sound profiles', () => assert.equal(SOUND_PROFILES.length, 4))
  for (const profile of SOUND_PROFILES) {
    await t.test(`sound ${profile.id}`, () => {
      assert.ok(profile.label.length > 0)
    })
  }

  await t.test('unique caret ids', () => {
    assert.equal(new Set(CARET_STYLES.map((c) => c.id)).size, CARET_STYLES.length)
  })
  await t.test('unique sound ids', () => {
    assert.equal(new Set(SOUND_PROFILES.map((p) => p.id)).size, SOUND_PROFILES.length)
  })
})

test('unit: arcade score persistence', async (t) => {
  globalThis.localStorage = memoryStore()
  clearGameScores()

  assert.equal(ALL_GAME_IDS.length, GAMES.length)
  assert.equal(new Set(ALL_GAME_IDS).size, ALL_GAME_IDS.length)

  for (const id of ALL_GAME_IDS) {
    await t.test(`default score ${id}`, () => {
      assert.deepEqual(getGameHighScore(id), { ...EMPTY_HIGH_SCORE })
    })
  }

  for (const [index, id] of ALL_GAME_IDS.entries()) {
    await t.test(`record score ${id}`, () => {
      const score = 100 + index
      const run = recordGameScore(id, {
        score,
        wpm: 40 + index,
        maxCombo: index,
        wordsCleared: index
      })
      assert.equal(run.isNewBest, true)
      assert.equal(run.record.bestScore, score)
      assert.equal(run.record.bestWpm, 40 + index)
      assert.equal(run.record.plays, 1)
      assert.equal(typeof run.record.updatedAt, 'string')
    })
  }

  for (const [index, id] of ALL_GAME_IDS.entries()) {
    await t.test(`toggle favourite ${id}`, () => {
      const on = toggleFavoriteGame(id)
      assert.equal(on.isFavorite, true)
      const off = toggleFavoriteGame(id)
      assert.equal(off.isFavorite, false)
      assert.equal(off.bestScore, 100 + index)
    })
  }

  await t.test('corrupt cache recovers defaults', () => {
    globalThis.localStorage.setItem('tz.gameScores.v1', '{broken json')
    const recovered = loadGameScores()
    assert.equal(recovered[ALL_GAME_IDS[0]].bestScore, 0)
    assert.equal(recovered[ALL_GAME_IDS[0]].plays, 0)
  })

  await t.test('zero and negative runs never become bests', () => {
    clearGameScores()
    const zero = recordGameScore(ALL_GAME_IDS[0], {
      score: 0,
      wpm: 0,
      maxCombo: 0,
      wordsCleared: 0
    })
    assert.equal(zero.isNewBest, false)
    assert.equal(zero.record.bestScore, 0)
    const negative = recordGameScore(ALL_GAME_IDS[0], {
      score: -10,
      wpm: 5,
      maxCombo: 1,
      wordsCleared: 1
    })
    assert.equal(negative.isNewBest, false)
    assert.equal(negative.record.bestScore, 0)
    assert.equal(negative.record.plays, 2)
  })
})

test('unit: formatTime/timeAgo extra cases', async (t) => {
  await t.test('timeAgo recent is just now', () => {
    assert.equal(timeAgo(new Date().toISOString()), 'just now')
  })
  await t.test('timeAgo invalid date is just now', () => {
    assert.equal(timeAgo('nope'), 'just now')
  })
  await t.test('cn merges conflicting utilities', () => {
    assert.match(cn('p-2', 'p-4'), /p-4/)
  })
})

test('unit: rust source static invariants', async (t) => {
  const validation = fs.readFileSync(path.resolve('src-tauri/src/validation.rs'), 'utf8')
  const functionSignatures = [
    'pub fn validate_finite_range',
    'pub fn validate_level',
    'pub fn validate_mode',
    'pub fn validate_difficulty',
    'pub fn validate_lesson_id',
    'pub fn sanitize_missed_word',
    'pub fn validate_setting_key',
    'pub fn validate_setting_value',
    'pub fn is_allowed_gutenberg_url'
  ]
  for (const signature of functionSignatures) {
    await t.test(`validation exposes ${signature}`, () => {
      assert.ok(validation.includes(signature))
    })
  }

  const declarations = [
    'pub const LEVEL_MIN: i64 = 1;',
    'pub const LEVEL_MAX: i64 = 30;',
    'pub const MAX_WPM: f64 = 500.0;',
    'pub const MAX_RAW_WPM: f64 = 600.0;',
    'pub const MAX_DURATION_SECS: f64 = 86_400.0;',
    'pub const MAX_ERRORS: i64 = 100_000;',
    'pub const MAX_STREAK: i64 = 100_000;',
    'pub const MAX_MODE_LIMIT: i64 = 10_000;',
    'pub const MAX_LESSON_ID_LEN: usize = 64;',
    'pub const MAX_SETTING_KEY_LEN: usize = 128;',
    'pub const MAX_SETTING_VALUE_LEN: usize = 16_384;',
    'pub const MAX_GUTENBERG_BOOK_BYTES: usize = 4 * 1024 * 1024;'
  ]
  for (const declaration of declarations) {
    await t.test(`validation constant ${declaration.split(' ')[2]}`, () => {
      assert.ok(validation.includes(declaration))
    })
  }

  const cargo = fs.readFileSync(path.resolve('src-tauri/Cargo.toml'), 'utf8')
  const deps = [
    'tauri = { version = "2"',
    'serde = { version = "1"',
    'serde_json = "1"',
    'rusqlite = { version = "0.32", features = ["bundled"] }',
    'chrono = "0.4"',
    'reqwest = { version = "0.13"',
    'tauri-plugin-updater = "2"',
    'tauri-plugin-process = "2"',
    'aes-gcm = "0.10"',
    'getrandom = "0.4"',
    'sha2 = "0.11"',
    'url = "2"',
    'zeroize = "1"'
  ]
  for (const dep of deps) {
    await t.test(`cargo dependency ${dep.split(' ')[0]}`, () => {
      assert.ok(cargo.includes(dep))
    })
  }

  const profileLines = [
    'panic = "abort"',
    'codegen-units = 1',
    'lto = true',
    'opt-level = "s"',
    'strip = true',
    'incremental = false'
  ]
  for (const line of profileLines) {
    await t.test(`cargo profile ${line}`, () => {
      assert.ok(cargo.includes(line))
    })
  }

  const crypto = fs.readFileSync(path.resolve('src-tauri/src/crypto.rs'), 'utf8')
  const cryptoMarkers = [
    'Aes256Gcm',
    'use sha2::{Digest, Sha256}',
    'use zeroize::Zeroizing',
    'pub const KEY_VERSION_V2: i64 = 2;',
    'const SECRET_LEN: usize = 32;',
    'const NONCE_LEN: usize = 12;',
    'pub const RECORD_ID_LEN: usize = 16;'
  ]
  for (const marker of cryptoMarkers) {
    await t.test(`crypto marker ${marker.split(':')[0]}`, () => {
      assert.ok(crypto.includes(marker))
    })
  }

  const lib = fs.readFileSync(path.resolve('src-tauri/src/lib.rs'), 'utf8')
  await t.test('lib exposes tauri commands', () => {
    const commands = lib.match(/#\[tauri::command\]/g) ?? []
    assert.ok(commands.length >= 20)
  })
  await t.test('lib registers invoke handler', () => {
    assert.ok(lib.includes('.invoke_handler(tauri::generate_handler!['))
  })
  await t.test('lib keeps rust unit tests', () => {
    assert.ok(lib.includes('#[cfg(test)]'))
  })
})

test('unit: all modules expose a stable public surface', async (t) => {
  const modules = [
    '../src/lib/utils.ts',
    '../src/lib/themes.ts',
    '../src/lib/carets.ts',
    '../src/lib/sound.ts',
    '../src/lib/levels.ts',
    '../src/lib/capitalize.ts',
    '../src/lib/modifiers.ts',
    '../src/lib/words.ts',
    '../src/lib/lessons.ts',
    '../src/engine/scoring.ts',
    '../src/engine/progression.ts',
    '../src/engine/scores.ts',
    '../src/engine/wordPool.ts'
  ]
  for (const specifier of modules) {
    await t.test(`module loads ${specifier}`, async () => {
      const mod = await import(specifier)
      assert.ok(mod && typeof mod === 'object')
      assert.ok(Object.keys(mod).length > 0)
    })
  }
})
