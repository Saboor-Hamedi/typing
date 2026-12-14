/**
 * Dungeon Quest (id: 'boss-raid') — Animated Torchlit Fantasy RPG on Canvas 2D.
 * Uses the shared realistic `drawMedievalKnightRig` & `drawDungeonMonsterRig`,
 * `CanvasFxSystem` (spinning gold coins, slash arcs, shockwaves, directional
 * camera recoil, and tactile hit-stop on Parries/Fireballs/Boss Slays), and
 * `drawWordPlaque`.
 */

import { useCallback, useEffect, useRef } from 'react'
import dungeonBgUrl from '../../../assets/images/dungeon_quest_bg_1797182594861.jpg'
import {
  CanvasFxSystem,
  drawDungeonMonsterRig,
  drawMedievalKnightRig,
  drawWordPlaque,
  fitCanvasToContainer,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

type MonsterKind = 'goblin' | 'skeleton' | 'minotaur' | 'dragon'

interface DungeonMonster {
  tier: number
  name: string
  kind: MonsterKind
  hp: number
  maxHp: number
  attackCharge: number
  enraged: boolean
}

const MONSTER_ROSTER: { name: string; kind: MonsterKind }[] = [
  { name: 'Goblin Raider', kind: 'goblin' },
  { name: 'Bone Warlord', kind: 'skeleton' },
  { name: 'Obsidian Minotaur', kind: 'minotaur' },
  { name: 'Crimson Dragon', kind: 'dragon' }
]

const WEAPON_TIERS = [
  { name: 'Iron Broadsword', blade: '#cbd5e1', glow: '#38bdf8' },
  { name: 'Runed Claymore', blade: '#7dd3fc', glow: '#0ea5e9' },
  { name: 'Sunfire Blade', blade: '#fde047', glow: '#f59e0b' },
  { name: 'Dragonfang', blade: '#f87171', glow: '#ef4444' }
]

const AMBIENT_EMBERS = Array.from({ length: 24 }, (_, i) => ({
  x: (i * 43 + 11) % 100,
  y: (i * 37 + 19) % 100,
  speed: 14 + (i % 5) * 6,
  drift: (i % 2 === 0 ? 1 : -1) * (8 + (i % 4) * 4),
  size: 1.5 + (i % 3) * 0.9
}))

function createMonster(tier: number): DungeonMonster {
  const preset = MONSTER_ROSTER[(tier - 1) % MONSTER_ROSTER.length]
  const cycle = Math.floor((tier - 1) / MONSTER_ROSTER.length)
  const maxHp = 110 + (tier - 1) * 55
  return {
    tier,
    name: cycle > 0 ? `${preset.name} +${cycle}` : preset.name,
    kind: preset.kind,
    hp: maxHp,
    maxHp,
    attackCharge: 0,
    enraged: false
  }
}

export default function BossRaidGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('boss-raid')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(dungeonBgUrl)
  const fxRef = useRef(new CanvasFxSystem())

  const monsterRef = useRef<DungeonMonster>(createMonster(1))
  const wordRef = useRef('')
  const typedRef = useRef(0)
  const goldRef = useRef(0)
  const manaRef = useRef(0)
  const heroLungeRef = useRef(0)
  const heroHitRef = useRef(0)
  const shieldFlashRef = useRef(0)
  const monsterLungeRef = useRef(0)
  const monsterHitRef = useRef(0)
  const clockRef = useRef(0)

  const loadWord = useCallback((actions: GameEngineActions) => {
    const tier = monsterRef.current.tier
    const next = actions.nextWord({
      minLength: Math.min(7, 4 + Math.floor(tier / 2)),
      maxLength: Math.min(11, 6 + tier),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    wordRef.current = next
    typedRef.current = 0
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = clockRef.current
    const fx = fxRef.current
    const monster = monsterRef.current
    const floorY = height * 0.72
    const heroX = width * 0.27
    const monsterX = width * 0.73
    const weaponIdx = Math.min(WEAPON_TIERS.length - 1, Math.floor((monster.tier - 1) / 2))
    const weapon = WEAPON_TIERS[weaponIdx]

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    fx.applyCamera(ctx)

    // Painted medieval dungeon hall backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#1e1b4b',
      fallbackBottom: '#090d16',
      scrimTop: 0.24,
      scrimBottom: 0.58
    })

    // Flickering warm wall torch glow pools
    const flicker = 0.85 + Math.sin(t * 11) * 0.08 + Math.cos(t * 17) * 0.06
    for (const tx of [width * 0.16, width * 0.5, width * 0.84]) {
      const torchGrad = ctx.createRadialGradient(tx, height * 0.34, 8, tx, height * 0.34, 150)
      torchGrad.addColorStop(0, `rgba(251, 146, 60, ${0.14 * flicker})`)
      torchGrad.addColorStop(1, 'rgba(251, 146, 60, 0)')
      ctx.fillStyle = torchGrad
      ctx.fillRect(0, 0, width, height)
    }

    // Ambient floating embers
    for (const e of AMBIENT_EMBERS) {
      const ex = ((e.x / 100) * width + Math.sin(t + e.y) * e.drift + width) % width
      const ey = height - (((e.y / 100) * height + t * e.speed) % height)
      ctx.fillStyle = '#fb923c'
      ctx.globalAlpha = 0.42
      ctx.beginPath()
      ctx.arc(ex, ey, e.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Realistic Multi-Joint Paladin Knight & Dungeon Monster Rigs
    drawMedievalKnightRig(ctx, {
      x: heroX,
      floorY,
      lunge: heroLungeRef.current,
      hit: heroHitRef.current,
      shieldFlash: shieldFlashRef.current,
      bladeColor: weapon.blade,
      bladeGlow: weapon.glow,
      manaFull: manaRef.current >= 100,
      clock: t
    })
    drawDungeonMonsterRig(ctx, {
      x: monsterX,
      floorY,
      kind: monster.kind,
      lunge: monsterLungeRef.current,
      hit: monsterHitRef.current,
      danger: monster.attackCharge >= 70,
      enraged: monster.enraged,
      clock: t
    })

    // Shared FX layer (parry rings, sword slashes, gold coins, combat sparks, damage popups)
    fx.render(ctx, t)
    ctx.restore()

    // Top RPG HUD (unshaken)
    const padX = 22
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 12px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(`LV.${monster.tier} KNIGHT · ${weapon.name.toUpperCase()}`, padX, 16)
    ctx.font = '600 11px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#facc15'
    ctx.fillText(`GOLD: ${goldRef.current}`, padX, 34)

    const manaW = 156
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
    ctx.beginPath()
    ctx.roundRect(padX, 53, manaW, 9, 4.5)
    ctx.fill()
    ctx.fillStyle = manaRef.current >= 100 ? '#facc15' : '#38bdf8'
    ctx.beginPath()
    ctx.roundRect(padX, 53, manaW * (manaRef.current / 100), 9, 4.5)
    ctx.fill()
    ctx.font = '700 9px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = manaRef.current >= 100 ? '#fde047' : '#94a3b8'
    ctx.fillText(
      manaRef.current >= 100 ? 'FIREBALL READY (2× DMG)' : `SPELL MANA ${manaRef.current}%`,
      padX,
      66
    )

    // Right Boss HUD
    const barW = Math.min(230, width * 0.34)
    const bx = width - padX - barW
    const hpRatio = Math.max(0, monster.hp / monster.maxHp)
    const counterOpen = monster.attackCharge >= 70

    ctx.textAlign = 'right'
    ctx.font = '700 13px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = monster.enraged ? '#f87171' : '#f8fafc'
    ctx.fillText(
      monster.enraged ? `${monster.name.toUpperCase()} · ENRAGED` : monster.name.toUpperCase(),
      width - padX,
      16
    )

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
    ctx.beginPath()
    ctx.roundRect(bx, 36, barW, 11, 5)
    ctx.fill()
    ctx.fillStyle = monster.enraged ? '#ef4444' : '#f59e0b'
    ctx.beginPath()
    ctx.roundRect(bx, 36, barW * hpRatio, 11, 5)
    ctx.fill()

    // Attack telegraph with 70% Parry Zone marker
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
    ctx.beginPath()
    ctx.roundRect(bx, 52, barW, 7, 3.5)
    ctx.fill()
    ctx.fillStyle = counterOpen ? '#ef4444' : '#fb923c'
    ctx.beginPath()
    ctx.roundRect(bx, 52, barW * (monster.attackCharge / 100), 7, 3.5)
    ctx.fill()
    ctx.fillStyle = '#facc15'
    ctx.fillRect(bx + barW * 0.7, 50, 2, 11)

    ctx.font = '700 10px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = counterOpen ? '#fca5a5' : '#cbd5e1'
    ctx.fillText(
      counterOpen ? 'FINISH NOW TO SHIELD PARRY (1.6×)!' : `HP ${monster.hp}/${monster.maxHp}`,
      width - padX,
      64
    )

    // Unified Bottom Spell Command Plaque
    const word = wordRef.current
    if (word) {
      drawWordPlaque(ctx, {
        x: width / 2,
        y: height - 52,
        word,
        typed: typedRef.current,
        borderColor: counterOpen ? '#ef4444' : manaRef.current >= 100 ? '#facc15' : '#f59e0b',
        typedColor: manaRef.current >= 100 ? '#facc15' : '#38bdf8',
        restColor: 'rgba(226, 232, 240, 0.65)',
        fontSize: 23,
        minWidth: 244
      })
    }
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'boss-raid',
    initialLives: 4,
    onReset: () => {
      monsterRef.current = createMonster(1)
      wordRef.current = ''
      typedRef.current = 0
      goldRef.current = 0
      manaRef.current = 0
      heroLungeRef.current = 0
      heroHitRef.current = 0
      shieldFlashRef.current = 0
      monsterLungeRef.current = 0
      monsterHitRef.current = 0
      clockRef.current = 0
      fxRef.current.reset()
      drawFrame()
    },
    onStart: (actions) => {
      loadWord(actions)
      drawFrame()
    },
    onTick: (dt, actions) => {
      const simDt = fxRef.current.step(dt)
      clockRef.current += simDt
      if (simDt === 0) {
        drawFrame()
        return
      }

      heroLungeRef.current = Math.max(0, heroLungeRef.current - simDt * 3.1)
      heroHitRef.current = Math.max(0, heroHitRef.current - simDt * 3.2)
      shieldFlashRef.current = Math.max(0, shieldFlashRef.current - simDt * 2.6)
      monsterLungeRef.current = Math.max(0, monsterLungeRef.current - simDt * 2.8)
      monsterHitRef.current = Math.max(0, monsterHitRef.current - simDt * 3.5)

      const m = monsterRef.current
      const chargeRate = (13.5 + (m.tier - 1) * 1.9) * (m.enraged ? 1.24 : 1)
      m.attackCharge = Math.min(100, m.attackCharge + chargeRate * simDt)

      if (m.attackCharge >= 100) {
        m.attackCharge = 0
        monsterLungeRef.current = 1
        heroHitRef.current = 1
        const rect = canvasRef.current?.getBoundingClientRect()
        const hx = (rect?.width ?? 820) * 0.27
        const fy = (rect?.height ?? 480) * 0.72
        fxRef.current.triggerShake(1.0, -1, 0.25)
        fxRef.current.triggerHitStop(0.048)
        fxRef.current.burst(hx, fy - 48, ['#ef4444', '#fca5a5'], { count: 20 })
        fxRef.current.popup(hx, fy - 104, 'HIT -1 HEART', '#ef4444', true)
        actions.loseLife(1)
      }

      drawFrame()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        fxRef.current.triggerShake(0.24, -0.5, 0)
        drawFrame()
        return
      }

      actions.registerHit()
      typedRef.current += 1

      if (typedRef.current >= current.length) {
        const m = monsterRef.current
        const rect = canvasRef.current?.getBoundingClientRect()
        const width = rect?.width ?? 820
        const floorY = (rect?.height ?? 480) * 0.72
        const mx = width * 0.73

        const metrics = actions.getMetrics()
        const isParry = m.attackCharge >= 70
        const isFireball = manaRef.current >= 100
        const weaponTierBonus = Math.floor((m.tier - 1) / 2) * 8
        const baseDmg = 28 + current.length * 4 + weaponTierBonus + Math.min(28, metrics.combo * 2)
        const mult = (isParry ? 1.6 : 1) * (isFireball ? 1.85 : 1)
        const damage = Math.round(baseDmg * mult)

        heroLungeRef.current = 1
        monsterHitRef.current = 1
        const heavy = isFireball || isParry
        fxRef.current.triggerShake(heavy ? 0.95 : 0.45, 1, -0.2)
        if (heavy) fxRef.current.triggerHitStop(0.044)

        if (isParry) {
          shieldFlashRef.current = 1
          m.attackCharge = 0
          actions.playSfx('powerup')
          fxRef.current.ring(width * 0.29, floorY - 48, '#facc15', {
            startRadius: 24,
            expandSpeed: 195
          })
        } else {
          m.attackCharge = Math.max(0, m.attackCharge - 32)
        }

        if (isFireball) {
          manaRef.current = 0
          actions.playSfx('bossko')
        } else {
          manaRef.current = Math.min(100, manaRef.current + (isParry ? 40 : 25))
        }

        const slashColor = isFireball ? '#facc15' : isParry ? '#38bdf8' : '#f97316'
        fxRef.current.slash(mx - 18, floorY - 58, slashColor, { facing: 1, large: heavy })
        fxRef.current.burst(mx, floorY - 56, [slashColor, '#ffffff'], {
          count: isFireball ? 28 : 16
        })

        m.hp = Math.max(0, m.hp - damage)
        if (!m.enraged && m.hp > 0 && m.hp <= m.maxHp * 0.5) {
          m.enraged = true
          actions.announce(`${m.name} Enraged!`, 'waveup')
        }

        fxRef.current.popup(
          mx,
          floorY - 118,
          isFireball ? `FIREBALL -${damage}!` : isParry ? `PARRY -${damage}!` : `-${damage}`,
          isFireball ? '#facc15' : isParry ? '#38bdf8' : '#f8fafc',
          heavy
        )

        actions.completeWord(current, Math.round(damage * 0.6))

        if (m.hp <= 0) {
          const loot = 50 + m.tier * 35
          goldRef.current += loot
          fxRef.current.triggerHitStop(0.058)
          fxRef.current.burst(mx, floorY - 54, '#facc15', { kind: 'coin', count: 22 })
          fxRef.current.ring(mx, floorY - 56, '#facc15', { startRadius: 18, expandSpeed: 220 })
          fxRef.current.popup(mx, floorY - 144, `SLAIN! +${loot} GOLD`, '#facc15', true)
          actions.playSfx('bossko')
          actions.gainLife(1, `${m.name} Slain · +1 Heart`)
          monsterRef.current = createMonster(m.tier + 1)
        }

        loadWord(actions)
      }
      drawFrame()
    }
  })

  useEffect(() => {
    if (engine.status !== 'playing') drawFrame()
  })

  useEffect(() => {
    const onResize = () => drawFrame()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [drawFrame])

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Slash monsters, finish in the red 70% window to Shield Parry (1.6×), and unleash Fireball at 100% mana"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
