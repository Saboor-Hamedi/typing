import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { LEVELS, LEVEL_COUNT, getLevel, levelImageSrc, levelTier } from '../src/lib/levels.ts'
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
import {
  fallbackWords,
  fallbackTimeWords,
  fallbackQuote,
  fallbackWeakKeyWords,
  FALLBACK_POOL_SIZE,
  FALLBACK_QUOTE_COUNT
} from '../src/lib/words.ts'
import { CARET_STYLES } from '../src/lib/carets.ts'
import {
  applySentenceCase,
  applySentenceCaseToRemaining,
  capitalizeFirstLetter,
  shouldCapitalizeAt
} from '../src/lib/capitalize.ts'
import { THEMES, DEFAULT_THEME, normalizeThemeId, getTheme } from '../src/lib/themes.ts'
import { cn, formatTime, formatDuration, timeAgo, clamp } from '../src/lib/utils.ts'
import { emitIssue } from '../src/lib/issueBus.ts'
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
import {
  ALL_GAME_IDS,
  EMPTY_HIGH_SCORE,
  clearGameScores,
  loadGameScores,
  recordGameScore,
  getGameHighScore,
  toggleFavoriteGame
} from '../src/engine/scores.ts'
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

function listFiles(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(full))
    else out.push(full)
  }
  return out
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

test('shared DRY game engine scoring, word dispenser, 20-game registry, progression, and high scores work cleanly', () => {
  assert.equal(GAMES.length, 20)
  assert.deepEqual(
    GAMES.map((g) => g.id),
    [
      'flame-jumper',
      'neon-snake',
      'brick-breaker',
      'dodge-storm',
      'raindrops',
      'street-racer',
      'cyber-duel',
      'rooftop-runner',
      'sky-tower',
      'code-terminal',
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

  const favOn = toggleFavoriteGame('rooftop-runner')
  assert.equal(favOn.isFavorite, true)
  const afterRun = recordGameScore('rooftop-runner', {
    score: 350,
    wpm: 62,
    maxCombo: 7,
    wordsCleared: 11
  })
  assert.equal(afterRun.record.isFavorite, true)
  const favOff = toggleFavoriteGame('rooftop-runner')
  assert.equal(favOff.isFavorite, false)

  clearGameScores()
  assert.equal(loadGameScores()['falling-words'].plays, 0)
})

test('typescript compiler settings and source layout stay strict and consistent', () => {
  const tsconfig = JSON.parse(fs.readFileSync(path.resolve('tsconfig.json'), 'utf8'))
  const opts = tsconfig.compilerOptions

  assert.equal(opts.strict, true)
  assert.equal(opts.noUnusedLocals, true)
  assert.equal(opts.noUnusedParameters, true)
  assert.equal(opts.noFallthroughCasesInSwitch, true)
  assert.equal(opts.noEmit, true)
  assert.equal(opts.isolatedModules, true)
  assert.equal(opts.moduleDetection, 'force')
  assert.equal(opts.moduleResolution, 'bundler')
  assert.equal(opts.allowImportingTsExtensions, true)
  assert.equal(opts.resolveJsonModule, true)
  assert.equal(opts.jsx, 'react-jsx')
  assert.equal(opts.target, 'ES2022')
  assert.deepEqual(opts.paths['@/*'], ['./src/*'])
  assert.deepEqual(tsconfig.include, ['src'])

  const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'))
  assert.equal(pkg.scripts.lint, 'tsc --noEmit')
  assert.equal(pkg.scripts.typecheck, 'tsc --noEmit')
  assert.ok(pkg.devDependencies.typescript, 'typescript should be a dev dependency')
  assert.ok(pkg.devDependencies.tsx, 'tsx should be available for the test runner')

  const files = listFiles(path.resolve('src'))
  assert.ok(files.length > 0)
  const scripts = files.filter((file) => /\.(js|jsx|mjs|cjs)$/.test(file))
  assert.deepEqual(scripts, [], `src should contain no plain JavaScript: ${scripts.join(', ')}`)

  const typed = files.filter((file) => /\.(ts|tsx)$/.test(file))
  assert.ok(typed.length > 20, `expected many TypeScript modules, found ${typed.length}`)

  const types = fs.readFileSync(path.resolve('src/types.ts'), 'utf8')
  assert.ok(types.includes("export type Mode = 'time' | 'words' | 'quote'"))
  assert.ok(
    types.includes(
      "export type Difficulty = 'beginner' | 'intermediate' | 'advanced' | 'mixed'"
    )
  )
  assert.ok(types.includes('export const DEFAULT_SETTINGS: Settings'))
})

test('typescript level, capitalization, modifier, and weak-key helpers behave predictably', () => {
  assert.equal(getLevel(0).level, 1)
  assert.equal(getLevel(99).level, LEVEL_COUNT)
  assert.equal(getLevel(15).difficulty, 'intermediate')
  assert.equal(getLevel(15).numbers, false)
  assert.equal(getLevel(16).numbers, true)
  assert.equal(getLevel(10).difficulty, 'beginner')
  assert.equal(getLevel(21).difficulty, 'advanced')
  assert.equal(getLevel(21).punctuation, true)
  assert.equal(levelTier(1), 'Foundation')
  assert.equal(levelTier(15), 'Momentum')
  assert.equal(levelTier(25), 'Mastery')

  assert.equal(capitalizeFirstLetter('...hello'), '...Hello')
  assert.equal(capitalizeFirstLetter('123'), '123')
  assert.equal(shouldCapitalizeAt(['one', 'two'], 0), true)
  assert.equal(shouldCapitalizeAt(['one', 'two'], 1), false)
  assert.equal(shouldCapitalizeAt(['done.', 'next'], 1), true)
  assert.equal(shouldCapitalizeAt(['done!', 'next'], 1), true)
  assert.equal(shouldCapitalizeAt(['done', 'next'], 1), false)

  const decorated = decorateWords(['alpha', 'beta', 'gamma'], {
    punctuation: true,
    numbers: false
  })
  assert.equal(decorated.length, 3)
  assert.match(decorated[2], /[.,!?;:]$/, 'the final word should always end with punctuation')
  assert.ok(decorated.every((word) => /^[a-z]+[.,!?;:]?$/.test(word)))

  const plain = decorateWords(['Hello', 'WORLD'], { punctuation: false, numbers: false })
  assert.deepEqual(plain, ['hello', 'world'])

  const weak = fallbackWeakKeyWords(['e'], 20)
  assert.equal(weak.length, 20)
  assert.ok(weak.every((word) => word.includes('e')))
  assert.ok(FALLBACK_POOL_SIZE > 100)
  assert.ok(FALLBACK_QUOTE_COUNT > 100)
})

test('rust validation and crypto rules match the TypeScript client contract', () => {
  const validation = fs.readFileSync(path.resolve('src-tauri/src/validation.rs'), 'utf8')

  const validationConstants = [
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
  for (const declaration of validationConstants) {
    assert.ok(validation.includes(declaration), `validation.rs is missing: ${declaration}`)
  }

  assert.match(validation, /"time" \| "words" \| "quote" => Ok\(\(\)\)/)
  for (const difficulty of [
    'beginner',
    'intermediate',
    'advanced',
    'mixed',
    'all',
    'easy',
    'medium',
    'hard'
  ]) {
    assert.ok(validation.includes(`"${difficulty}"`), `missing difficulty tier: ${difficulty}`)
  }

  assert.ok(validation.includes('MAX_LESSON_ID_LEN'))
  assert.ok(validation.includes('c.is_ascii_lowercase() || c.is_ascii_digit() || c == \'-\''))
  assert.ok(validation.includes('trimmed.len() > 32'))
  assert.ok(validation.includes('matches!(c, \'\\\'\' | \'-\')'))
  assert.ok(validation.includes('key == "settings.profileImage"'))
  assert.ok(validation.includes('return Err("Setting key is deprecated".to_string());'))

  assert.ok(validation.includes('if parsed.scheme() != "https"'))
  assert.ok(validation.includes('!parsed.username().is_empty() || parsed.password().is_some()'))
  assert.ok(validation.includes('host.ends_with(".gutenberg.org")'))
  assert.ok(validation.includes('host == "gutenberg.pglaf.org"'))
  assert.ok(validation.includes('host == "gutendex.com"'))

  const crypto = fs.readFileSync(path.resolve('src-tauri/src/crypto.rs'), 'utf8')
  assert.ok(crypto.includes('use aes_gcm'))
  assert.ok(crypto.includes('Aes256Gcm'))
  assert.ok(crypto.includes('use sha2::{Digest, Sha256}'))
  assert.ok(crypto.includes('use zeroize::Zeroizing'))
  assert.ok(crypto.includes('pub const KEY_VERSION_V2: i64 = 2;'))
  assert.ok(crypto.includes('const SECRET_LEN: usize = 32;'))
  assert.ok(crypto.includes('const NONCE_LEN: usize = 12;'))
  assert.ok(crypto.includes('pub const RECORD_ID_LEN: usize = 16;'))
  assert.ok(
    crypto.includes('const LEGACY_V1_KEY: &[u8; 32] = b"TypingZone-Levels-Key-2026-00001";'),
    'legacy v1 key must stay available for one-time migration'
  )
})

test('rust cargo profile, dependencies, and command surface stay production-ready', () => {
  const cargo = fs.readFileSync(path.resolve('src-tauri/Cargo.toml'), 'utf8')
  assert.ok(cargo.includes('edition = "2021"'))
  assert.ok(cargo.includes('crate-type = ["rlib"]'))
  for (const dep of [
    'tauri = { version = "2"',
    'serde = { version = "1"',
    'rusqlite = { version = "0.32", features = ["bundled"] }',
    'reqwest = { version = "0.13", default-features = false, features = ["json", "native-tls"] }',
    'tauri-plugin-updater = "2"',
    'tauri-plugin-process = "2"',
    'aes-gcm = "0.10"',
    'getrandom = "0.4"',
    'sha2 = "0.11"',
    'url = "2"',
    'zeroize = "1"'
  ]) {
    assert.ok(cargo.includes(dep), `Cargo.toml is missing dependency: ${dep}`)
  }

  assert.ok(cargo.includes('[profile.dev]'))
  assert.match(cargo, /\[profile\.dev\][\s\S]*?debug = 0[\s\S]*?incremental = false/)
  assert.ok(cargo.includes('[profile.release]'))
  assert.ok(cargo.includes('panic = "abort"'))
  assert.ok(cargo.includes('codegen-units = 1'))
  assert.ok(cargo.includes('lto = true'))
  assert.ok(cargo.includes('opt-level = "s"'))
  assert.ok(cargo.includes('strip = true'))

  const main = fs.readFileSync(path.resolve('src-tauri/src/main.rs'), 'utf8')
  assert.ok(main.includes('typingzone_lib::run()'))

  const lib = fs.readFileSync(path.resolve('src-tauri/src/lib.rs'), 'utf8')
  const commands = lib.match(/#\[tauri::command\]/g) ?? []
  assert.ok(commands.length >= 20, `expected many Tauri commands, found ${commands.length}`)
  assert.ok(lib.includes('.invoke_handler(tauri::generate_handler!['))
  assert.ok(lib.includes('#[cfg(test)]'))
  assert.ok(lib.includes('validate_mode("invalid").is_err()'))
  assert.ok(lib.includes('is_allowed_gutenberg_url("https://www.gutenberg.org/files/1342/1342-0.txt")'))
  assert.equal(
    lib.includes('is_allowed_gutenberg_url("http://127.0.0.1:8080/secret")'),
    true,
    'localhost Gutenberg URLs must stay rejected'
  )
})

test('themes, formatters, class merging, and the issue bus stay deterministic', () => {
  assert.deepEqual(
    THEMES.map((theme) => theme.id),
    ['dark', 'white', 'parchment']
  )
  assert.equal(DEFAULT_THEME.id, 'dark')
  assert.equal(normalizeThemeId('white'), 'white')
  assert.equal(normalizeThemeId('paper'), 'parchment')
  assert.equal(normalizeThemeId('parchment'), 'parchment')
  assert.equal(normalizeThemeId('midnight'), 'dark')
  assert.equal(normalizeThemeId(undefined), 'dark')
  assert.equal(getTheme('paper').id, 'parchment')
  assert.equal(getTheme('unknown'), DEFAULT_THEME)

  assert.equal(formatTime(0), '0')
  assert.equal(formatTime(59.9), '59')
  assert.equal(formatTime(60), '1:00')
  assert.equal(formatTime(65), '1:05')
  assert.equal(formatTime(-5), '0')
  assert.equal(formatDuration(0), '0s')
  assert.equal(formatDuration(59.4), '59s')
  assert.equal(formatDuration(60), '1m 0s')
  assert.equal(formatDuration(125), '2m 5s')
  assert.equal(formatDuration(3600), '1h 0m')

  assert.equal(clamp(-5, 0, 10), 0)
  assert.equal(clamp(5, 0, 10), 5)
  assert.equal(clamp(50, 0, 10), 10)
  assert.match(cn('px-2', 'px-4'), /px-4/)
  assert.match(timeAgo(new Date().toISOString()), /just now/)
  assert.equal(timeAgo('not-a-date'), 'just now')
  assert.equal(timeAgo(new Date(Date.now() - 2 * 3600 * 1000).toISOString()), '2h ago')
  assert.equal(timeAgo(new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString()), '3d ago')

  const events = []
  globalThis.window = { dispatchEvent: (event) => events.push(event) }
  emitIssue({ level: 'warning', message: 'disk full', source: 'test' })
  assert.equal(events.length, 1)
  assert.equal(events[0].type, 'tz:issue')
  assert.equal(events[0].detail.message, 'disk full')
  assert.equal(events[0].detail.level, 'warning')

  globalThis.window = undefined
  assert.doesNotThrow(() => emitIssue({ level: 'info', message: 'ignored' }))
  globalThis.window = {}
})

test('lesson navigation, drill clamping, and consistency edge cases stay bounded', () => {
  assert.deepEqual(LESSON_STAGES, ['Home Row', 'Top Row', 'Bottom Row', 'Mastery'])
  assert.equal(getLesson('home-left').order, 1)
  assert.equal(getNextLesson('home-left').id, 'home-right')
  assert.equal(getNextLesson('punctuation-flow'), undefined)
  assert.equal(getNextLesson('missing-lesson'), undefined)

  for (const lesson of LESSONS) {
    const words = buildLessonWords(lesson)
    assert.equal(words.length, lesson.wordCount, `${lesson.id} should honor its word count`)
    assert.ok(words.every((word) => word.length > 0))
    let repeats = 0
    for (let i = 1; i < words.length; i += 1) {
      if (words[i] === words[i - 1]) repeats += 1
    }
    assert.equal(repeats, 0, `${lesson.id} should avoid back-to-back repeats`)
  }

  assert.deepEqual(buildMissedWordsDrill([], 10), [])
  assert.equal(buildMissedWordsDrill(['a', 'b'], 1).length, 12)
  assert.equal(buildMissedWordsDrill(['a', 'b'], 100).length, 40)
  assert.deepEqual(buildMissedWordsDrill(['x'.repeat(33)], 10), [])

  assert.equal(computeConsistency([], 88), 88)
  assert.equal(computeConsistency([{ second: 1, wpm: 60, raw: 60, errors: 0 }], 91.26), 91.3)
  assert.equal(computeConsistency([{ second: 1, wpm: 0, raw: 0, errors: 0 }], 93), 93)
  const perfect = Array.from({ length: 5 }, (_, i) => ({
    second: i + 1,
    wpm: 60,
    raw: 60,
    errors: 0
  }))
  assert.equal(computeConsistency(perfect), 100)
})

test('scoring and progression math stays monotonic across edge values', () => {
  assert.equal(computeMultiplier(-3), 1)
  assert.equal(computeMultiplier(0), 1)
  assert.equal(computeMultiplier(4), 1)
  assert.equal(computeMultiplier(5), 2)
  assert.equal(computeMultiplier(9), 2)
  assert.equal(computeMultiplier(10), 3)
  assert.equal(computeMultiplier(19), 4)
  assert.equal(computeMultiplier(20), 5)
  assert.equal(computeMultiplier(1000), 5)

  assert.equal(computeWordScore(0, 0), 10)
  assert.equal(computeWordScore(3, 0, -50), 30)
  assert.equal(computeWordScore(4, 10, 12), (40 + 12) * 3)
  assert.equal(computeAccuracy(-5, 10), 0)
  assert.equal(computeAccuracy(20, 10), 100)
  assert.equal(computeAccuracy(0, 0), 100)
  assert.equal(computeLiveWpm(0, 10), 0)
  assert.equal(computeLiveWpm(100, 0.4), 0)
  assert.equal(computeLiveWpm(100, 60), 20)
  assert.equal(computeWaveLevel(-10), 1)
  assert.equal(computeWaveLevel(7), 1)
  assert.equal(computeWaveLevel(8), 2)
  assert.equal(computeWaveLevel(23), 3)
  assert.equal(computeWaveLevel(24), 4)

  assert.equal(getArcadeLevelRequirement(1).minCombo, 0)
  assert.equal(getArcadeLevelRequirement(5).tierLabel, 'Easy')
  assert.equal(getArcadeLevelRequirement(6).minWords, 12)
  assert.equal(getArcadeLevelRequirement(10).minCombo, 3)
  assert.equal(getArcadeLevelRequirement(11).tierLabel, 'Hard')
  assert.equal(getArcadeLevelRequirement(20).minCombo, 6)
  assert.equal(getArcadeLevelRequirement(21).tierLabel, 'Very Hard')
  assert.equal(getArcadeLevelRequirement(30).minCombo, 12)

  const tinyRun = evaluateArcadeLevelUnlock(1, {
    wpm: 0,
    accuracy: 0,
    wordsCleared: 0,
    maxCombo: 0
  })
  assert.equal(tinyRun.unlocked, false)
  assert.equal(tinyRun.nextLevelName, null)
  assert.match(tinyRun.reason, /8 words/)
  assert.match(tinyRun.reason, /10 WPM/)
  assert.match(tinyRun.reason, /90% acc/)

  const finalUnlock = evaluateArcadeLevelUnlock(30, {
    wpm: 500,
    accuracy: 100,
    wordsCleared: 500,
    maxCombo: 500
  })
  assert.equal(finalUnlock.unlocked, true)
  assert.equal(finalUnlock.nextLevelName, getLevel(30).name)
})

test('arcade score storage handles defaults, corruption, favourites, and zero runs', () => {
  assert.equal(ALL_GAME_IDS.length, GAMES.length)
  assert.equal(new Set(ALL_GAME_IDS).size, ALL_GAME_IDS.length)
  assert.ok(ALL_GAME_IDS.includes('code-terminal'))
  assert.ok(ALL_GAME_IDS.includes('raindrops'))
  assert.deepEqual(EMPTY_HIGH_SCORE, {
    bestScore: 0,
    bestWpm: 0,
    bestCombo: 0,
    bestWords: 0,
    plays: 0,
    isFavorite: false,
    updatedAt: null
  })

  globalThis.localStorage = createMemoryStorage()
  clearGameScores()

  assert.deepEqual(getGameHighScore('raindrops'), { ...EMPTY_HIGH_SCORE })

  globalThis.localStorage.setItem('tz.gameScores.v1', '{not json')
  const recovered = loadGameScores()
  assert.equal(recovered['raindrops'].bestScore, 0)
  assert.equal(recovered['code-terminal'].plays, 0)

  const zeroRun = recordGameScore('cyber-duel', {
    score: 0,
    wpm: 0,
    maxCombo: 0,
    wordsCleared: 0
  })
  assert.equal(zeroRun.isNewBest, false)
  assert.equal(zeroRun.record.bestScore, 0)
  assert.equal(zeroRun.record.plays, 1)

  const negativeRun = recordGameScore('cyber-duel', {
    score: -25,
    wpm: 10,
    maxCombo: 2,
    wordsCleared: 3
  })
  assert.equal(negativeRun.isNewBest, false)
  assert.equal(negativeRun.record.bestScore, 0)
  assert.equal(negativeRun.record.plays, 2)

  const favorited = toggleFavoriteGame('cyber-duel')
  assert.equal(favorited.isFavorite, true)
  assert.equal(toggleFavoriteGame('cyber-duel').isFavorite, false)

  clearGameScores()
  assert.equal(loadGameScores()['cyber-duel'].plays, 0)
})

