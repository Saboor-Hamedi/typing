import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { getLevels, saveLevelAttempt } from '../lib/api'
import { emitIssue } from '../lib/issueBus'
import { LEVELS, LEVEL_COUNT, getLevel, levelImageSrc, type LevelDefinition } from '../lib/levels'
import type { LevelAttempt, LevelRecord } from '../types'

interface LevelProgressValue {
  levels: LevelRecord[] | null
  loading: boolean
  byLevel: Map<number, LevelRecord>
  tamperedLevels: number[]
  completedCount: number
  remainingCount: number
  progress: number
  currentLevel: LevelDefinition
  currentRecord: LevelRecord | undefined
  getRecord: (level: number) => LevelRecord | undefined
  recordAttempt: (attempt: LevelAttempt) => Promise<LevelRecord>
  refresh: () => Promise<void>
}

const LevelProgressContext = createContext<LevelProgressValue | null>(null)
const preloadedImages = new Set<string>()

function emptyRecord(level: number): LevelRecord {
  return {
    level,
    image_name: getLevel(level).imageName,
    best_wpm: 0,
    best_accuracy: 0,
    attempts: 0,
    completed_at: null,
    tampered: false
  }
}

function applyAttempt(record: LevelRecord | undefined, attempt: LevelAttempt): LevelRecord {
  const base = record ?? emptyRecord(attempt.level)
  return {
    ...base,
    best_wpm: Math.max(base.best_wpm, attempt.wpm),
    best_accuracy: Math.max(base.best_accuracy, attempt.accuracy),
    attempts: base.attempts + 1,
    completed_at: base.completed_at ?? (attempt.passed ? new Date().toISOString() : null)
  }
}

function replaceRecord(levels: LevelRecord[], record: LevelRecord): LevelRecord[] {
  return levels.map((item) => (item.level === record.level ? record : item))
}

export function LevelProgressProvider({ children }: { children: ReactNode }) {
  const [levels, setLevels] = useState<LevelRecord[] | null>(null)
  const [loading, setLoading] = useState(false)
  const levelsRef = useRef<LevelRecord[] | null>(null)
  levelsRef.current = levels

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const next = await getLevels()
      setLevels(next)
      const tampered = next.filter((item) => item.tampered).map((item) => item.level)
      if (tampered.length > 0) {
        emitIssue({
          level: 'error',
          message: `Level integrity check failed for level${tampered.length > 1 ? 's' : ''} ${tampered.join(', ')}.`,
          source: 'levels',
          detail: 'Encrypted level records failed AES-GCM authentication and were locked.'
        })
      }
    } catch (error) {
      setLevels((previous) => previous ?? LEVELS.map((level) => emptyRecord(level.level)))
      emitIssue({
        level: 'warning',
        message: 'Level progress could not be loaded.',
        source: 'levels',
        detail: error instanceof Error ? error.stack : String(error)
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const byLevel = useMemo(
    () => new Map((levels ?? []).map((record) => [record.level, record])),
    [levels]
  )

  const tamperedLevels = useMemo(
    () => (levels ?? []).filter((record) => record.tampered).map((record) => record.level),
    [levels]
  )

  const completedCount = useMemo(
    () => (levels ?? []).filter((record) => record.completed_at && !record.tampered).length,
    [levels]
  )

  const currentLevel = useMemo(
    () =>
      LEVELS.find((level) => {
        const record = byLevel.get(level.level)
        return !record?.completed_at || Boolean(record.tampered)
      }) ?? LEVELS[LEVEL_COUNT - 1],
    [byLevel]
  )

  useEffect(() => {
    for (let offset = 0; offset < 3; offset += 1) {
      const level = LEVELS[currentLevel.level - 1 + offset]
      if (!level) continue
      const src = levelImageSrc(level.imageName)
      if (preloadedImages.has(src)) continue
      preloadedImages.add(src)
      const image = new Image()
      image.decoding = 'async'
      image.src = src
    }
  }, [currentLevel])

  const recordAttempt = useCallback(async (attempt: LevelAttempt) => {
    const previousSnapshot = levelsRef.current
    const previousRecord = previousSnapshot?.find((item) => item.level === attempt.level)
    const optimistic = applyAttempt(previousRecord, attempt)

    setLevels((previous) => {
      const base = previous ?? LEVELS.map((level) => emptyRecord(level.level))
      return replaceRecord(base, optimistic)
    })

    try {
      const saved = await saveLevelAttempt(attempt)
      setLevels((previous) => {
        const base = previous ?? LEVELS.map((level) => emptyRecord(level.level))
        return replaceRecord(base, saved)
      })
      return saved
    } catch (error) {
      // Roll back optimistic state whenever the encrypted backend rejects the attempt.
      setLevels(previousSnapshot)
      emitIssue({
        level: 'warning',
        message: 'Level progress could not be saved.',
        source: 'levels',
        detail: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }, [])

  const getRecord = useCallback((level: number) => byLevel.get(level), [byLevel])

  const value = useMemo<LevelProgressValue>(
    () => ({
      levels,
      loading,
      byLevel,
      tamperedLevels,
      completedCount,
      remainingCount: LEVEL_COUNT - completedCount,
      progress: Math.round((completedCount / LEVEL_COUNT) * 100),
      currentLevel,
      currentRecord: byLevel.get(currentLevel.level),
      getRecord,
      recordAttempt,
      refresh
    }),
    [
      levels,
      loading,
      byLevel,
      tamperedLevels,
      completedCount,
      currentLevel,
      getRecord,
      recordAttempt,
      refresh
    ]
  )

  return <LevelProgressContext.Provider value={value}>{children}</LevelProgressContext.Provider>
}

export function useLevelProgress(): LevelProgressValue {
  const ctx = useContext(LevelProgressContext)
  if (!ctx) throw new Error('useLevelProgress must be used within LevelProgressProvider')
  return ctx
}
