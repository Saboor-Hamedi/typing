export type Mode = 'time' | 'words' | 'quote'
export type Difficulty = 'beginner' | 'intermediate' | 'advanced' | 'mixed'
export type QuoteLength = 'short' | 'long'
export type CaretStyle = 'line' | 'block' | 'outline' | 'underline' | 'pill' | 'comet'
export type SoundProfile = 'thock' | 'clicky' | 'typewriter' | 'soft'
export type KeyboardLightingMode = 'accent' | 'rgb' | 'aurora' | 'ember' | 'off'
export type CrtPhosphor = 'emerald' | 'amber' | 'ice'
export type CrtBrightness = 'normal' | 'bright' | 'soft'
export type ComputerStyle =
  | 'crt-84'
  | 'beige-95'
  | 'studio-pro'
  | 'cyber-deck'
  | 'minimal-book'
  | 'eink-folio'
export type KeyboardStyle =
  | 'phosphor-mech'
  | 'retro-ibm'
  | 'alu-low'
  | 'tokyo-pbt'
  | 'terminal-brass'
  | 'transparent-ice'
export type View =
  | 'type'
  | 'games'
  | 'lessons'
  | 'levels'
  | 'history'
  | 'dashboard'
  | 'profile'
  | 'settings'

export interface Settings {
  theme: string
  mode: Mode
  timeLimit: number
  wordLimit: number
  quoteLength: QuoteLength
  difficulty: Difficulty
  punctuation: boolean
  numbers: boolean
  caretStyle: CaretStyle
  smoothCaret: boolean
  sound: boolean
  soundVolume: number
  soundProfile: SoundProfile
  blindMode: boolean
  liveWpm: boolean
  showKeyboard: boolean
  showFingerColors: boolean
  showHands: boolean
  keyboardLighting: KeyboardLightingMode
  crtPhosphor: CrtPhosphor
  crtBrightness: CrtBrightness
  computerStyle: ComputerStyle
  keyboardStyle: KeyboardStyle
}

export interface TestSample {
  t: number
  wpm: number
  raw: number
  errors: number
}

export interface TestResult {
  id: number
  wpm: number
  raw_wpm: number
  accuracy: number
  consistency?: number
  max_streak?: number
  mode: string
  mode_limit: number
  errors: number
  duration: number
  created_at: string
  is_personal_best?: boolean
}

export interface LevelRecord {
  level: number
  image_name: string
  best_wpm: number
  best_accuracy: number
  attempts: number
  completed_at: string | null
  tampered?: boolean
}

export interface LevelAttempt {
  level: number
  wpm: number
  accuracy: number
  passed: boolean
}

export interface HistoryStats {
  total_tests: number
  avg_wpm: number
  best_wpm: number
  avg_accuracy: number
  avg_consistency: number
  total_seconds: number
  total_words: number
  current_streak: number
  longest_streak: number
  today_tests: number
}

export interface MissedKeyEntry {
  key: string
  misses: number
}

export interface FinishedResult {
  wpm: number
  rawWpm: number
  accuracy: number
  consistency: number
  maxStreak: number
  errors: number
  duration: number
  samples: TestSample[]
  mode: Mode
  modeLimit: number
  correctChars: number
  incorrectChars: number
  totalChars: number
  missedWords: string[]
  missedKeys: MissedKeyEntry[]
  promptWords: string[]
  isPersonalBest?: boolean
}

export interface KeyStatDelta {
  key: string
  hits: number
  misses: number
}

export interface KeyStatRecord {
  key: string
  hits: number
  misses: number
  accuracy: number
}

export interface LessonProgressRecord {
  lesson_id: string
  best_wpm: number
  best_accuracy: number
  best_consistency: number
  attempts: number
  completed_at: string | null
  updated_at: string
}

export interface MissedWordRecord {
  word: string
  misses: number
  last_missed_at: string
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  mode: 'words',
  timeLimit: 30,
  wordLimit: 10,
  quoteLength: 'short',
  difficulty: 'mixed',
  punctuation: false,
  numbers: false,
  caretStyle: 'line',
  smoothCaret: true,
  sound: false,
  soundVolume: 100,
  soundProfile: 'thock',
  blindMode: false,
  liveWpm: true,
  showKeyboard: true,
  showFingerColors: false,
  showHands: true,
  keyboardLighting: 'accent',
  crtPhosphor: 'emerald',
  crtBrightness: 'normal',
  computerStyle: 'crt-84',
  keyboardStyle: 'phosphor-mech'
}

export const TIME_LIMITS = [15, 30, 60, 120]
export const WORD_LIMITS = [10, 25, 50, 100]
