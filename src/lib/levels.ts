import type { Difficulty } from '../types'

export const LEVEL_COUNT = 30

const LEVEL_NAMES = [
  'Key Rookie',
  'Key Apprentice',
  'Keyboard Sprint',
  'Data Phantom',
  'Speed Demon',
  'Matrix Master',
  'Keyboard Ninja',
  'Mecha Commander',
  'Cosmic Weaver',
  'Firebrand',
  'Spellbound Typist',
  'Beat Typist',
  'Abyssal Typist',
  'Clockwork Scribe',
  'Voxel Master',
  'Zen Typist',
  'Toxic Speedster',
  'Storm Weaver',
  'Glacial Archon',
  'Void Archon',
  'Solar Archon',
  'Skyfire Eagle',
  'Lionheart Apex',
  'Lightspeed Phantom',
  'Gravity Weaver',
  'Biomatrix Overlord',
  'Sky Admiral of the Void',
  'Sonic Maestro',
  'Forge Archon',
  'Omniscient Sovereign'
]

export interface LevelDefinition {
  level: number
  name: string
  imageName: string
  difficulty: Difficulty
  wordCount: number
  targetWpm: number
  targetAccuracy: number
  punctuation: boolean
  numbers: boolean
}

function buildLevel(level: number): LevelDefinition {
  const beginner = level <= 10
  const intermediate = level >= 11 && level <= 20

  const difficulty: Difficulty = beginner ? 'beginner' : intermediate ? 'intermediate' : 'advanced'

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
    level,
    name: LEVEL_NAMES[level - 1],
    imageName: `level-${level}.webp`,
    difficulty,
    wordCount,
    targetWpm,
    targetAccuracy,
    punctuation: !beginner,
    numbers: level >= 16
  }
}

export const LEVELS: LevelDefinition[] = Array.from({ length: LEVEL_COUNT }, (_, index) =>
  buildLevel(index + 1)
)

export function getLevel(level: number): LevelDefinition {
  return LEVELS[Math.min(LEVEL_COUNT, Math.max(1, level)) - 1]
}

export function levelImageSrc(imageName: string): string {
  const safe = imageName.replace(/[^a-zA-Z0-9._-]/g, '').replace(/^\.+/, '')
  const base = import.meta.env?.BASE_URL ?? '/'
  return `${base}level-pics/${safe}`
}

export function levelTier(level: number): string {
  if (level <= 10) return 'Foundation'
  if (level <= 20) return 'Momentum'
  return 'Mastery'
}
