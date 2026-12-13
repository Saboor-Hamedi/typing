import type { TestSample } from '../types'

export type LessonStage = 'Home Row' | 'Top Row' | 'Bottom Row' | 'Mastery'

export interface LessonDefinition {
  id: string
  order: number
  stage: LessonStage
  title: string
  subtitle: string
  focusKeys: string[]
  fingerTip: string
  targetWpm: number
  targetAccuracy: number
  wordCount: number
  pool: string[]
}

export const LESSON_STAGES: LessonStage[] = ['Home Row', 'Top Row', 'Bottom Row', 'Mastery']

export const LESSONS: LessonDefinition[] = [
  {
    id: 'home-left',
    order: 1,
    stage: 'Home Row',
    title: 'Left Home Anchor',
    subtitle: 'Build muscle memory on A, S, D, F, and the G reach.',
    focusKeys: ['a', 's', 'd', 'f', 'g'],
    fingerTip: 'Rest left pinky through index on A S D F; slide index slightly right for G.',
    targetWpm: 20,
    targetAccuracy: 94,
    wordCount: 24,
    pool: [
      'sad',
      'dad',
      'fad',
      'gas',
      'gag',
      'sag',
      'add',
      'ads',
      'ass',
      'gads',
      'fads',
      'dads',
      'gags',
      'sags',
      'daff',
      'gaff',
      'flag',
      'glad',
      'slag',
      'fast',
      'dash',
      'gash',
      'sash',
      'lass'
    ].filter((w) => /^[asdfg]+$/.test(w))
  },
  {
    id: 'home-right',
    order: 2,
    stage: 'Home Row',
    title: 'Right Home Anchor',
    subtitle: 'Steady right-hand cadence on H, J, K, L, and semicolon.',
    focusKeys: ['h', 'j', 'k', 'l', ';'],
    fingerTip: 'Anchor right fingers on J K L ; and tap H with your right index finger.',
    targetWpm: 20,
    targetAccuracy: 94,
    wordCount: 24,
    pool: [
      'jkl',
      'ljk',
      'hjk',
      'kjh',
      'lkj',
      'hlk',
      'jhl',
      'klh',
      'jkl;',
      'hjk;',
      'lkj;',
      'khl',
      'jhk',
      'hlj',
      'lhk',
      'jlk',
      'khj',
      'hlk;'
    ]
  },
  {
    id: 'home-full',
    order: 3,
    stage: 'Home Row',
    title: 'Full Home Row Flow',
    subtitle: 'Alternate both hands smoothly across the complete home row.',
    focusKeys: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
    fingerTip: 'Keep wrists relaxed and strike Space lightly with your right thumb.',
    targetWpm: 26,
    targetAccuracy: 95,
    wordCount: 28,
    pool: [
      'ask',
      'all',
      'add',
      'ash',
      'dad',
      'dash',
      'fall',
      'flag',
      'flash',
      'flask',
      'glad',
      'glass',
      'had',
      'half',
      'hall',
      'hash',
      'has',
      'jag',
      'lad',
      'lag',
      'lash',
      'lass',
      'sad',
      'salad',
      'sash',
      'shall',
      'slag',
      'slash',
      'alfalfa',
      'gala',
      'halls',
      'falls',
      'flags',
      'glads'
    ]
  },
  {
    id: 'top-reach',
    order: 4,
    stage: 'Top Row',
    title: 'Top Row Reaches',
    subtitle: 'Extend cleanly up to Q W E R T Y U I O P and return home.',
    focusKeys: ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
    fingerTip: 'Reach upward with one finger at a time while neighboring fingers stay anchored.',
    targetWpm: 28,
    targetAccuracy: 94,
    wordCount: 28,
    pool: [
      'try',
      'top',
      'out',
      'our',
      'you',
      'your',
      'tree',
      'true',
      'type',
      'quiet',
      'quite',
      'power',
      'write',
      'route',
      'quote',
      'equip',
      'orbit',
      'pretty',
      'poetry',
      'query',
      'tower',
      'trophy',
      'purity',
      'report',
      'output',
      'pepper',
      'proper',
      'utopia',
      'worry',
      'youth'
    ]
  },
  {
    id: 'home-top-blend',
    order: 5,
    stage: 'Top Row',
    title: 'Home + Top Fluency',
    subtitle: 'Flow through everyday English words across the middle and upper rows.',
    focusKeys: ['e', 'r', 't', 'i', 'o', 'a', 's', 'd', 'l'],
    fingerTip: 'Look one word ahead so your fingers glide instead of hesitating between keys.',
    targetWpm: 34,
    targetAccuracy: 95,
    wordCount: 30,
    pool: [
      'light',
      'water',
      'forest',
      'steady',
      'quiet',
      'hearth',
      'trail',
      'great',
      'float',
      'earth',
      'field',
      'shore',
      'spark',
      'clear',
      'glass',
      'drift',
      'still',
      'story',
      'world',
      'fresh',
      'first',
      'later',
      'start',
      'focus',
      'skill',
      'craft',
      'steel',
      'glide',
      'words',
      'ridge'
    ]
  },
  {
    id: 'bottom-reach',
    order: 6,
    stage: 'Bottom Row',
    title: 'Bottom Row Precision',
    subtitle: 'Curl cleanly down to Z X C V B N M without lifting your wrists.',
    focusKeys: ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.'],
    fingerTip: 'Index fingers cover V/B and N/M; return immediately to F and J after each tap.',
    targetWpm: 30,
    targetAccuracy: 94,
    wordCount: 28,
    pool: [
      'calm',
      'mind',
      'move',
      'beam',
      'vine',
      'zone',
      'next',
      'text',
      'back',
      'comb',
      'vent',
      'mint',
      'cave',
      'zinc',
      'maze',
      'menu',
      'main',
      'name',
      'moon',
      'bank',
      'branch',
      'canvas',
      'common',
      'number',
      'cabin',
      'bloom',
      'vivid',
      'box',
      'mix',
      'even'
    ]
  },
  {
    id: 'full-alphabet',
    order: 7,
    stage: 'Bottom Row',
    title: 'Full Alphabet Rhythm',
    subtitle: 'Balanced 26-letter vocabulary designed for smooth hand alternation.',
    focusKeys: ['a', 'e', 'm', 'n', 'v', 'w', 'x', 'z'],
    fingerTip: 'Aim for an even metronome tempo—steady rhythm beats frantic bursts.',
    targetWpm: 38,
    targetAccuracy: 96,
    wordCount: 32,
    pool: [
      'balance',
      'rhythm',
      'velvet',
      'quartz',
      'horizon',
      'lantern',
      'meadow',
      'compass',
      'whisper',
      'journey',
      'crystal',
      'vibrant',
      'cascade',
      'harbor',
      'phoenix',
      'glimmer',
      'zephyr',
      'kinetic',
      'harmony',
      'mosaic',
      'timber',
      'summit',
      'ember',
      'solstice',
      'ripple',
      'voyage',
      'canvas',
      'nectar'
    ]
  },
  {
    id: 'shift-capitals',
    order: 8,
    stage: 'Mastery',
    title: 'Shift & Capitals',
    subtitle: 'Coordinate opposite-hand Shift pinky presses cleanly at speed.',
    focusKeys: ['Shift', 'A', 'M', 'S', 'T', 'W'],
    fingerTip: 'Use Right Shift for left-hand capitals and Left Shift for right-hand capitals.',
    targetWpm: 35,
    targetAccuracy: 95,
    wordCount: 28,
    pool: [
      'April',
      'Monday',
      'Tokyo',
      'Paris',
      'London',
      'River',
      'Summit',
      'Beacon',
      'Autumn',
      'Winter',
      'Spring',
      'Summer',
      'Sierra',
      'Alpine',
      'Meridian',
      'Pacific',
      'Atlantic',
      'Horizon',
      'North',
      'South',
      'West',
      'East',
      'Aurora',
      'Zenith',
      'Solstice',
      'Harbor',
      'Cascade',
      'Velocity'
    ]
  },
  {
    id: 'numbers-row',
    order: 9,
    stage: 'Mastery',
    title: 'Number Row Confidence',
    subtitle: 'Reach up to digits 0–9 cleanly without looking down at the keys.',
    focusKeys: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    fingerTip: 'Anchor your thumb near Space as a reference point when stretching to numbers.',
    targetWpm: 32,
    targetAccuracy: 94,
    wordCount: 26,
    pool: [
      '10',
      '24',
      '36',
      '48',
      '50',
      '64',
      '75',
      '89',
      '90',
      '100',
      '128',
      '256',
      '365',
      '404',
      '512',
      '720',
      '808',
      '960',
      '1024',
      '2026',
      'step 1',
      'day 7',
      'row 4',
      'top 5',
      'set 8',
      'run 9'
    ].flatMap((entry) => entry.split(' '))
  },
  {
    id: 'punctuation-flow',
    order: 10,
    stage: 'Mastery',
    title: 'Punctuation & Prose',
    subtitle: 'Type natural sentences with commas, periods, hyphens, and questions.',
    focusKeys: ['.', ',', ';', "'", '?', '!', '-'],
    fingerTip:
      'Right middle hits comma, right ring hits period, right pinky handles slash and quotes.',
    targetWpm: 40,
    targetAccuracy: 95,
    wordCount: 28,
    pool: [
      'calm,',
      'steady,',
      'clear.',
      'why?',
      'ready!',
      "don't",
      "it's",
      "we'll",
      'well-paced',
      'day-by-day',
      'focus;',
      'breathe,',
      'begin.',
      'flow,',
      'rhythm:',
      'exact.',
      'swift!',
      'true?',
      "you've",
      'mid-stride',
      'smooth,',
      'gentle.',
      'next;',
      'keep',
      'going,',
      'finish',
      'strong.',
      'done!'
    ]
  }
]

export function getLesson(id: string): LessonDefinition | undefined {
  return LESSONS.find((lesson) => lesson.id === id)
}

export function getNextLesson(id: string): LessonDefinition | undefined {
  const current = getLesson(id)
  if (!current) return undefined
  return LESSONS.find((lesson) => lesson.order === current.order + 1)
}

export function buildLessonWords(lesson: LessonDefinition): string[] {
  const source = lesson.pool.length > 0 ? lesson.pool : ['asdf', 'jkl;']
  const out: string[] = []
  let prev = ''
  for (let i = 0; i < lesson.wordCount; i += 1) {
    // Mix deterministic coverage of all pool items with gentle shuffling
    let pick = source[(i * 7 + Math.floor(Math.random() * source.length)) % source.length]
    if (pick === prev && source.length > 1) {
      pick = source[(source.indexOf(pick) + 1) % source.length]
    }
    out.push(pick)
    prev = pick
  }
  return out
}

/**
 * Build a focused 24-word drill from the exact words missed in a run,
 * interleaved cleanly so no word repeats back-to-back.
 */
export function buildMissedWordsDrill(missedWords: string[], count = 24): string[] {
  const unique = Array.from(
    new Set(missedWords.map((w) => w.trim()).filter((w) => w.length > 0 && w.length <= 32))
  )
  if (!unique.length) return []
  const targetCount = Math.max(12, Math.min(40, count))
  const out: string[] = []
  for (let i = 0; i < targetCount; i += 1) {
    const idx = unique.length > 1 ? (i + Math.floor(i / unique.length)) % unique.length : 0
    out.push(unique[idx])
  }
  return out
}

/**
 * Compute typing pace consistency (0-100%) from per-second WPM samples using
 * the coefficient of variation: 100 * (1 - stddev / mean).
 */
export function computeConsistency(samples: TestSample[], fallbackAccuracy = 100): number {
  const values = samples
    .map((s) => (s.raw > 0 ? s.raw : s.wpm))
    .filter((v) => Number.isFinite(v) && v > 0)

  // Drop the very first sample if we have enough samples (startup ramp is always noisy)
  const trimmed = values.length >= 4 ? values.slice(1) : values
  if (trimmed.length < 2) {
    return Math.round(Math.max(0, Math.min(100, fallbackAccuracy)) * 10) / 10
  }

  const mean = trimmed.reduce((sum, v) => sum + v, 0) / trimmed.length
  if (mean <= 0) return 0

  const variance = trimmed.reduce((sum, v) => sum + (v - mean) ** 2, 0) / trimmed.length
  const stddev = Math.sqrt(variance)
  const rawScore = 100 * (1 - stddev / mean)
  return Math.round(Math.max(0, Math.min(100, rawScore)) * 10) / 10
}
