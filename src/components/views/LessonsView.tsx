import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, GraduationCap, Hand, Target } from 'lucide-react'
import { getLessonProgress } from '../../lib/api'
import { LESSONS, LESSON_STAGES, type LessonDefinition } from '../../lib/lessons'
import { cn } from '../../lib/utils'
import type { LessonProgressRecord } from '../../types'

interface LessonsViewProps {
  onStartLesson: (lesson: LessonDefinition) => void
}

export default function LessonsView({ onStartLesson }: LessonsViewProps) {
  const [records, setRecords] = useState<LessonProgressRecord[]>([])

  useEffect(() => {
    let cancelled = false
    getLessonProgress()
      .then((rows) => {
        if (!cancelled) setRecords(rows)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const progressMap = useMemo(() => {
    const map = new Map<string, LessonProgressRecord>()
    for (const row of records) {
      map.set(row.lesson_id, row)
    }
    return map
  }, [records])

  const clearedCount = useMemo(
    () => LESSONS.filter((lesson) => Boolean(progressMap.get(lesson.id)?.completed_at)).length,
    [progressMap]
  )

  const nextLesson = useMemo(
    () => LESSONS.find((lesson) => !progressMap.get(lesson.id)?.completed_at) ?? LESSONS[0],
    [progressMap]
  )

  const pct = Math.round((clearedCount / LESSONS.length) * 100)

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      <div className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            guided touch typing
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Finger Lessons
          </h1>
          <p className="mt-1.5 max-w-lg text-sm text-sub">
            Step-by-step drills paired with the live hand guide. Master each row before building speed.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-accent"
          onClick={() => onStartLesson(nextLesson)}
        >
          <GraduationCap size={15} />
          {clearedCount === 0
            ? 'Start Lesson 1'
            : clearedCount === LESSONS.length
              ? 'Practice Mastery'
              : `Continue · Lesson ${nextLesson.order}`}
          <ArrowRight size={15} />
        </button>
      </div>

      <div className="fade-up mt-6 rounded-2xl border border-line/50 bg-surface/75 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-text">
            Curriculum progress
          </span>
          <span className="tnum text-sub">
            <strong className="text-accent">{clearedCount}</strong> / {LESSONS.length} lessons cleared ({pct}%)
          </span>
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-bg/60">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent/70 to-accent transition-[width] duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="mt-7 space-y-7">
        {LESSON_STAGES.map((stage) => {
          const stageLessons = LESSONS.filter((lesson) => lesson.stage === stage)
          return (
            <section key={stage} className="fade-up">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-sub">
                  {stage}
                </h2>
                <span className="tnum text-[11px] text-faint">
                  {stageLessons.filter((l) => Boolean(progressMap.get(l.id)?.completed_at)).length}/
                  {stageLessons.length}
                </span>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {stageLessons.map((lesson) => {
                  const rec = progressMap.get(lesson.id)
                  const cleared = Boolean(rec?.completed_at)
                  const isRecommended = lesson.id === nextLesson.id && !cleared

                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => onStartLesson(lesson)}
                      className={cn(
                        'group flex flex-col rounded-2xl border bg-surface/75 p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-accent/50 hover:bg-surface',
                        cleared
                          ? 'border-accent/35'
                          : isRecommended
                            ? 'border-accent/60 shadow-[0_0_24px_-12px_color-mix(in_srgb,var(--c-accent)_45%,transparent)]'
                            : 'border-line/50'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
                          lesson {lesson.order}
                        </span>
                        {cleared ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                            <Check size={11} /> Cleared
                          </span>
                        ) : isRecommended ? (
                          <span className="rounded-full border border-accent/40 bg-accent-soft/70 px-2 py-0.5 text-[10px] font-semibold text-accent">
                            Up next
                          </span>
                        ) : null}
                      </div>

                      <h3 className="mt-1.5 text-sm font-semibold text-text group-hover:text-accent">
                        {lesson.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-sub">{lesson.subtitle}</p>

                      <div className="mt-3 flex flex-wrap gap-1">
                        {lesson.focusKeys.slice(0, 8).map((key) => (
                          <kbd
                            key={key}
                            className="rounded border border-line/70 bg-elevated/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-text"
                          >
                            {key}
                          </kbd>
                        ))}
                        {lesson.focusKeys.length > 8 && (
                          <span className="px-1 py-0.5 text-[10px] text-faint">
                            +{lesson.focusKeys.length - 8}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-start gap-1.5 text-[11px] leading-snug text-faint">
                        <Hand size={12} className="mt-0.5 shrink-0 text-accent/70" />
                        <span>{lesson.fingerTip}</span>
                      </div>

                      <div className="mt-auto flex items-center justify-between border-t border-line/40 pt-3 text-[11px]">
                        <span className="tnum inline-flex items-center gap-1 text-sub">
                          <Target size={11} className="text-accent/80" />
                          {lesson.targetWpm} wpm · {lesson.targetAccuracy}%
                        </span>
                        {rec && rec.attempts > 0 ? (
                          <span className="tnum font-medium text-text">
                            Best {Math.round(rec.best_wpm)} wpm · {rec.best_accuracy.toFixed(0)}%
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-accent opacity-80 group-hover:opacity-100">
                            Start <ArrowRight size={12} />
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
