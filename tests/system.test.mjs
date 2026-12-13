import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { LEVELS, LEVEL_COUNT, getLevel, levelImageSrc } from '../src/lib/levels.ts'
import {
  LESSONS,
  buildLessonWords,
  buildMissedWordsDrill,
  computeConsistency
} from '../src/lib/lessons.ts'
import {
  saveLevelAttempt,
  getLevels,
  saveResult,
  getStats,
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
import { decorateWords } from '../src/lib/modifiers.ts'
import { fallbackWords, fallbackTimeWords, fallbackQuote } from '../src/lib/words.ts'
import { CARET_STYLES } from '../src/lib/carets.ts'
import { applySentenceCase, applySentenceCaseToRemaining } from '../src/lib/capitalize.ts'
import { SOUND_PROFILES } from '../src/lib/sound.ts'
import { getFingerForCode } from '../src/components/typing/VirtualKeyboard.tsx'
import {
  computeAccuracy,
  computeLiveWpm,
  computeMultiplier,
  computeWaveLevel,
  computeWordScore
} from '../src/engine/scoring.ts'
import { createWordDispenser } from '../src/engine/wordPool.ts'
import {
  evaluateArcadeLevelUnlock,
  getArcadeLevelRequirement
} from '../src/engine/progression.ts'
import { clearGameScores, loadGameScores, recordGameScore } from '../src/engine/scores.ts'
import { GAMES } from '../src/components/games/registry.ts'

function createMemoryStorage() {
  const store = new Map()
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null
    },
    setItem(key, value) {
      store.set(key, String(value))
    },
    removeItem(key) {
      store.delete(key)
    },
    clear() {
      store.clear()
    }
  }
}

test('level images are lightweight valid WebP and unused source JPEGs are removed', () => {
  const publicDir = path.resolve('public/level-pics')
  const unusedSrcDir = path.resolve('src/level-pics')
  assert.equal(fs.existsSync(unusedSrcDir), false, 'src/level-pics should be removed')

  let totalBytes = 0
  for (let i = 1; i <= LEVEL_COUNT; i += 1) {
    const file = path.join(publicDir, `level-${i}.webp`)
    assert.equal(fs.existsSync(file), true, `Missing level-${i}.webp`)
    const buf = fs.readFileSync(file)
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(buf.subarray(8, 12).toString('ascii'), 'WEBP')
    assert.ok(buf.length > 1000 && buf.length < 70 * 1024, `Unexpected size for level-${i}.webp`)
    totalBytes += buf.length
  }

  assert.ok(
    totalBytes < 1024 * 1024,
    `All 30 level WebPs should total < 1 MB (got ${Math.round(totalBytes / 1024)} KB)`
  )
})

test('level definitions match Rust targets and sanitize image names', () => {
  assert.equal(LEVELS.length, 30)
  for (let level = 1; level <= 30; level += 1) {
    const def = getLevel(level)
    const expectedWpm =
      level <= 10
        ? 10 + (level - 1) * 2
        : level <= 20
          ? 30 + (level - 11) * 3
          : 60 + (level - 21) * 3
    const expectedAcc = level <= 10 ? 90 + Math.floor((level - 1) / 2) : level <= 20 ? 95 : 97
    assert.equal(def.targetWpm, expectedWpm)
    assert.equal(def.targetAccuracy, expectedAcc)
  }

  assert.equal(levelImageSrc('../../etc/passwd'), '/level-pics/etcpasswd')
  assert.equal(levelImageSrc('level-1.webp'), '/level-pics/level-1.webp')
})

test('tauri.conf.json enables strict CSP and drops duplicate words.json resource', () => {
  const conf = JSON.parse(fs.readFileSync(path.resolve('src-tauri/tauri.conf.json'), 'utf8'))
  const csp = conf.app?.security?.csp
  assert.equal(typeof csp, 'string')
  assert.ok(csp.includes("default-src 'self'"))
  assert.ok(csp.includes("object-src 'none'"))
  assert.equal(conf.bundle?.resources, undefined)
})

test('browser preview enforces level locking, targets, and rejects invalid inputs', async () => {
  globalThis.localStorage = createMemoryStorage()
  globalThis.window = {}

  await assert.rejects(
    () => saveLevelAttempt({ level: 0, wpm: 50, accuracy: 99, passed: true }),
    /Invalid level/
  )
  await assert.rejects(
    () => saveLevelAttempt({ level: 31, wpm: 50, accuracy: 99, passed: true }),
    /Invalid level/
  )
  await assert.rejects(
    () => saveLevelAttempt({ level: 2, wpm: 50, accuracy: 99, passed: true }),
    /Level locked/
  )

  // Failing attempt does not unlock level 2 even if client claims passed: true
  const failed = await saveLevelAttempt({ level: 1, wpm: 5, accuracy: 80, passed: true })
  assert.equal(failed.completed_at, null)
  await assert.rejects(
    () => saveLevelAttempt({ level: 2, wpm: 50, accuracy: 99, passed: true }),
    /Level locked/
  )

  // Passing level 1 unlocks level 2
  const passed = await saveLevelAttempt({ level: 1, wpm: 25, accuracy: 96, passed: false })
  assert.ok(passed.completed_at)
  const lvl2 = await saveLevelAttempt({ level: 2, wpm: 25, accuracy: 96, passed: true })
  assert.ok(lvl2.completed_at)

  const all = await getLevels()
  assert.equal(all.length, 30)
  assert.ok(all[0].completed_at)
  assert.ok(all[1].completed_at)
  assert.equal(all[2].completed_at, null)

  // NaN / Infinity values are sanitized safely
  const saved = await saveResult({
    wpm: Number.NaN,
    raw_wpm: Number.POSITIVE_INFINITY,
    accuracy: 150,
    mode: 'words',
    mode_limit: 25,
    errors: -5,
    duration: Number.NaN
  })
  assert.equal(saved.wpm, 0)
  assert.equal(saved.raw_wpm, 0)
  assert.equal(saved.accuracy, 100)
  assert.equal(saved.errors, 0)
  assert.equal(saved.duration, 0)
})

test('all text pools and modifiers stay clean lowercase by default', () => {
  const words = fallbackWords('mixed', 40)
  assert.equal(words.length, 40)
  assert.ok(words.every((w) => w === w.toLowerCase() && /^[a-z]+$/.test(w)))

  const timeWords = fallbackTimeWords('beginner', 60)
  assert.equal(timeWords.length, 60)
  assert.ok(timeWords.every((w) => w === w.toLowerCase()))

  const quote = fallbackQuote('advanced')
  assert.equal(quote, quote.toLowerCase())

  const decorated = decorateWords(['Hello', 'WORLD', 'Typing'], {
    punctuation: true,
    numbers: false
  })
  assert.ok(decorated.every((w) => w === w.toLowerCase()))
})

test('fallback quotes honor the selected short or long passage length', () => {
  const short = fallbackQuote('beginner', 'short')
  const long = fallbackQuote('beginner', 'long')

  assert.ok(short.split(/\s+/).length >= 7)
  assert.ok(short.split(/\s+/).length <= 16)
  assert.ok(long.split(/\s+/).length >= 17)
  assert.equal(short, short.toLowerCase())
  assert.equal(long, long.toLowerCase())
})

test('virtual typing hands map keyboard events to their touch-typing fingers', () => {
  assert.equal(getFingerForCode('KeyF'), 'l-index')
  assert.equal(getFingerForCode('KeyJ'), 'r-index')
  assert.equal(getFingerForCode('KeyS'), 'l-ring')
  assert.equal(getFingerForCode('Backspace'), 'r-pinky')
  assert.equal(getFingerForCode('Space'), 'thumb')
  assert.equal(getFingerForCode('UnmappedKey'), undefined)
})

test('all 6 caret styles are registered and Cargo.toml avoids staticlib bloat', () => {
  const ids = CARET_STYLES.map((c) => c.id)
  assert.deepEqual(ids, ['line', 'block', 'outline', 'underline', 'pill', 'comet'])

  const cargo = fs.readFileSync(path.resolve('src-tauri/Cargo.toml'), 'utf8')
  assert.ok(cargo.includes('crate-type = ["rlib"]'))
  assert.equal(cargo.includes('staticlib'), false)
})

test('sentence capitalization only capitalizes start and after full stop, never all-caps', () => {
  const sample = ['the', 'quick', 'brown', 'fox.', 'it', 'jumps', 'high!', 'ready?', 'yes.']
  assert.deepEqual(applySentenceCase(sample, false), sample)
  assert.deepEqual(applySentenceCase(sample, true), [
    'The',
    'quick',
    'brown',
    'fox.',
    'It',
    'jumps',
    'high!',
    'Ready?',
    'Yes.'
  ])

  // Toggling mid-test preserves already typed words and only updates remaining text
  const mid = applySentenceCaseToRemaining(sample, ['the', 'qu'], 1, true)
  assert.deepEqual(mid, [
    'the',
    'quick',
    'brown',
    'fox.',
    'It',
    'jumps',
    'high!',
    'Ready?',
    'Yes.'
  ])
})

test('offline fonts, sound profiles, and weak-key stats & drills work cleanly', async () => {
  const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8')
  assert.equal(css.includes('fonts.googleapis.com'), false)

  const conf = fs.readFileSync(path.resolve('src-tauri/tauri.conf.json'), 'utf8')
  assert.equal(conf.includes('fonts.googleapis.com'), false)
  assert.equal(conf.includes('fonts.gstatic.com'), false)

  assert.deepEqual(
    SOUND_PROFILES.map((p) => p.id),
    ['thock', 'clicky', 'typewriter', 'soft']
  )

  globalThis.localStorage = createMemoryStorage()
  globalThis.window = {}

  await recordKeyStats([
    { key: 'P', hits: 7, misses: 3 },
    { key: 'e', hits: 19, misses: 1 }
  ])
  const stats = await getKeyStats()
  assert.equal(stats[0].key, 'p')
  assert.equal(stats[0].accuracy, 70)
  assert.equal(stats[1].key, 'e')
  assert.equal(stats[1].accuracy, 95)

  const drill = await getWeakKeyWords(['p'], 25)
  assert.equal(drill.length, 25)
  assert.ok(drill.every((w) => w.includes('p')))

  await clearKeyStats()
  assert.equal((await getKeyStats()).length, 0)
})

test('guided lessons, missed-words drills, consistency, streaks, and PB detection work end-to-end', async () => {
  assert.equal(LESSONS.length, 10)
  const lessonWords = buildLessonWords(LESSONS[0])
  assert.equal(lessonWords.length, LESSONS[0].wordCount)
  assert.ok(lessonWords.every((w) => w.length > 0))

  const drill = buildMissedWordsDrill(['rhythm', 'queue', 'rhythm'], 12)
  assert.equal(drill.length, 12)
  assert.ok(drill.every((w) => w === 'rhythm' || w === 'queue'))

  const mkSamples = (vals) => vals.map((wpm, i) => ({ second: i + 1, wpm, raw: wpm, errors: 0 }))
  assert.equal(computeConsistency(mkSamples([60, 60, 60, 60])), 100)
  assert.ok(computeConsistency(mkSamples([60, 62, 58, 61])) >= 90)
  assert.ok(computeConsistency(mkSamples([20, 100, 15, 110])) < 60)

  globalThis.localStorage = createMemoryStorage()
  globalThis.window = {}

  const first = await saveResult({
    wpm: 58,
    raw_wpm: 62,
    accuracy: 97,
    consistency: 88,
    max_streak: 42,
    mode: 'words',
    mode_limit: 25,
    errors: 2,
    duration: 24
  })
  assert.equal(first.is_personal_best, true)
  assert.equal(first.consistency, 88)
  assert.equal(first.max_streak, 42)

  const slower = await saveResult({
    wpm: 45,
    raw_wpm: 48,
    accuracy: 95,
    consistency: 80,
    max_streak: 20,
    mode: 'words',
    mode_limit: 25,
    errors: 3,
    duration: 30
  })
  assert.equal(slower.is_personal_best, false)

  const stats = await getStats()
  assert.equal(stats.total_tests, 2)
  assert.equal(stats.best_wpm, 58)
  assert.equal(stats.avg_consistency, 84)
  assert.equal(stats.current_streak, 1)
  assert.equal(stats.longest_streak, 1)
  assert.equal(stats.today_tests, 2)

  const attempt = await saveLessonAttempt({
    lessonId: 'home-anchor',
    wpm: 28,
    accuracy: 96,
    consistency: 91,
    passed: true
  })
  assert.ok(attempt.completed_at)
  const progress = await getLessonProgress()
  assert.equal(progress.length, 1)
  assert.equal(progress[0].lesson_id, 'home-anchor')

  await recordMissedWords(['Mail', 'mail', 'Typing!!', ''])
  const missed = await getMissedWords(10)
  assert.equal(missed[0].word, 'mail')
  assert.equal(missed[0].misses, 2)
  assert.equal(missed[1].word, 'typing')
  await clearMissedWords()
  assert.equal((await getMissedWords(10)).length, 0)
})

test('shared DRY game engine scoring, word dispenser, 15-game registry, progression, and high scores work cleanly', () => {
  assert.equal(GAMES.length, 15)
  assert.deepEqual(
    GAMES.map((g) => g.id),
    [
      'raindrops',
      'street-racer',
      'cyber-duel',
      'rooftop-runner',
      'sky-tower',
      'falling-words',
      'speed-blitz',
      'memory-flash',
      'core-defense',
      'anagram-burst',
      'word-chain',
      'track-runner',
      'boss-raid',
      'mirror-mind',
      'pulse-cadence'
    ]
  )

  // Tiered profile-avatar unlock curve: 1-5 easy, 6-10 moderate, 11-20 hard, 21-30 very hard
  assert.equal(getArcadeLevelRequirement(1).tierLabel, 'Easy')
  assert.equal(getArcadeLevelRequirement(5).tierLabel, 'Easy')
  assert.equal(getArcadeLevelRequirement(6).tierLabel, 'Moderate')
  assert.equal(getArcadeLevelRequirement(10).tierLabel, 'Moderate')
  assert.equal(getArcadeLevelRequirement(15).tierLabel, 'Hard')
  assert.equal(getArcadeLevelRequirement(21).tierLabel, 'Very Hard')
  assert.equal(getArcadeLevelRequirement(30).tierLabel, 'Very Hard')

  const easyPass = evaluateArcadeLevelUnlock(1, {
    wpm: 15,
    accuracy: 92,
    wordsCleared: 8,
    maxCombo: 2
  })
  assert.equal(easyPass.unlocked, true)

  const hardFailCombo = evaluateArcadeLevelUnlock(25, {
    wpm: 80,
    accuracy: 98,
    wordsCleared: 30,
    maxCombo: 5
  })
  assert.equal(hardFailCombo.unlocked, false)

  const hardPass = evaluateArcadeLevelUnlock(25, {
    wpm: 80,
    accuracy: 98,
    wordsCleared: 30,
    maxCombo: 14
  })
  assert.equal(hardPass.unlocked, true)

  assert.equal(computeMultiplier(0), 1)
  assert.equal(computeMultiplier(5), 2)
  assert.equal(computeMultiplier(25), 5)
  assert.equal(computeWordScore(5, 5, 10), 120)
  assert.equal(computeAccuracy(18, 20), 90)
  assert.equal(computeAccuracy(0, 0), 100)
  assert.equal(computeLiveWpm(50, 10), 60)
  assert.equal(computeWaveLevel(0), 1)
  assert.equal(computeWaveLevel(16), 3)

  const dispenser = createWordDispenser('mixed')
  const blocked = ['a', 'b', 'c', 'd', 'e']
  const picked = dispenser.next({ minLength: 4, maxLength: 8, excludeFirstLetters: blocked })
  assert.ok(picked.length >= 4 && picked.length <= 8)
  assert.equal(blocked.includes(picked[0]), false)

  const chained = dispenser.next({ startsWith: 's', minLength: 3, maxLength: 8 })
  assert.equal(chained[0], 's')

  globalThis.localStorage = createMemoryStorage()
  clearGameScores()
  const initial = loadGameScores()
  assert.equal(initial['falling-words'].bestScore, 0)

  const firstRun = recordGameScore('falling-words', {
    score: 420,
    wpm: 68,
    maxCombo: 9,
    wordsCleared: 14
  })
  assert.equal(firstRun.isNewBest, true)
  assert.equal(firstRun.record.bestScore, 420)
  assert.equal(firstRun.record.plays, 1)

  const lowerRun = recordGameScore('falling-words', {
    score: 200,
    wpm: 72,
    maxCombo: 4,
    wordsCleared: 8
  })
  assert.equal(lowerRun.isNewBest, false)
  assert.equal(lowerRun.record.bestScore, 420)
  assert.equal(lowerRun.record.bestWpm, 72)
  assert.equal(lowerRun.record.plays, 2)

  assert.equal(loadGameScores()['speed-blitz'].plays, 0)
  clearGameScores()
  assert.equal(loadGameScores()['falling-words'].plays, 0)
})

