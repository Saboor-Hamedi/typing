/**
 * Boss Fight — Illustrated typing combat arena against escalating mecha-titans.
 * Each boss tier renders a distinct custom SVG Titan with glowing core & eyes,
 * hit-recoil flash, energy slash strike bursts, and charge-meter threat glow.
 */

import { useCallback, useRef, useState } from 'react'
import { Flame, Swords } from 'lucide-react'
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
}

function createBoss(tier: number): BossState {
  const maxHp = 100 + (tier - 1) * 55
  return {
    tier,
    name: BOSS_TITLES[(tier - 1) % BOSS_TITLES.length],
    hp: maxHp,
    maxHp,
    attackCharge: 0
  }
}

function BossAvatar({ tier, hit, charging }: { tier: number; hit: boolean; charging: boolean }) {
  const variant = (tier - 1) % 3
  return (
    <div
      className={cn(
        'relative flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border transition-transform duration-150',
        hit
          ? 'scale-95 border-accent bg-accent-soft/45'
          : charging
            ? 'border-error/70 bg-error/15'
            : 'border-line/70 bg-bg/70'
      )}
    >
      <svg viewBox="0 0 96 96" className="h-20 w-20" aria-hidden="true">
        {/* Shoulder armor */}
        <path
          d="M 14 78 L 22 46 L 34 38 L 62 38 L 74 46 L 82 78 Z"
          fill="#1e293b"
          stroke={charging ? 'var(--c-error)' : 'var(--c-line)'}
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
          stroke={charging ? 'var(--c-error)' : 'var(--c-accent)'}
          strokeWidth="1.6"
        />
        {/* Sculpted Titan Crown / Helm */}
        <path
          d="M 28 32 L 36 14 L 48 22 L 60 14 L 68 32 L 64 56 L 48 64 L 32 56 Z"
          fill="#0f172a"
          stroke={hit ? 'var(--c-accent)' : 'var(--c-error)'}
          strokeWidth="2"
        />
        {/* Glowing visor eyes */}
        <polygon points="34,37 45,41 36,44" fill={hit ? '#ffffff' : 'var(--c-error)'} />
        <polygon points="62,37 51,41 60,44" fill={hit ? '#ffffff' : 'var(--c-error)'} />
        {/* Chest reactor core */}
        <polygon
          points="48,66 56,74 48,82 40,74"
          fill={charging ? 'var(--c-error)' : 'var(--c-accent)'}
          opacity="0.9"
        />
        {/* Hit slash mark */}
        {hit && (
          <path
            d="M 22 72 L 76 22"
            stroke="var(--c-accent)"
            strokeWidth="4"
            strokeLinecap="round"
          />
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
  const [bossHitFlash, setBossHitFlash] = useState(false)
  const [playerHitFlash, setPlayerHitFlash] = useState(false)

  const bossRef = useRef<BossState>(createBoss(1))
  const wordRef = useRef('')
  const typedRef = useRef(0)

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
      setBossHitFlash(false)
      setPlayerHitFlash(false)
    },
    onStart: (actions) => loadWord(actions),
    onTick: (dt, actions) => {
      const currentBoss = bossRef.current
      const chargeRate = 13 + (currentBoss.tier - 1) * 2.4
      const nextCharge = currentBoss.attackCharge + chargeRate * dt

      if (nextCharge >= 100) {
        currentBoss.attackCharge = 0
        setBoss({ ...currentBoss })
        setPlayerHitFlash(true)
        setHitBanner(`${currentBoss.name} struck!`)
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
        const isCrit = combo >= 5
        const baseDmg = current.length * 4 + (isCrit ? 14 : 0)
        actions.completeWord(current, isCrit ? 25 : 10)

        const currentBoss = bossRef.current
        currentBoss.hp = Math.max(0, currentBoss.hp - baseDmg)
        currentBoss.attackCharge = Math.max(0, currentBoss.attackCharge - (isCrit ? 22 : 12))

        setBossHitFlash(true)
        window.setTimeout(() => setBossHitFlash(false), 180)

        if (currentBoss.hp <= 0) {
          const nextBoss = createBoss(currentBoss.tier + 1)
          bossRef.current = nextBoss
          setBoss({ ...nextBoss })
          setHitBanner(`Boss defeated! Summoning ${nextBoss.name}`)
        } else {
          setBoss({ ...currentBoss })
          setHitBanner(isCrit ? `CRIT -${baseDmg} HP!` : `-${baseDmg} HP`)
        }
        loadWord(actions)
      }
    }
  })

  const hpPercent = Math.round((boss.hp / boss.maxHp) * 100)
  const chargePercent = Math.min(100, Math.round(boss.attackCharge))

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Clear words to strike and stagger the boss · 5+ combo triggers critical damage"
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
            'w-full max-w-xl rounded-2xl border p-5 transition-all duration-150',
            bossHitFlash
              ? 'scale-[0.99] border-accent bg-accent-soft/35'
              : 'border-line/70 bg-elevated/35'
          )}
        >
          <div className="flex items-center gap-4">
            <BossAvatar tier={boss.tier} hit={bossHitFlash} charging={chargePercent > 70} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                    Boss Tier {boss.tier}
                  </div>
                  <h2 className="text-lg font-semibold text-text">{boss.name}</h2>
                </div>
                <div className="tnum font-mono text-xs font-semibold text-sub">
                  {boss.hp} / {boss.maxHp} HP
                </div>
              </div>

              {/* Boss HP Bar */}
              <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-bg/80">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-150"
                  style={{ width: `${hpPercent}%` }}
                />
              </div>

              {/* Boss Attack Charge */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.14em] text-faint">
                  <span className="inline-flex items-center gap-1">
                    <Flame size={10} className="text-error" /> Attack charge
                  </span>
                  <span className="tnum">{chargePercent}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-bg/80">
                  <div
                    className="h-full rounded-full bg-error transition-all duration-75"
                    style={{ width: `${chargePercent}%` }}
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
        <div className="mt-2 rounded-2xl border border-line/70 bg-surface px-8 py-5 font-mono text-3xl font-semibold tracking-[0.06em] sm:text-4xl">
          <span className="text-accent">{word.slice(0, typed)}</span>
          <span className="border-b-2 border-accent text-text">{word[typed] ?? ''}</span>
          <span className="text-sub/60">{word.slice(typed + 1)}</span>
        </div>
      </div>
    </GameShell>
  )
}
