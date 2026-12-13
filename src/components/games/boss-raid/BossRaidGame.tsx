/**
 * Boss Fight — Multi-Phase Mecha-Titan Combat Arena.
 * Each boss enters an Enraged Phase 2 below 50% HP. Clearing a word while the
 * boss attack charge is in the red 70–99% Counter Window triggers a PARRY STAGGER
 * (resets boss charge to 0% & deals 1.5× damage). Defeating a boss restores +1 life!
 */

import { useCallback, useRef, useState } from 'react'
import { Flame, ShieldAlert, Swords } from 'lucide-react'
import { useGameEngine, type GameEngineActions } from '../../../engine'
import { cn } from '../../../lib/utils'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

const BOSS_TITLES = [
  'Iron Sentinel',
  'Volt Hydra',
  'Chrono Warden',
  'Obsidian Golem',
  'Solar Leviathan',
  'Apex Architect'
]

interface BossState {
  tier: number
  name: string
  hp: number
  maxHp: number
  attackCharge: number
  enraged: boolean
}

interface FloatingHit {
  id: number
  text: string
  isCrit: boolean
}

function createBoss(tier: number): BossState {
  const maxHp = 110 + (tier - 1) * 55
  return {
    tier,
    name: BOSS_TITLES[(tier - 1) % BOSS_TITLES.length],
    hp: maxHp,
    maxHp,
    attackCharge: 0,
    enraged: false
  }
}

function BossAvatar({
  tier,
  hit,
  charging,
  enraged
}: {
  tier: number
  hit: boolean
  charging: boolean
  enraged: boolean
}) {
  const variant = (tier - 1) % 3
  return (
    <div
      className={cn(
        'relative flex h-28 w-28 shrink-0 items-center justify-center rounded-2xl border transition-transform duration-150',
        hit
          ? 'scale-95 border-accent bg-accent-soft/45'
          : charging
            ? 'border-error bg-error/20 shadow-[0_0_24px_-6px_var(--c-error)]'
            : enraged
              ? 'border-error/70 bg-error/10'
              : 'border-line/70 bg-bg/70'
      )}
    >
      <svg viewBox="0 0 96 96" className="h-24 w-24" aria-hidden="true">
        {/* Shoulder armor */}
        <path
          d="M 14 78 L 22 46 L 34 38 L 62 38 L 74 46 L 82 78 Z"
          fill="#1e293b"
          stroke={charging || enraged ? 'var(--c-error)' : 'var(--c-line)'}
          strokeWidth="2"
        />
        {/* Pauldron spikes */}
        <path
          d={
            variant === 0
              ? 'M 14 52 L 6 38 L 24 44 M 82 52 L 90 38 L 72 44'
              : variant === 1
                ? 'M 16 48 L 8 28 L 28 40 M 80 48 L 88 28 L 68 40'
                : 'M 12 56 L 4 46 L 22 42 M 84 56 L 92 46 L 74 42'
          }
          fill="#334155"
          stroke={charging || enraged ? 'var(--c-error)' : 'var(--c-accent)'}
          strokeWidth="1.8"
        />
        {/* Sculpted Titan Crown / Helm */}
        <path
          d="M 28 32 L 36 14 L 48 22 L 60 14 L 68 32 L 64 56 L 48 64 L 32 56 Z"
          fill="#0f172a"
          stroke={hit ? 'var(--c-accent)' : 'var(--c-error)'}
          strokeWidth="2"
        />
        {/* Phase 2 enraged fracture veins */}
        {enraged && (
          <path
            d="M 38 24 L 44 33 L 40 48 M 58 24 L 52 33 L 56 48"
            stroke="var(--c-error)"
            strokeWidth="1.2"
            fill="none"
            opacity="0.85"
          />
        )}
        {/* Glowing visor eyes */}
        <polygon points="34,37 45,41 36,44" fill={hit ? '#ffffff' : 'var(--c-error)'} />
        <polygon points="62,37 51,41 60,44" fill={hit ? '#ffffff' : 'var(--c-error)'} />
        {/* Chest reactor core */}
        <polygon
          points="48,65 57,74 48,83 39,74"
          fill={charging || enraged ? 'var(--c-error)' : 'var(--c-accent)'}
          opacity="0.95"
        />
        {/* Twin slash burst on hit */}
        {hit && (
          <>
            <path
              d="M 18 76 L 78 18"
              stroke="var(--c-accent)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M 26 78 L 76 30"
              stroke="#ffffff"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
    </div>
  )
}

export default function BossRaidGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('boss-raid')
  const [boss, setBoss] = useState<BossState>(() => createBoss(1))
  const [word, setWord] = useState('')
  const [typed, setTyped] = useState(0)
  const [hitBanner, setHitBanner] = useState<string | null>(null)
  const [floatingHit, setFloatingHit] = useState<FloatingHit | null>(null)
  const [bossHitFlash, setBossHitFlash] = useState(false)
  const [playerHitFlash, setPlayerHitFlash] = useState(false)

  const bossRef = useRef<BossState>(createBoss(1))
  const wordRef = useRef('')
  const typedRef = useRef(0)
  const hitIdRef = useRef(1)

  const loadWord = useCallback((actions: GameEngineActions) => {
    const tier = bossRef.current.tier
    const next = actions.nextWord({
      minLength: Math.min(6, 3 + Math.floor(tier / 2)),
      maxLength: Math.min(12, 6 + tier),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    wordRef.current = next
    typedRef.current = 0
    setWord(next)
    setTyped(0)
  }, [])

  const engine = useGameEngine({
    gameId: 'boss-raid',
    initialLives: 4,
    onReset: () => {
      bossRef.current = createBoss(1)
      wordRef.current = ''
      typedRef.current = 0
      setBoss(bossRef.current)
      setWord('')
      setTyped(0)
      setHitBanner(null)
      setFloatingHit(null)
      setBossHitFlash(false)
      setPlayerHitFlash(false)
    },
    onStart: (actions) => loadWord(actions),
    onTick: (dt, actions) => {
      const currentBoss = bossRef.current
      const phaseBoost = currentBoss.enraged ? 1.25 : 1
      const chargeRate = (12.5 + (currentBoss.tier - 1) * 2.2) * phaseBoost
      const nextCharge = currentBoss.attackCharge + chargeRate * dt

      if (nextCharge >= 100) {
        currentBoss.attackCharge = 0
        setBoss({ ...currentBoss })
        setPlayerHitFlash(true)
        setHitBanner(`${currentBoss.name} unleashed a heavy strike!`)
        window.setTimeout(() => setPlayerHitFlash(false), 260)
        actions.loseLife(1)
      } else {
        currentBoss.attackCharge = nextCharge
        setBoss({ ...currentBoss })
      }
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        return
      }

      actions.registerHit()
      const nextTyped = typedRef.current + 1
      typedRef.current = nextTyped
      setTyped(nextTyped)

      if (nextTyped >= current.length) {
        const combo = actions.getMetrics().combo + 1
        const currentBoss = bossRef.current
        const isCounterInterrupt = currentBoss.attackCharge >= 70
        const isCrit = combo >= 5 || isCounterInterrupt
        const rawDmg = current.length * 4 + (combo >= 5 ? 14 : 0)
        const totalDmg = isCounterInterrupt ? Math.round(rawDmg * 1.5) : rawDmg
        actions.completeWord(current, isCounterInterrupt ? 35 : isCrit ? 24 : 10)

        currentBoss.hp = Math.max(0, currentBoss.hp - totalDmg)
        if (isCounterInterrupt) {
          currentBoss.attackCharge = 0
          actions.playSfx('powerup')
        } else {
          currentBoss.attackCharge = Math.max(0, currentBoss.attackCharge - (isCrit ? 22 : 12))
        }

        if (!currentBoss.enraged && currentBoss.hp > 0 && currentBoss.hp <= currentBoss.maxHp * 0.5) {
          currentBoss.enraged = true
          actions.announce(`${currentBoss.name} Enraged — Phase 2!`, 'milestone')
        }

        setBossHitFlash(true)
        window.setTimeout(() => setBossHitFlash(false), 180)
        setFloatingHit({
          id: hitIdRef.current++,
          text: isCounterInterrupt
            ? `STAGGER -${totalDmg}!`
            : isCrit
              ? `CRIT -${totalDmg}!`
              : `-${totalDmg}`,
          isCrit
        })

        if (currentBoss.hp <= 0) {
          const nextBoss = createBoss(currentBoss.tier + 1)
          bossRef.current = nextBoss
          setBoss({ ...nextBoss })
          actions.playSfx('bossko')
          actions.gainLife(1, `${currentBoss.name} Defeated · +1 Shield!`)
          setHitBanner(`Titan shattered! Summoning ${nextBoss.name}`)
        } else {
          setBoss({ ...currentBoss })
          setHitBanner(
            isCounterInterrupt
              ? `COUNTER STAGGER — Charge reset & -${totalDmg} HP!`
              : isCrit
                ? `CRITICAL STRIKE -${totalDmg} HP!`
                : `Strike landed -${totalDmg} HP`
          )
        }
        loadWord(actions)
      }
    }
  })

  const hpPercent = Math.round((boss.hp / boss.maxHp) * 100)
  const chargePercent = Math.min(100, Math.round(boss.attackCharge))
  const inCounterWindow = chargePercent >= 70

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Clear words during the 70%+ red Counter Window to stagger the boss · defeating a Titan restores +1 shield"
    >
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-6 transition-colors',
          playerHitFlash && 'bg-error/10'
        )}
      >
        {/* Illustrated Boss Titan Encounter Card */}
        <div
          className={cn(
            'relative w-full max-w-xl rounded-2xl border p-5 transition-all duration-150',
            bossHitFlash
              ? 'scale-[0.985] border-accent bg-accent-soft/35'
              : inCounterWindow
                ? 'border-error/70 bg-error/10'
                : 'border-line/70 bg-elevated/35'
          )}
        >
          {/* Floating combat damage tag */}
          {floatingHit && (
            <span
              key={floatingHit.id}
              className={cn(
                'tnum pointer-events-none absolute -top-3 right-5 rounded-lg border px-2.5 py-0.5 font-mono text-xs font-bold shadow-md',
                floatingHit.isCrit
                  ? 'border-accent bg-accent text-bg'
                  : 'border-line bg-surface text-accent'
              )}
            >
              {floatingHit.text}
            </span>
          )}

          <div className="flex items-center gap-4">
            <BossAvatar
              tier={boss.tier}
              hit={bossHitFlash}
              charging={inCounterWindow}
              enraged={boss.enraged}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em]">
                    <span className="text-accent">Titan Tier {boss.tier}</span>
                    {boss.enraged && (
                      <span className="text-error">· Phase 2 Enraged</span>
                    )}
                  </div>
                  <h2 className="text-lg font-semibold text-text">{boss.name}</h2>
                </div>
                <div className="tnum font-mono text-xs font-semibold text-sub">
                  {boss.hp} / {boss.maxHp} HP
                </div>
              </div>

              {/* Boss HP Bar with 50% phase marker */}
              <div className="relative mt-3 h-3 w-full overflow-hidden rounded-full bg-bg/80">
                <div
                  className={cn(
                    'h-full rounded-full transition-all duration-150',
                    boss.enraged ? 'bg-error' : 'bg-accent'
                  )}
                  style={{ width: `${hpPercent}%` }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 bg-bg/80"
                />
              </div>

              {/* Boss Attack Charge with Counter-Interrupt Zone */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em]">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 font-semibold',
                      inCounterWindow ? 'text-error' : 'text-faint'
                    )}
                  >
                    {inCounterWindow ? (
                      <>
                        <ShieldAlert size={11} /> Counter window — finish now to stagger!
                      </>
                    ) : (
                      <>
                        <Flame size={10} className="text-error" /> Attack charge
                      </>
                    )}
                  </span>
                  <span className={cn('tnum font-semibold', inCounterWindow ? 'text-error' : 'text-sub')}>
                    {chargePercent}%
                  </span>
                </div>
                <div className="relative mt-1 h-2 w-full overflow-hidden rounded-full bg-bg/80">
                  <div
                    className="h-full rounded-full bg-error transition-all duration-75"
                    style={{ width: `${chargePercent}%` }}
                  />
                  {/* 70% Counter Window marker */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-[70%] w-0.5 bg-accent/80"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Combat feedback */}
        <div className="mt-4 h-6 text-xs font-semibold text-accent">
          {hitBanner && (
            <span className="inline-flex items-center gap-1.5">
              <Swords size={12} /> {hitBanner}
            </span>
          )}
        </div>

        {/* Active strike word */}
        <div
          className={cn(
            'mt-2 rounded-2xl border px-8 py-5 font-mono text-3xl font-semibold tracking-[0.06em] transition-colors sm:text-4xl',
            inCounterWindow
              ? 'border-error/80 bg-surface shadow-[0_0_24px_-8px_var(--c-error)]'
              : 'border-line/70 bg-surface'
          )}
        >
          <span className="text-accent">{word.slice(0, typed)}</span>
          <span className="border-b-2 border-accent text-text">{word[typed] ?? ''}</span>
          <span className="text-sub/60">{word.slice(typed + 1)}</span>
        </div>
      </div>
    </GameShell>
  )
}
