/**
 * Boss Raid — Endless typing combat against escalating bosses.
 * Clearing words deals damage (combos trigger critical strikes and stagger
 * the boss's charge meter). Defeating a boss summons a stronger tier.
 */

import { useCallback, useRef, useState } from 'react'
import { Flame, Skull, Swords } from 'lucide-react'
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
      // Boss charge speed escalates with tier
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
        // Stagger boss charge slightly on every word clear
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
        {/* Boss Card */}
        <div
          className={cn(
            'w-full max-w-lg rounded-2xl border p-5 transition-all duration-150',
            bossHitFlash
              ? 'scale-[0.99] border-accent bg-accent-soft/40'
              : 'border-line/70 bg-elevated/35'
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-error/15 text-error">
                <Skull size={20} />
              </span>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                  Boss Tier {boss.tier}
                </div>
                <h2 className="text-base font-semibold text-text">{boss.name}</h2>
              </div>
            </div>
            <div className="tnum text-right font-mono text-xs font-semibold text-sub">
              {boss.hp} / {boss.maxHp} HP
            </div>
          </div>

          {/* Boss HP Bar */}
          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-bg/70">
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
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-bg/70">
              <div
                className="h-full rounded-full bg-error transition-all duration-75"
                style={{ width: `${chargePercent}%` }}
              />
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
        <div className="mt-3 rounded-2xl border border-line/70 bg-surface px-8 py-5 font-mono text-3xl font-semibold tracking-[0.06em] sm:text-4xl">
          <span className="text-accent">{word.slice(0, typed)}</span>
          <span className="border-b-2 border-accent text-text">{word[typed] ?? ''}</span>
          <span className="text-sub/60">{word.slice(typed + 1)}</span>
        </div>
      </div>
    </GameShell>
  )
}
