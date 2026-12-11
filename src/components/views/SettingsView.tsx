import { useEffect, useState, type ReactNode } from 'react'
import { BookOpen, Check, Monitor, RefreshCw, Sparkles, Volume2 } from 'lucide-react'
import { useSettings } from '../../context/SettingsContext'
import { THEMES } from '../../lib/themes'
import { clearHistory, getQuoteCount, importGutenbergQuotes, isTauri } from '../../lib/api'
import { playClick } from '../../lib/sound'
import { cn } from '../../lib/utils'
import type { CaretStyle, Difficulty } from '../../types'

function Section({
  title,
  subtitle,
  children
}: {
  title: string
  subtitle?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl bg-elevated/15 p-5">
      <header className="mb-4">
        <h2 className="text-sm font-semibold text-text">{title}</h2>
        {subtitle && <p className="mt-1 text-[11px] text-sub">{subtitle}</p>}
      </header>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  )
}

function Toggle({
  label,
  description,
  checked,
  onChange
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      onClick={(event) => {
        onChange(!checked)
        event.currentTarget.blur()
      }}
      className="flex items-center justify-between gap-4 rounded-xl bg-elevated/25 px-4 py-3 text-left transition-colors hover:bg-elevated/40"
    >
      <span className="min-w-0">
        <span className="block text-xs font-medium text-text">{label}</span>
        {description && <span className="mt-0.5 block text-[11px] text-sub">{description}</span>}
      </span>
      <span
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
          checked ? 'bg-accent' : 'bg-line'
        )}
      >
        <span
          className={cn(
            'absolute h-5 w-5 rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-[22px]' : 'translate-x-0.5'
          )}
        />
      </span>
    </button>
  )
}

const CARET_STYLES: { id: CaretStyle; label: string }[] = [
  { id: 'line', label: 'Line' },
  { id: 'block', label: 'Block' },
  { id: 'underline', label: 'Underline' }
]

const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' }
]

export default function SettingsView() {
  const { settings, update, reset } = useSettings()
  const [status, setStatus] = useState('')
  const [quoteCount, setQuoteCount] = useState<number | null>(null)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    let cancelled = false
    getQuoteCount()
      .then((count) => {
        if (!cancelled) setQuoteCount(count)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const handleClearHistory = async () => {
    if (!window.confirm('Delete all locally stored test results?')) return
    await clearHistory()
    setStatus('History cleared.')
    window.setTimeout(() => setStatus(''), 2500)
  }

  const handleGutenbergSync = async () => {
    if (syncing) return
    setSyncing(true)
    setStatus('Reaching Project Gutenberg...')
    try {
      const result = await importGutenbergQuotes(60)
      setQuoteCount(result.total)
      setStatus(
        result.imported > 0
          ? `Imported ${result.imported} new quotes · ${result.total} saved locally.`
          : `Library is already up to date · ${result.total} quotes.`
      )
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Project Gutenberg import failed.')
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1000px]">
      <div className="fade-up">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
          preferences
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-text">Settings</h1>
        <p className="mt-1.5 text-sm text-sub">Tune the experience to your taste.</p>
      </div>

      <div className="mt-7 grid gap-4 lg:grid-cols-2">
        <Section title="Theme" subtitle="A palette for every mood.">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {THEMES.map((theme) => {
              const active = settings.theme === theme.id
              return (
                <button
                  key={theme.id}
                  onClick={() => update({ theme: theme.id })}
                  className={cn(
                    'group relative overflow-hidden rounded-xl p-3 text-left transition-all',
                    active
                      ? 'bg-accent-soft ring-1 ring-inset ring-accent/40'
                      : 'bg-elevated/25 hover:bg-elevated/40'
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-5 w-5 rounded-full ring-2 ring-black/20"
                      style={{ background: theme.accent }}
                    />
                    <span
                      className="h-5 w-5 rounded-full ring-2 ring-black/20"
                      style={{ background: theme.surface }}
                    />
                    <span
                      className="h-5 w-5 rounded-full ring-2 ring-black/20"
                      style={{ background: theme.bg }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[11px] font-medium text-text">{theme.name}</span>
                    {active && <Check size={13} className="text-accent" />}
                  </div>
                </button>
              )
            })}
          </div>
        </Section>

        <Section title="Typing feel" subtitle="Caret and feedback.">
          <div className="rounded-xl bg-elevated/25 px-4 py-3">
            <div className="mb-2 text-xs font-medium text-text">Caret style</div>
            <div className="seg w-full">
              {CARET_STYLES.map((style) => (
                <button
                  key={style.id}
                  className="pill flex-1 justify-center"
                  data-active={settings.caretStyle === style.id}
                  onClick={() => update({ caretStyle: style.id })}
                >
                  {style.label}
                </button>
              ))}
            </div>
          </div>
          <Toggle
            label="Smooth caret"
            description="Glide the caret between letters."
            checked={settings.smoothCaret}
            onChange={(value) => update({ smoothCaret: value })}
          />
          <Toggle
            label="Live WPM"
            description="Show words-per-minute while typing."
            checked={settings.liveWpm}
            onChange={(value) => update({ liveWpm: value })}
          />
          <Toggle
            label="Blind mode"
            description="Hide error highlights for a calmer flow."
            checked={settings.blindMode}
            onChange={(value) => update({ blindMode: value })}
          />
        </Section>

        <Section title="Test" subtitle="Content and audio.">
          <div className="rounded-xl bg-elevated/25 px-4 py-3">
            <div className="mb-2 text-xs font-medium text-text">Default difficulty</div>
            <div className="flex flex-wrap gap-1.5">
              {DIFFICULTIES.map((diff) => (
                <button
                  key={diff.id}
                  className="pill"
                  data-active={settings.difficulty === diff.id}
                  onClick={() => update({ difficulty: diff.id })}
                >
                  {diff.label}
                </button>
              ))}
            </div>
          </div>
          <Toggle
            label="Key sounds"
            description="Subtle synthesized clicks as you type."
            checked={settings.sound}
            onChange={(value) => {
              update({ sound: value })
              if (value) playClick('key', settings.soundVolume)
            }}
          />
          <div
            className={cn(
              'rounded-xl bg-elevated/25 px-4 py-3 transition-opacity',
              !settings.sound && 'opacity-50'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text">Volume</span>
              <span className="tnum text-[11px] font-semibold text-accent">
                {settings.soundVolume}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={300}
              step={5}
              value={settings.soundVolume}
              disabled={!settings.sound}
              aria-label="Key sound volume"
              onChange={(event) => {
                const next = Number(event.target.value)
                update({ soundVolume: next })
                if (settings.sound) playClick('key', next)
              }}
              className="volume-slider mt-3 w-full"
              style={{
                background: `linear-gradient(to right, var(--c-accent) ${Math.min(
                  100,
                  settings.soundVolume / 3
                )}%, var(--c-line) ${Math.min(100, settings.soundVolume / 3)}%)`
              }}
            />
            <div className="mt-1.5 flex justify-between text-[9px] text-faint">
              <span>live preview</span>
              <span>up to 300%</span>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-elevated/25 px-4 py-3 text-[11px] text-sub">
            <Volume2 size={14} className="text-accent" />
            Audio is generated in real time — no files, no downloads.
          </div>
        </Section>

        <Section
          title="Quote library"
          subtitle="Real prose from Project Gutenberg, saved in your local database."
        >
          <div className="flex items-center justify-between gap-3 rounded-xl bg-elevated/25 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <BookOpen size={16} />
              </span>
              <div>
                <div className="text-xs font-medium text-text">Project Gutenberg</div>
                <div className="text-[11px] text-sub">
                  {quoteCount === null ? 'Counting quotes…' : `${quoteCount} quotes saved locally`}
                </div>
              </div>
            </div>
            <button
              className="btn btn-accent"
              disabled={syncing || !isTauri()}
              onClick={() => void handleGutenbergSync()}
              title={isTauri() ? 'Fetch new quotes' : 'Only available in the desktop app'}
            >
              <RefreshCw size={14} className={syncing ? 'animate-spin' : undefined} />
              {syncing ? 'Syncing' : 'Sync'}
            </button>
          </div>
          <p className="text-[11px] text-faint">
            Quotes are fetched from the Gutenberg catalog and stored in SQLite. Word tests always
            stay offline.
          </p>
          {status && <p className="text-[11px] text-accent">{status}</p>}
        </Section>

        <Section title="Data & about" subtitle="Everything stays on your device.">
          <div className="flex flex-col gap-2.5">
            <button className="btn justify-start" onClick={() => void handleClearHistory()}>
              Clear test history
            </button>
            <button className="btn justify-start" onClick={reset}>
              Reset all settings
            </button>
          </div>
          <div className="mt-1 space-y-2 rounded-xl bg-elevated/25 px-4 py-3 text-[11px] text-sub">
            <div className="flex items-center gap-2">
              <Monitor size={13} className="text-accent" /> Tauri 2 · React 19 · TypeScript
            </div>
            <div className="flex items-center gap-2">
              <Sparkles size={13} className="text-accent" /> Rust + SQLite local backend
            </div>
            <div className="pt-1 text-faint">
              {isTauri()
                ? 'Desktop mode — native storage active.'
                : 'Browser preview — localStorage fallback.'}
            </div>
          </div>
        </Section>
      </div>
    </div>
  )
}
