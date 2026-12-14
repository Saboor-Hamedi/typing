import { useEffect, useState, type ReactNode } from 'react'
import { BookOpen, Check, Database, RefreshCw, SlidersHorizontal, Trash2, Volume2 } from 'lucide-react'
import appPackage from '../../../package.json'
import { useSettings } from '../../context/SettingsContext'
import { CARET_STYLES } from '../../lib/carets'
import { KEYBOARD_LIGHTING_MODES } from '../../lib/lighting'
import { THEMES } from '../../lib/themes'
import {
  clearHistory,
  getLibraryCounts,
  importGutenbergQuotes,
  isTauri,
  resetQuoteLibrary,
  type LibraryCounts
} from '../../lib/api'
import { SOUND_PROFILES, playClick } from '../../lib/sound'
import { COMPUTER_PRESETS, KEYBOARD_PRESETS } from '../../lib/workstation'
import { cn } from '../../lib/utils'
import CaretPreview from '../typing/CaretPreview'
import { ComputerThumb, KeyboardPreviewArt } from '../typing/workstationMedia'
import DataManagerTab from '../settings/DataManagerTab'
import type { Difficulty } from '../../types'

type SettingsTab = 'preferences' | 'data'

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
    <section className="rounded-2xl border border-line/50 bg-surface/75 p-5">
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

const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' }
]

export default function SettingsView() {
  const { settings, update, reset } = useSettings()
  const [activeTab, setActiveTab] = useState<SettingsTab>('preferences')
  const [status, setStatus] = useState('')
  const [counts, setCounts] = useState<LibraryCounts | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [resettingLibrary, setResettingLibrary] = useState(false)
  const [confirmClearHistory, setConfirmClearHistory] = useState(false)
  const [confirmResetLibrary, setConfirmResetLibrary] = useState(false)

  useEffect(() => {
    let cancelled = false
    getLibraryCounts()
      .then((next) => {
        if (!cancelled) setCounts(next)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  const handleClearHistory = async () => {
    await clearHistory()
    setConfirmClearHistory(false)
    setStatus('History cleared.')
    window.setTimeout(() => setStatus(''), 2500)
  }

  const handleGutenbergSync = async () => {
    if (syncing) return
    setSyncing(true)
    setStatus('Syncing fresh clean lowercase entries from Project Gutenberg...')
    try {
      const result = await importGutenbergQuotes(500)
      setCounts({
        time: result.time_total,
        words: result.words_total,
        quotes: result.quotes_total
      })
      if (result.updated) {
        setStatus(
          `Updated Gutenberg library with fresh ${result.time_imported} time · ${result.words_imported} words · ${result.quotes_imported} quotes.`
        )
      } else if (result.imported > 0) {
        setStatus(
          `Synced ${result.time_imported} time · ${result.words_imported} words · ${result.quotes_imported} quotes.`
        )
      } else {
        setStatus(
          `Library is up to date (${result.time_total} time · ${result.words_total} words · ${result.quotes_total} quotes).`
        )
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Project Gutenberg import failed.')
    } finally {
      setSyncing(false)
    }
  }

  const handleResetLibrary = async () => {
    if (resettingLibrary) return
    setConfirmResetLibrary(false)
    setResettingLibrary(true)
    setStatus('Rebuilding the clean lowercase library...')
    try {
      const next = await resetQuoteLibrary()
      setCounts(next)
      setStatus(
        `Clean library restored · ${next.time} time · ${next.words} words · ${next.quotes} quotes.`
      )
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not reset the text library.')
    } finally {
      setResettingLibrary(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1160px]">
      <div className="fade-up flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
            {activeTab === 'preferences' ? 'preferences' : 'storage'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text sm:text-3xl">
            Settings
          </h1>
          <p className="mt-1.5 text-sm text-sub">
            {activeTab === 'preferences'
              ? 'Tune the experience to your taste.'
              : 'Inspect, update, back up, or delete your local TypingZone records.'}
          </p>
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-xl border border-line/60 bg-surface/80 p-1"
          role="tablist"
          aria-label="Settings sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preferences'}
            onClick={() => setActiveTab('preferences')}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors',
              activeTab === 'preferences'
                ? 'bg-accent-soft text-accent'
                : 'text-sub hover:text-text'
            )}
          >
            <SlidersHorizontal size={14} /> Preferences
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'data'}
            onClick={() => setActiveTab('data')}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-colors',
              activeTab === 'data' ? 'bg-accent-soft text-accent' : 'text-sub hover:text-text'
            )}
          >
            <Database size={14} /> Data
          </button>
        </div>
      </div>

      {activeTab === 'data' ? (
        <div className="mt-7">
          <DataManagerTab />
        </div>
      ) : (
        <div className="mt-7 grid gap-4 lg:grid-cols-2">
          <Section
            title="Workstation & keyboard"
            subtitle="Choose your desk computer and keyboard — saved automatically to settings.json."
          >
            <div>
              <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
                <span>Computer models</span>
                <span className="text-accent">
                  {COMPUTER_PRESETS.find((c) => c.id === settings.computerStyle)?.name ??
                    'TZ-84 Studio'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {COMPUTER_PRESETS.map((preset) => {
                  const active = settings.computerStyle === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        update({
                          computerStyle: preset.id,
                          keyboardStyle: preset.defaultKeyboard
                        })
                      }
                      className={cn(
                        'group relative overflow-hidden rounded-xl border text-left transition-all',
                        active
                          ? 'border-accent ring-1 ring-accent'
                          : 'border-line/60 hover:border-accent/60'
                      )}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-bg">
                        <ComputerThumb
                          styleId={preset.id}
                          imgClassName="transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
                        <div className="absolute inset-x-2 bottom-1.5 flex items-end justify-between gap-1">
                          <span className="truncate text-[10.5px] font-semibold text-white">
                            {preset.name}
                          </span>
                          {active && (
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent text-bg">
                              <Check size={9} strokeWidth={3} />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-1">
              <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">
                <span>Keyboard decks</span>
                <span className="text-accent">
                  {KEYBOARD_PRESETS.find((k) => k.id === settings.keyboardStyle)?.name ??
                    'Phosphor 65'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {KEYBOARD_PRESETS.map((kb) => {
                  const active = settings.keyboardStyle === kb.id
                  return (
                    <button
                      key={kb.id}
                      type="button"
                      onClick={() => update({ keyboardStyle: kb.id })}
                      className={cn(
                        'relative flex flex-col overflow-hidden rounded-xl border p-1.5 text-left transition-all',
                        active
                          ? 'border-accent bg-accent-soft/70 ring-1 ring-accent'
                          : 'border-line/60 bg-elevated/25 hover:border-accent/55 hover:bg-elevated/45'
                      )}
                    >
                      <div className="relative w-full">
                        <KeyboardPreviewArt styleId={kb.id} />
                        {active && (
                          <span className="absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-bg">
                            <Check size={9} strokeWidth={3} />
                          </span>
                        )}
                      </div>
                      <span className="mt-1.5 truncate px-0.5 text-[10.5px] font-semibold text-text">
                        {kb.name}
                      </span>
                      <span className="truncate px-0.5 text-[9px] text-sub">{kb.tag}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </Section>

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

            <div className="mt-1 rounded-xl bg-elevated/25 px-4 py-3">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-medium text-text">TZ-65 keyboard lighting</span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
                  {KEYBOARD_LIGHTING_MODES.find((m) => m.id === settings.keyboardLighting)?.label ??
                    'Theme Glow'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {KEYBOARD_LIGHTING_MODES.map((preset) => {
                  const active = settings.keyboardLighting === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => update({ keyboardLighting: preset.id })}
                      className={cn(
                        'rounded-xl border px-2.5 py-2 text-left transition-all',
                        active
                          ? 'border-accent/60 bg-accent-soft text-accent'
                          : 'border-line/50 bg-bg/35 text-sub hover:border-line hover:text-text'
                      )}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1">
                          {preset.swatches.map((color, idx) => (
                            <span
                              key={idx}
                              className="h-3 w-3 rounded-full ring-1 ring-black/25"
                              style={{ background: color }}
                            />
                          ))}
                        </div>
                        {active && <Check size={12} className="text-accent" />}
                      </div>
                      <div className="mt-1.5 text-[11px] font-semibold text-text">
                        {preset.label}
                      </div>
                      <div className="mt-0.5 text-[9px] text-faint">{preset.hint}</div>
                    </button>
                  )
                })}
              </div>
            </div>
          </Section>

          <Section title="Typing feel" subtitle="Caret and feedback.">
            <div className="rounded-xl bg-elevated/25 px-4 py-3">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-medium text-text">Caret style</span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
                  {CARET_STYLES.find((s) => s.id === settings.caretStyle)?.label ?? 'Beam'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {CARET_STYLES.map((style) => {
                  const active = settings.caretStyle === style.id
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => update({ caretStyle: style.id })}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-xl border px-2.5 py-2.5 transition-all',
                        active
                          ? 'border-accent/60 bg-accent-soft text-accent'
                          : 'border-line/50 bg-bg/35 text-sub hover:border-line hover:text-text'
                      )}
                    >
                      <CaretPreview style={style.id} />
                      <span className="text-[11px] font-semibold">{style.label}</span>
                      <span className="text-[9px] text-faint">{style.hint}</span>
                    </button>
                  )
                })}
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
                if (value) playClick('key', settings.soundVolume, settings.soundProfile)
              }}
            />
            <div
              className={cn(
                'rounded-xl bg-elevated/25 px-4 py-3 transition-opacity',
                !settings.sound && 'opacity-50'
              )}
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-text">Switch sound profile</span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
                  {SOUND_PROFILES.find((p) => p.id === settings.soundProfile)?.label ?? 'Thock'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {SOUND_PROFILES.map((profile) => {
                  const active = settings.soundProfile === profile.id
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => {
                        update({ sound: true, soundProfile: profile.id })
                        playClick('key', settings.soundVolume, profile.id)
                      }}
                      className={cn(
                        'rounded-xl border px-3 py-2 text-left transition-all',
                        active
                          ? 'border-accent/60 bg-accent-soft text-accent'
                          : 'border-line/50 bg-bg/35 text-sub hover:border-line hover:text-text'
                      )}
                    >
                      <div className="text-[11px] font-semibold">{profile.label}</div>
                      <div className="mt-0.5 text-[9px] text-faint">{profile.hint}</div>
                    </button>
                  )
                })}
              </div>
            </div>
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
                  if (settings.sound) playClick('key', next, settings.soundProfile)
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
            title="Text library"
            subtitle="Clean lowercase pools for Time, Words, and Quote modes — sync 500 each from Gutenberg."
          >
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: 'Time', value: counts?.time },
                { label: 'Words', value: counts?.words },
                { label: 'Quotes', value: counts?.quotes }
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-line/45 bg-elevated/25 px-3 py-2.5 text-center"
                >
                  <div className="tnum text-base font-semibold text-accent">
                    {item.value === undefined ? '—' : item.value.toLocaleString()}
                  </div>
                  <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-sub">
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-elevated/25 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <BookOpen size={16} />
                </span>
                <div>
                  <div className="text-xs font-medium text-text">Project Gutenberg sync</div>
                  <div className="text-[11px] text-sub">
                    Replaces previous sync with fresh passages — never duplicates
                  </div>
                </div>
              </div>
              <button
                className="btn btn-accent shrink-0 whitespace-nowrap"
                disabled={syncing || resettingLibrary || !isTauri()}
                onClick={() => void handleGutenbergSync()}
                title={
                  isTauri()
                    ? 'Sync or refresh up to 500 clean lowercase items for Time, Words, and Quotes'
                    : 'Only available in the desktop app'
                }
              >
                <RefreshCw size={14} className={syncing ? 'animate-spin' : undefined} />
                {syncing ? 'Syncing' : 'Sync & update'}
              </button>
            </div>
            {confirmResetLibrary ? (
              <div className="flex items-center gap-2">
                <button
                  className="btn border-error/50 bg-error/15 text-error hover:bg-error/25"
                  onClick={() => void handleResetLibrary()}
                >
                  Confirm reset library
                </button>
                <button
                  className="btn btn-ghost"
                  onClick={() => setConfirmResetLibrary(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                className="btn justify-start text-sub"
                disabled={resettingLibrary || syncing || !isTauri()}
                onClick={() => setConfirmResetLibrary(true)}
                title="Reset saved pools and restore the built-in clean lowercase texts"
              >
                <Trash2 size={14} />
                {resettingLibrary ? 'Rebuilding library…' : 'Reset & reseed clean texts'}
              </button>
            )}
            <p className="text-[11px] text-faint">
              All time, word, and quote texts stay clean lowercase by default. Press Caps Lock while
              typing to switch into capitalized mode.
            </p>
            {status && <p className="text-[11px] text-accent">{status}</p>}
          </Section>

          <Section title="Data & about" subtitle="Everything stays on your device.">
            <div className="flex flex-col gap-2.5">
              <button
                className="btn justify-start text-accent"
                onClick={() => setActiveTab('data')}
              >
                <Database size={14} /> Open Data Manager (edit & delete records)
              </button>
              {confirmClearHistory ? (
                <div className="flex items-center gap-2">
                  <button
                    className="btn border-error/50 bg-error/15 text-error hover:bg-error/25"
                    onClick={() => void handleClearHistory()}
                  >
                    Confirm clear history
                  </button>
                  <button
                    className="btn btn-ghost"
                    onClick={() => setConfirmClearHistory(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  className="btn justify-start"
                  onClick={() => setConfirmClearHistory(true)}
                >
                  Clear test history
                </button>
              )}
              <button className="btn justify-start" onClick={reset}>
                Reset all settings
              </button>
            </div>
            <div className="mt-1 rounded-xl bg-elevated/25 px-4 py-3 text-[11px] text-faint">
              Version {appPackage.version}
            </div>
          </Section>
        </div>
      )}
    </div>
  )
}
