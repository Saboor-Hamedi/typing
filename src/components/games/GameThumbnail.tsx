/**
 * Crisp, theme-aware miniature visual thumbnails for all 10 typing games.
 * Built with lightweight inline visuals using TypingZone's CSS theme tokens so
 * every thumbnail loads instantly offline and adapts to all 8 app themes.
 */

import { Building2, Car, Droplets, Flame, Shield, Skull, Swords, Terminal } from 'lucide-react'
import type { GameId } from '../../engine'

export default function GameThumbnail({ gameId }: { gameId: GameId }) {
  return (
    <div className="relative h-32 w-full overflow-hidden rounded-xl border border-line/55 bg-bg/85 select-none">
      {/* Subtle blueprint grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(var(--c-line) 1px, transparent 1px), linear-gradient(90deg, var(--c-line) 1px, transparent 1px)',
          backgroundSize: '20px 20px'
        }}
      />

      {gameId === 'flame-jumper' && (
        <div className="relative h-full w-full overflow-hidden font-mono text-[9px]">
          <div className="absolute inset-x-0 bottom-[20%] h-0.5 bg-accent/60" />
          {/* Layered hero miniature with red scarf */}
          <div className="absolute bottom-[44%] left-[22%] flex items-center">
            <span className="h-1.5 w-4 -rotate-12 rounded-full bg-red-500" />
            <div className="-ml-1 flex flex-col items-center">
              <span className="h-2.5 w-2.5 rounded-full bg-text ring-1 ring-accent" />
              <span className="mt-0.5 h-3.5 w-2.5 rounded bg-text" />
            </div>
          </div>
          <div className="absolute bottom-[20%] left-[52%] text-orange-500">
            <Flame size={22} className="fill-orange-500/80" />
          </div>
          <span className="absolute bottom-[48%] right-[16%] h-4 w-8 rounded border border-error bg-elevated" />
          <span className="absolute left-2.5 top-2 text-[8px] text-sub">↑ JUMP · ↓ SLAM</span>
        </div>
      )}

      {gameId === 'neon-snake' && (
        <div className="relative flex h-full w-full items-center justify-center">
          <svg viewBox="0 0 180 80" className="h-20 w-44">
            <path
              d="M 22 52 Q 48 22, 76 46 T 124 38"
              fill="none"
              stroke="#064e3b"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <path
              d="M 22 52 Q 48 22, 76 46 T 124 38"
              fill="none"
              stroke="#10b981"
              strokeWidth="9.5"
              strokeLinecap="round"
            />
            <circle cx="128" cy="36" r="6.5" fill="#059669" stroke="#064e3b" strokeWidth="1.5" />
            <circle cx="130" cy="34" r="1.4" fill="#fbbf24" />
            <path
              d="M 134 36 L 142 36 M 142 36 L 145 33 M 142 36 L 145 39"
              stroke="#ef4444"
              strokeWidth="1.4"
            />
            <circle cx="156" cy="36" r="5.5" fill="#ef4444" />
            <ellipse cx="158" cy="29" rx="3" ry="1.5" fill="#22c55e" />
          </svg>
        </div>
      )}

      {gameId === 'brick-breaker' && (
        <div className="relative flex h-full w-full flex-col justify-between p-3">
          <div className="grid grid-cols-5 gap-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <span
                key={i}
                className={i < 5 ? 'h-2.5 rounded bg-error/85' : 'h-2.5 rounded bg-accent/80'}
              />
            ))}
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-accent/30" />
              <span className="h-2 w-2 rounded-full bg-accent/60" />
              <span className="h-2.5 w-2.5 rounded-full bg-text" />
            </div>
            <span className="h-2 w-16 rounded-full bg-accent" />
          </div>
        </div>
      )}

      {gameId === 'dodge-storm' && (
        <div className="relative h-full w-full">
          <span className="absolute left-[22%] top-[24%] h-3 w-3 rounded-full bg-error" />
          <span className="absolute right-[24%] top-[28%] h-4 w-4 rounded-full bg-error/85" />
          <span className="absolute bottom-[24%] left-[32%] h-2.5 w-2.5 rounded-full bg-error/80" />
          <svg
            viewBox="0 0 24 24"
            className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 fill-accent"
          >
            <polygon points="21,12 5,5 9,12 5,19" />
          </svg>
          <span className="absolute bottom-[24%] right-[20%] flex h-5 w-5 items-center justify-center rounded-full bg-accent/25">
            <span className="h-2.5 w-2.5 rotate-45 bg-accent" />
          </span>
        </div>
      )}

      {gameId === 'raindrops' && (
        <div className="relative h-full w-full font-mono text-[10px]">
          <div className="absolute left-[24%] top-[18%] flex flex-col items-center">
            <Droplets size={16} className="text-sub/70" />
            <span className="-mt-1 rounded border border-line/70 bg-surface px-1.5 py-0.5 text-sub">
              mist
            </span>
          </div>
          <div className="absolute left-[56%] top-[34%] flex flex-col items-center">
            <Droplets size={18} className="text-accent" />
            <span className="-mt-1 rounded border border-accent bg-surface px-1.5 py-0.5 shadow-[0_0_12px_-3px_var(--c-accent)]">
              <span className="text-accent">ra</span>
              <span className="text-text">in</span>
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 h-[24%] border-t border-accent/45 bg-gradient-to-t from-accent/15 to-transparent" />
          <div className="absolute bottom-[9%] left-[32%] h-2.5 w-12 rounded-full border border-accent/55" />
        </div>
      )}

      {gameId === 'street-racer' && (
        <div className="relative h-full w-full overflow-hidden font-mono text-[10px]">
          <div className="absolute inset-y-0 left-1/2 w-28 -translate-x-1/2 border-x border-accent/40 bg-surface/90">
            <div className="absolute inset-y-0 left-1/3 border-l border-dashed border-line/70" />
            <div className="absolute inset-y-0 left-2/3 border-l border-dashed border-line/70" />
          </div>
          <span className="absolute left-[40%] top-[20%] h-5 w-3 rounded bg-error/80" />
          <div className="absolute bottom-[16%] left-1/2 flex -translate-x-1/2 flex-col items-center">
            <Car size={20} className="text-accent" />
            <span className="h-3 w-1.5 rounded-b-full bg-accent/80 blur-[1px]" />
          </div>
          <span className="absolute left-3 top-2.5 font-bold text-accent">214</span>
        </div>
      )}

      {gameId === 'cyber-duel' && (
        <div className="relative flex h-full w-full flex-col justify-between p-3 font-mono text-[9px]">
          <div className="flex items-center justify-between gap-2">
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-elevated">
              <div className="h-full w-4/5 bg-accent" />
            </div>
            <span className="text-[8px] font-bold text-sub">VS</span>
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-elevated">
              <div className="h-full w-3/5 bg-error" />
            </div>
          </div>
          <div className="flex items-center justify-center gap-6">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-accent/60 bg-accent-soft text-accent">
              <Swords size={16} />
            </span>
            <span className="rounded border border-error/60 bg-surface px-1.5 py-0.5 text-error">
              parry
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-error/55 bg-error/15 text-error">
              <Swords size={16} />
            </span>
          </div>
          <div className="h-px w-full bg-line/70" />
        </div>
      )}

      {gameId === 'rooftop-runner' && (
        <div className="relative h-full w-full overflow-hidden font-mono text-[9px]">
          <div className="absolute bottom-[24%] left-[10%] h-14 w-8 bg-elevated/70" />
          <div className="absolute bottom-[24%] left-[32%] h-20 w-10 bg-elevated/60" />
          <div className="absolute bottom-[24%] right-[16%] h-16 w-12 bg-elevated/70" />
          <div className="absolute inset-x-0 bottom-[24%] h-0.5 bg-accent/60" />
          <span className="absolute bottom-[40%] left-[24%] h-4 w-4 rounded-full bg-accent" />
          <div className="absolute bottom-[24%] right-[24%] flex flex-col items-center">
            <span className="mb-1 rounded border border-accent bg-surface px-1.5 py-0.5">
              <span className="text-accent">va</span>ult
            </span>
            <span className="h-6 w-5 rounded-t border border-error/70 bg-elevated" />
          </div>
        </div>
      )}

      {gameId === 'sky-tower' && (
        <div className="relative flex h-full w-full flex-col items-center justify-end pb-3 font-mono text-[9px]">
          <div className="absolute top-0 left-1/2 h-8 w-px bg-line/80" />
          <span className="mb-2 rounded border border-accent bg-surface px-2.5 py-0.5">
            <span className="text-accent">st</span>eel
          </span>
          <div className="flex flex-col items-center gap-1">
            <span className="flex h-4 w-20 items-center justify-center rounded border border-accent/60 bg-surface text-accent">
              <Building2 size={10} />
            </span>
            <span className="h-4 w-24 rounded border border-line/70 bg-surface" />
            <span className="h-4 w-28 rounded border border-line/60 bg-elevated/70" />
          </div>
        </div>
      )}

      {gameId === 'code-terminal' && (
        <div className="relative flex h-full w-full flex-col justify-between p-3 font-mono text-[9px]">
          <div className="flex items-center justify-between text-faint">
            <span className="inline-flex items-center gap-1 text-accent">
              <Terminal size={10} /> cluster
            </span>
            <div className="flex gap-1">
              <span className="h-1.5 w-3 rounded-full bg-accent" />
              <span className="h-1.5 w-3 rounded-full bg-accent" />
              <span className="h-1.5 w-3 rounded-full bg-line" />
            </div>
          </div>
          <div className="space-y-1">
            <div className="truncate text-faint">$ git status --short</div>
            <div className="rounded border border-accent/60 bg-surface px-2 py-1 text-[10px]">
              <span className="text-accent">$ cargo </span>
              <span className="text-text">test</span>
            </div>
          </div>
        </div>
      )}

      {gameId === 'falling-words' && (
        <div className="relative h-full w-full font-mono text-[10px]">
          <span className="absolute left-[18%] top-[14%] rounded-md border border-line/70 bg-surface px-2 py-0.5 text-sub">
            orbit
          </span>
          <span className="absolute left-[54%] top-[34%] rounded-md border border-accent bg-surface px-2 py-0.5">
            <span className="text-accent">sp</span>
            <span className="text-text">ark</span>
          </span>
          <span className="absolute left-[26%] top-[62%] rounded-md border border-error/65 bg-surface px-2 py-0.5 text-error">
            drift
          </span>
          <div className="absolute inset-x-0 bottom-[16%] h-px bg-gradient-to-r from-transparent via-error/70 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-[16%] bg-gradient-to-t from-error/15 to-transparent" />
        </div>
      )}

      {gameId === 'speed-blitz' && (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-2.5 px-5">
          <div className="rounded-lg border border-line/70 bg-surface px-3.5 py-1.5 font-mono text-sm font-semibold tracking-wider">
            <span className="text-accent">vel</span>
            <span className="border-b-2 border-accent text-text">o</span>
            <span className="text-sub/60">city</span>
          </div>
          <div className="w-3/4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
              <div className="h-full w-[64%] rounded-full bg-accent" />
            </div>
          </div>
        </div>
      )}

      {gameId === 'memory-flash' && (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-2 px-4">
          <div className="flex items-center gap-1.5 font-mono text-xs font-semibold">
            {['f', 'l', '•', '•', 'h'].map((ch, i) => (
              <span
                key={i}
                className={
                  i < 2
                    ? 'flex h-8 w-7 items-center justify-center rounded-lg border border-accent/55 bg-accent-soft text-accent'
                    : i === 2
                      ? 'flex h-8 w-7 items-center justify-center rounded-lg border border-accent bg-surface text-text'
                      : 'flex h-8 w-7 items-center justify-center rounded-lg border border-line/70 bg-surface/80 text-faint'
                }
              >
                {ch}
              </span>
            ))}
          </div>
          <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-sub">
            type from memory
          </span>
        </div>
      )}

      {gameId === 'core-defense' && (
        <div className="relative h-full w-full font-mono text-[9px]">
          <div className="absolute inset-x-0 top-1/2 h-px bg-line/60" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-line/60" />
          <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-accent/70 bg-surface text-accent">
            <Shield size={14} />
          </div>
          <span className="absolute left-1/2 top-[12%] -translate-x-1/2 rounded border border-accent bg-surface px-1.5 py-0.5">
            <span className="text-accent">n</span>
            <span className="text-text">ova</span>
          </span>
          <span className="absolute left-[14%] top-1/2 -translate-y-1/2 rounded border border-line/70 bg-surface px-1.5 py-0.5 text-sub">
            pulse
          </span>
          <span className="absolute right-[12%] top-1/2 -translate-y-1/2 rounded border border-error/60 bg-surface px-1.5 py-0.5 text-error">
            ion
          </span>
        </div>
      )}

      {gameId === 'anagram-burst' && (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-2.5 font-mono">
          <div className="flex gap-1.5 text-[11px] font-semibold">
            {['R', 'T', 'A', 'S'].map((ch, i) => (
              <span
                key={i}
                className={
                  i === 3
                    ? 'flex h-7 w-7 items-center justify-center rounded-md border border-line/35 bg-elevated/30 text-faint opacity-45'
                    : 'flex h-7 w-7 items-center justify-center rounded-md border border-line/70 bg-surface text-text'
                }
              >
                {ch}
              </span>
            ))}
          </div>
          <div className="flex gap-1.5 text-xs font-semibold">
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-accent/60 bg-accent-soft text-accent">
              s
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-accent bg-surface text-text">
              _
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line/50 bg-bg/60 text-faint">
              _
            </span>
            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-line/50 bg-bg/60 text-faint">
              _
            </span>
          </div>
        </div>
      )}

      {gameId === 'word-chain' && (
        <div className="relative flex h-full w-full items-center justify-center gap-1.5 px-3 font-mono text-xs font-semibold">
          <span className="rounded-lg border border-line/60 bg-surface/80 px-2 py-1 text-sub">
            cod<span className="text-accent">e</span>
          </span>
          <span className="text-faint">→</span>
          <span className="rounded-lg border border-accent bg-surface px-2.5 py-1 shadow-[0_0_12px_-4px_var(--c-accent)]">
            <span className="text-accent">e</span>
            <span className="text-text">ch</span>
            <span className="underline decoration-accent">o</span>
          </span>
          <span className="text-faint">→</span>
          <span className="rounded-lg border border-line/60 bg-surface/60 px-2 py-1 text-sub">
            <span className="text-accent">o</span>rbit
          </span>
        </div>
      )}

      {gameId === 'track-runner' && (
        <div className="relative flex h-full w-full flex-col justify-center gap-2 px-4 font-mono text-[10px]">
          <div className="absolute inset-y-0 left-[16%] w-0.5 bg-error/65" />
          {[
            { word: 'dash', x: '62%', accent: false },
            { word: 'bolt', x: '36%', accent: true },
            { word: 'rush', x: '74%', accent: false }
          ].map((lane, idx) => (
            <div
              key={idx}
              className="relative flex h-6 items-center rounded-lg border border-line/45 bg-surface/60"
            >
              <span
                className={
                  lane.accent
                    ? 'absolute -translate-x-1/2 rounded border border-accent bg-surface px-2 py-0.5 text-text'
                    : 'absolute -translate-x-1/2 rounded border border-line/70 bg-surface px-2 py-0.5 text-sub'
                }
                style={{ left: lane.x }}
              >
                {lane.accent ? (
                  <>
                    <span className="text-accent">bo</span>lt
                  </>
                ) : (
                  lane.word
                )}
              </span>
            </div>
          ))}
        </div>
      )}

      {gameId === 'boss-raid' && (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-2 px-5">
          <div className="flex w-full items-center gap-2 rounded-lg border border-line/65 bg-surface/90 px-2.5 py-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-error/15 text-error">
              <Skull size={12} />
            </span>
            <div className="flex-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg">
                <div className="h-full w-[58%] rounded-full bg-accent" />
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-bg">
                <div className="h-full w-[42%] rounded-full bg-error" />
              </div>
            </div>
          </div>
          <div className="rounded-md border border-accent/50 bg-surface px-3 py-0.5 font-mono text-xs font-semibold">
            <span className="text-accent">str</span>
            <span className="text-text">ike</span>
          </div>
        </div>
      )}

      {gameId === 'mirror-mind' && (
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-2 font-mono">
          <div className="flex items-center gap-1 rounded-lg border border-line/70 bg-surface px-3 py-1.5 text-sm font-semibold tracking-widest">
            <span className="text-sub">s</span>
            <span className="text-sub">u</span>
            <span className="text-sub">c</span>
            <span className="border-b border-accent text-text">o</span>
            <span className="text-accent">f</span>
          </div>
          <span className="text-[9px] uppercase tracking-[0.16em] text-faint">
            right → left · focus
          </span>
        </div>
      )}

      {gameId === 'pulse-cadence' && (
        <div className="relative flex h-full w-full items-center justify-center">
          <div className="h-24 w-24 rounded-full border-2 border-accent/65" />
          <div className="absolute h-16 w-16 rounded-full border border-line/60" />
          <span className="absolute rounded-lg border border-line/70 bg-surface/95 px-2.5 py-1 font-mono text-xs font-semibold">
            <span className="text-accent">be</span>
            <span className="text-text">at</span>
          </span>
        </div>
      )}
    </div>
  )
}
