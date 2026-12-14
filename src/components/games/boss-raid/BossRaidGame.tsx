/**
 * Dungeon Quest (id: 'boss-raid') — Animated Torchlit Fantasy RPG on Canvas 2D.
 * An armored Knight battles escalating dungeon monsters (Goblin Raider, Bone
 * Warlord, Obsidian Minotaur, Crimson Dragon) in a hand-painted stone hall.
 * Type attack spells to slash & cast fireballs, parry glowing red windups for
 * 1.6× Counter-Stagger damage, collect gold loot, and upgrade your blade tier!
 */

import { useCallback, useRef } from 'react'
import dungeonBgUrl from '../../../assets/images/dungeon_quest_bg_1797182594861.jpg'
import { fitCanvasToContainer, useGameEngine, type GameEngineActions } from '../../../engine'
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

interface SlashVfx {
  x: number
  y: number
  life: number
  color: string
  large: boolean
}

interface CoinParticle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  kind: 'coin' | 'spark' | 'ember'
  color: string
  size: number
}

interface FloatingTag {
  x: number
  y: number
  text: string
  life: number
  color: string
  big?: boolean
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
  const shakeRef = useRef(0)
  const slashesRef = useRef<SlashVfx[]>([])
  const particlesRef = useRef<CoinParticle[]>([])
  const tagsRef = useRef<FloatingTag[]>([])
  const clockRef = useRef(0)

  const spawnBurst = useCallback(
    (x: number, y: number, kind: CoinParticle['kind'], color: string, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const a = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8
        const spd = kind === 'coin' ? 110 + Math.random() * 140 : 80 + Math.random() * 170
        const life = kind === 'coin' ? 0.85 + Math.random() * 0.45 : 0.4 + Math.random() * 0.3
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(a) * spd + (Math.random() - 0.5) * 60,
          vy: Math.sin(a) * spd - (kind === 'coin' ? 75 : 20),
          life,
          maxLife: life,
          kind,
          color,
          size: kind === 'coin' ? 5 : 2.2 + Math.random() * 2.4
        })
      }
    },
    []
  )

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

  const drawKnight = (
    ctx: CanvasRenderingContext2D,
    x: number,
    floorY: number,
    lunge: number,
    hit: number,
    shieldFlash: number,
    weaponIdx: number,
    manaFull: boolean,
    t: number
  ) => {
    const weapon = WEAPON_TIERS[Math.min(WEAPON_TIERS.length - 1, weaponIdx)]
    const bob = Math.sin(t * 5.2) * 2.5
    const advance = Math.sin(lunge * Math.PI) * 145
    const recoil = hit * 18

    ctx.save()
    ctx.translate(x + advance - recoil, floorY + bob)

    // Floor contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
    ctx.beginPath()
    ctx.ellipse(0, 4 - bob, 32, 8, 0, 0, Math.PI * 2)
    ctx.fill()

    // Golden mana aura when Fireball Ultimate is ready
    if (manaFull) {
      const aura = ctx.createRadialGradient(0, -45, 8, 0, -45, 62)
      aura.addColorStop(0, 'rgba(250, 204, 21, 0.34)')
      aura.addColorStop(1, 'rgba(250, 204, 21, 0)')
      ctx.fillStyle = aura
      ctx.beginPath()
      ctx.arc(0, -45, 62, 0, Math.PI * 2)
      ctx.fill()
    }

    // Billowing crimson knight cape
    const capeWave = Math.sin(t * 7.5) * 6 + lunge * 16
    ctx.fillStyle = '#b91c1c'
    ctx.beginPath()
    ctx.moveTo(-8, -68)
    ctx.quadraticCurveTo(-34 - capeWave, -44, -42 - capeWave, -8)
    ctx.lineTo(-14, -14)
    ctx.closePath()
    ctx.fill()

    // Armored greaves & boots
    ctx.strokeStyle = '#64748b'
    ctx.lineWidth = 9
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-8, -26)
    ctx.lineTo(-14, -2)
    ctx.moveTo(8, -26)
    ctx.lineTo(15, -2)
    ctx.stroke()

    // Steel breastplate torso
    const armorGrad = ctx.createLinearGradient(-16, -70, 18, -24)
    armorGrad.addColorStop(0, hit > 0.2 ? '#ef4444' : '#cbd5e1')
    armorGrad.addColorStop(0.5, '#64748b')
    armorGrad.addColorStop(1, '#334155')
    ctx.fillStyle = armorGrad
    ctx.beginPath()
    ctx.roundRect(-16, -70, 32, 44, 8)
    ctx.fill()
    ctx.strokeStyle = '#f8fafc'
    ctx.lineWidth = 1.4
    ctx.stroke()

    // Golden breastplate emblem
    ctx.fillStyle = '#f59e0b'
    ctx.beginPath()
    ctx.moveTo(0, -61)
    ctx.lineTo(7, -50)
    ctx.lineTo(0, -39)
    ctx.lineTo(-7, -50)
    ctx.closePath()
    ctx.fill()

    // Plumed knight helm
    ctx.fillStyle = '#dc2626'
    ctx.beginPath()
    ctx.moveTo(-2, -97)
    ctx.quadraticCurveTo(-24, -104, -30, -86)
    ctx.quadraticCurveTo(-14, -90, -2, -88)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#e2e8f0'
    ctx.beginPath()
    ctx.arc(2, -82, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 1.6
    ctx.stroke()

    // Glowing helm visor slit
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(2, -85, 13, 5)
    ctx.fillStyle = manaFull ? '#facc15' : '#38bdf8'
    ctx.fillRect(5, -83.5, 9, 2.2)

    // Knight Sword Arm + Upgradeable Blade
    const swing = lunge > 0.05 ? -0.9 + Math.sin(lunge * Math.PI) * 2.1 : -0.35 + Math.sin(t * 4) * 0.06
    ctx.save()
    ctx.translate(12, -56)
    ctx.rotate(swing)
    // Hilt & golden crossguard
    ctx.fillStyle = '#92400e'
    ctx.fillRect(-3, -6, 6, 14)
    ctx.fillStyle = '#f59e0b'
    ctx.fillRect(-10, -8, 20, 4.5)
    // Blade glow
    ctx.shadowColor = weapon.glow
    ctx.shadowBlur = manaFull ? 18 : 10
    ctx.fillStyle = weapon.blade
    ctx.beginPath()
    ctx.moveTo(-4, -8)
    ctx.lineTo(-3, -64)
    ctx.lineTo(0, -76)
    ctx.lineTo(3, -64)
    ctx.lineTo(4, -8)
    ctx.closePath()
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.restore()

    // Front Kite Shield (flashes golden on Parry!)
    ctx.save()
    ctx.translate(18, -46)
    ctx.fillStyle = shieldFlash > 0.1 ? '#fef08a' : '#1e3a8a'
    ctx.strokeStyle = shieldFlash > 0.1 ? '#facc15' : '#fbbf24'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(-11, -15)
    ctx.lineTo(11, -15)
    ctx.lineTo(11, 3)
    ctx.quadraticCurveTo(0, 19, -11, 3)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    if (shieldFlash > 0.1) {
      ctx.strokeStyle = `rgba(250, 204, 21, ${shieldFlash})`
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(24, -48, 42 + (1 - shieldFlash) * 24, -Math.PI * 0.45, Math.PI * 0.45)
      ctx.stroke()
    }

    ctx.restore()
  }

  const drawMonster = (
    ctx: CanvasRenderingContext2D,
    x: number,
    floorY: number,
    monster: DungeonMonster,
    lunge: number,
    hit: number,
    t: number
  ) => {
    const bob = Math.sin(t * 4.4 + 1.2) * 3.5
    const advance = Math.sin(lunge * Math.PI) * 125
    const recoil = hit * 22
    const danger = monster.attackCharge >= 70

    ctx.save()
    ctx.translate(x - advance + recoil, floorY + bob)

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
    ctx.beginPath()
    ctx.ellipse(0, 5 - bob, monster.kind === 'dragon' ? 56 : 40, 10, 0, 0, Math.PI * 2)
    ctx.fill()

    // Red charge aura when winding up strike
    if (danger || monster.enraged) {
      const aura = ctx.createRadialGradient(0, -56, 12, 0, -56, 86)
      aura.addColorStop(0, danger ? 'rgba(239, 68, 68, 0.42)' : 'rgba(249, 115, 22, 0.24)')
      aura.addColorStop(1, 'rgba(239, 68, 68, 0)')
      ctx.fillStyle = aura
      ctx.beginPath()
      ctx.arc(0, -56, 86, 0, Math.PI * 2)
      ctx.fill()
    }

    if (monster.kind === 'goblin') {
      // Hunched green Goblin Raider with jagged cleaver
      ctx.fillStyle = hit > 0.2 ? '#ffffff' : '#365314'
      ctx.beginPath()
      ctx.ellipse(0, -34, 22, 26, 0, 0, Math.PI * 2)
      ctx.fill()
      // Leather vest
      ctx.fillStyle = '#78350f'
      ctx.fillRect(-16, -48, 32, 24)
      // Pointy ears + head
      ctx.fillStyle = hit > 0.2 ? '#ffffff' : '#65a30d'
      ctx.beginPath()
      ctx.moveTo(14, -68)
      ctx.lineTo(34, -80)
      ctx.lineTo(18, -58)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.arc(-2, -66, 16, 0, Math.PI * 2)
      ctx.fill()
      // Glowing yellow eyes
      ctx.fillStyle = danger ? '#ef4444' : '#facc15'
      ctx.beginPath()
      ctx.arc(-9, -68, 3.6, 0, Math.PI * 2)
      ctx.arc(-1, -67, 3.2, 0, Math.PI * 2)
      ctx.fill()
      // Jagged cleaver blade
      ctx.fillStyle = '#94a3b8'
      ctx.beginPath()
      ctx.moveTo(-22, -46)
      ctx.lineTo(-56, -68 - Math.sin(t * 6) * 5)
      ctx.lineTo(-46, -42)
      ctx.closePath()
      ctx.fill()
    } else if (monster.kind === 'skeleton') {
      // Horned Bone Warlord with glowing cyan eyes & battle axe
      ctx.fillStyle = '#312e81'
      ctx.beginPath()
      ctx.moveTo(8, -74)
      ctx.lineTo(36, -6)
      ctx.lineTo(-10, -10)
      ctx.closePath()
      ctx.fill()
      // Ribcage torso
      ctx.strokeStyle = hit > 0.2 ? '#ffffff' : '#e2e8f0'
      ctx.lineWidth = 4
      for (let ry = -62; ry <= -34; ry += 9) {
        ctx.beginPath()
        ctx.moveTo(-16, ry)
        ctx.quadraticCurveTo(0, ry - 4, 16, ry)
        ctx.stroke()
      }
      // Skull
      ctx.fillStyle = hit > 0.2 ? '#ffffff' : '#f1f5f9'
      ctx.beginPath()
      ctx.arc(0, -82, 17, 0, Math.PI * 2)
      ctx.fill()
      // Horns
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(-12, -92)
      ctx.quadraticCurveTo(-24, -108, -14, -114)
      ctx.moveTo(12, -92)
      ctx.quadraticCurveTo(24, -108, 14, -114)
      ctx.stroke()
      // Glowing sockets
      ctx.fillStyle = danger ? '#ef4444' : '#38bdf8'
      ctx.beginPath()
      ctx.arc(-7, -83, 3.8, 0, Math.PI * 2)
      ctx.arc(5, -83, 3.8, 0, Math.PI * 2)
      ctx.fill()
      // Battle axe
      ctx.strokeStyle = '#78350f'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(-18, -16)
      ctx.lineTo(-36, -92)
      ctx.stroke()
      ctx.fillStyle = '#cbd5e1'
      ctx.beginPath()
      ctx.arc(-40, -80, 18, Math.PI * 0.5, Math.PI * 1.5)
      ctx.fill()
    } else if (monster.kind === 'minotaur') {
      // Towering Obsidian Minotaur with molten chest cracks & warhammer
      ctx.fillStyle = hit > 0.2 ? '#ffffff' : '#1e1b4b'
      ctx.beginPath()
      ctx.roundRect(-30, -90, 60, 66, 16)
      ctx.fill()
      ctx.strokeStyle = monster.enraged ? '#ef4444' : '#f97316'
      ctx.lineWidth = 2.2
      ctx.stroke()
      // Molten veins
      ctx.strokeStyle = '#fb923c'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(-12, -78)
      ctx.lineTo(0, -56)
      ctx.lineTo(14, -74)
      ctx.stroke()
      // Bull head & curved horns
      ctx.fillStyle = '#312e81'
      ctx.beginPath()
      ctx.arc(-2, -102, 20, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#fef3c7'
      ctx.lineWidth = 7
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-16, -108)
      ctx.quadraticCurveTo(-40, -114, -34, -134)
      ctx.moveTo(14, -108)
      ctx.quadraticCurveTo(38, -114, 32, -134)
      ctx.stroke()
      // Eyes
      ctx.fillStyle = '#ef4444'
      ctx.fillRect(-13, -106, 7, 4)
      ctx.fillRect(2, -106, 7, 4)
      // Warhammer
      ctx.fillStyle = '#475569'
      ctx.fillRect(-58, -86, 26, 18)
      ctx.strokeStyle = '#92400e'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.moveTo(-45, -72)
      ctx.lineTo(-22, -26)
      ctx.stroke()
    } else {
      // Crimson Dragon with animated flapping wings & fiery belly
      const wingFlap = Math.sin(t * 6.5) * 18
      // Back & front wings
      ctx.fillStyle = '#7f1d1d'
      ctx.beginPath()
      ctx.moveTo(10, -76)
      ctx.lineTo(66, -134 - wingFlap)
      ctx.lineTo(74, -68 - wingFlap * 0.4)
      ctx.lineTo(24, -46)
      ctx.closePath()
      ctx.fill()
      ctx.strokeStyle = '#dc2626'
      ctx.lineWidth = 2
      ctx.stroke()

      // Dragon body
      ctx.fillStyle = hit > 0.2 ? '#ffffff' : '#991b1b'
      ctx.beginPath()
      ctx.ellipse(4, -52, 34, 42, 0.15, 0, Math.PI * 2)
      ctx.fill()
      // Golden scaled belly
      ctx.fillStyle = '#f59e0b'
      ctx.beginPath()
      ctx.ellipse(-10, -48, 14, 28, 0.1, 0, Math.PI * 2)
      ctx.fill()
      // Long neck & fierce horned head
      ctx.fillStyle = hit > 0.2 ? '#ffffff' : '#b91c1c'
      ctx.beginPath()
      ctx.moveTo(-4, -84)
      ctx.lineTo(-42, -114)
      ctx.lineTo(-56, -102)
      ctx.lineTo(-26, -86)
      ctx.lineTo(8, -72)
      ctx.closePath()
      ctx.fill()
      // Horns & fiery eye
      ctx.strokeStyle = '#fde68a'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(-24, -108)
      ctx.lineTo(-8, -132)
      ctx.stroke()
      ctx.fillStyle = '#fde047'
      ctx.beginPath()
      ctx.arc(-34, -105, 4, 0, Math.PI * 2)
      ctx.fill()
      // Fire glow in jaw when charging
      if (danger) {
        const fire = ctx.createRadialGradient(-56, -100, 2, -56, -100, 22)
        fire.addColorStop(0, '#ffffff')
        fire.addColorStop(0.4, '#facc15')
        fire.addColorStop(1, 'rgba(239, 68, 68, 0)')
        ctx.fillStyle = fire
        ctx.beginPath()
        ctx.arc(-56, -100, 22, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    ctx.restore()
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = clockRef.current
    const monster = monsterRef.current
    const floorY = height * 0.72
    const heroX = width * 0.27
    const monsterX = width * 0.73
    const weaponIdx = Math.min(WEAPON_TIERS.length - 1, Math.floor((monster.tier - 1) / 2))
    const weapon = WEAPON_TIERS[weaponIdx]

    ctx.clearRect(0, 0, width, height)
    ctx.save()

    if (shakeRef.current > 0.02) {
      const mag = shakeRef.current * 8
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag)
    }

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

    // Floating dungeon embers
    for (const e of AMBIENT_EMBERS) {
      const ex = ((e.x / 100) * width + Math.sin(t + e.y) * e.drift + width) % width
      const ey = (height - ((e.y / 100) * height + t * e.speed) % height)
      ctx.fillStyle = '#fb923c'
      ctx.globalAlpha = 0.45
      ctx.beginPath()
      ctx.arc(ex, ey, e.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Draw Knight Hero & Dungeon Monster
    drawKnight(
      ctx,
      heroX,
      floorY,
      heroLungeRef.current,
      heroHitRef.current,
      shieldFlashRef.current,
      weaponIdx,
      manaRef.current >= 100,
      t
    )
    drawMonster(ctx, monsterX, floorY, monster, monsterLungeRef.current, monsterHitRef.current, t)

    // Crescent sword & fireball slash arcs
    for (const s of slashesRef.current) {
      ctx.save()
      ctx.globalAlpha = Math.max(0, s.life * 2.5)
      ctx.strokeStyle = s.color
      ctx.lineWidth = s.large ? 9 : 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.large ? 64 : 44, -Math.PI * 0.65, Math.PI * 0.55)
      ctx.stroke()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.large ? 62 : 42, -Math.PI * 0.55, Math.PI * 0.45)
      ctx.stroke()
      ctx.restore()
    }

    // Gold coins & combat sparks
    for (const p of particlesRef.current) {
      ctx.save()
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife)
      if (p.kind === 'coin') {
        ctx.fillStyle = '#facc15'
        ctx.strokeStyle = '#92400e'
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.ellipse(p.x, p.y, p.size, p.size * (0.6 + 0.4 * Math.abs(Math.sin(t * 12 + p.x))), 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      } else {
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // Floating combat damage & parry tags
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const tag of tagsRef.current) {
      ctx.save()
      ctx.globalAlpha = Math.max(0, tag.life * 1.4)
      ctx.font = tag.big
        ? '800 18px "JetBrains Mono Variable", monospace'
        : '700 14px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = '#090d16'
      ctx.fillText(tag.text, tag.x + 1.5, tag.y + 1.5)
      ctx.fillStyle = tag.color
      ctx.fillText(tag.text, tag.x, tag.y)
      ctx.restore()
    }

    ctx.restore()

    // Top RPG HUD — Left: Knight Weapon Tier, Gold & Fireball Mana | Right: Boss HP & Attack Telegraph
    const padX = 22
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 12px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(`LV.${monster.tier} KNIGHT · ${weapon.name.toUpperCase()}`, padX, 16)
    ctx.font = '600 11px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#facc15'
    ctx.fillText(`GOLD: ${goldRef.current}`, padX, 34)

    // Mana bar for Dragonfire Ultimate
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
    ctx.fillText(manaRef.current >= 100 ? 'FIREBALL READY (2× DMG)' : `SPELL MANA ${manaRef.current}%`, padX, 66)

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

    // HP bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
    ctx.beginPath()
    ctx.roundRect(bx, 36, barW, 11, 5)
    ctx.fill()
    ctx.fillStyle = monster.enraged ? '#ef4444' : '#f59e0b'
    ctx.beginPath()
    ctx.roundRect(bx, 36, barW * hpRatio, 11, 5)
    ctx.fill()

    // Attack Charge Telegraph with 70% Parry Zone marker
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
      counterOpen
        ? 'FINISH NOW TO SHIELD PARRY (1.6×)!'
        : `HP ${monster.hp}/${monster.maxHp}`,
      width - padX,
      64
    )

    // Bottom Battle Spell Command Dock
    const word = wordRef.current
    if (word) {
      ctx.font = '700 24px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(word).width
      const boxW = Math.max(250, tw + 68)
      const dockX = width / 2 - boxW / 2
      const dockY = height - 80

      ctx.fillStyle = 'rgba(10, 14, 24, 0.9)'
      ctx.strokeStyle = counterOpen ? '#ef4444' : manaRef.current >= 100 ? '#facc15' : '#f59e0b'
      ctx.lineWidth = counterOpen || manaRef.current >= 100 ? 2.2 : 1.5
      ctx.beginPath()
      ctx.roundRect(dockX, dockY, boxW, 56, 14)
      ctx.fill()
      ctx.stroke()

      const typedStr = word.slice(0, typedRef.current)
      const curChar = word[typedRef.current] ?? ''
      const restStr = word.slice(typedRef.current + 1)
      const startX = width / 2 - tw / 2
      const ty = dockY + 29

      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = manaRef.current >= 100 ? '#facc15' : '#38bdf8'
      ctx.fillText(typedStr, startX, ty)
      const curX = startX + ctx.measureText(typedStr).width
      ctx.fillStyle = '#ffffff'
      ctx.fillText(curChar, curX, ty)
      if (curChar) {
        ctx.fillStyle = counterOpen ? '#ef4444' : '#facc15'
        ctx.fillRect(curX, ty + 14, Math.max(10, ctx.measureText(curChar).width), 2.5)
      }
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)'
      ctx.fillText(restStr, curX + ctx.measureText(curChar).width, ty)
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
      shakeRef.current = 0
      slashesRef.current = []
      particlesRef.current = []
      tagsRef.current = []
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      loadWord(actions)
      drawFrame()
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      heroLungeRef.current = Math.max(0, heroLungeRef.current - dt * 3.1)
      heroHitRef.current = Math.max(0, heroHitRef.current - dt * 3.2)
      shieldFlashRef.current = Math.max(0, shieldFlashRef.current - dt * 2.6)
      monsterLungeRef.current = Math.max(0, monsterLungeRef.current - dt * 2.8)
      monsterHitRef.current = Math.max(0, monsterHitRef.current - dt * 3.5)
      shakeRef.current = Math.max(0, shakeRef.current - dt * 4)

      const m = monsterRef.current
      const chargeRate = (13.5 + (m.tier - 1) * 1.9) * (m.enraged ? 1.24 : 1)
      m.attackCharge = Math.min(100, m.attackCharge + chargeRate * dt)

      if (m.attackCharge >= 100) {
        m.attackCharge = 0
        monsterLungeRef.current = 1
        heroHitRef.current = 1
        shakeRef.current = 1
        const rect = canvasRef.current?.getBoundingClientRect()
        const hx = (rect?.width ?? 820) * 0.27
        const fy = (rect?.height ?? 480) * 0.72
        spawnBurst(hx, fy - 48, 'spark', '#ef4444', 18)
        tagsRef.current.push({ x: hx, y: fy - 102, text: 'HIT -1 HEART', life: 0.9, color: '#ef4444' })
        actions.loseLife(1)
      }

      slashesRef.current = slashesRef.current
        .map((s) => ({ ...s, life: s.life - dt }))
        .filter((s) => s.life > 0)

      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vy: p.vy + 460 * dt,
          life: p.life - dt
        }))
        .filter((p) => p.life > 0)

      tagsRef.current = tagsRef.current
        .map((t) => ({ ...t, y: t.y - 42 * dt, life: t.life - dt }))
        .filter((t) => t.life > 0)

      drawFrame()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        shakeRef.current = 0.25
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
        shakeRef.current = isFireball || isParry ? 0.95 : 0.45

        if (isParry) {
          shieldFlashRef.current = 1
          m.attackCharge = 0
          actions.playSfx('powerup')
        } else {
          m.attackCharge = Math.max(0, m.attackCharge - 32)
        }

        if (isFireball) {
          manaRef.current = 0
          actions.playSfx('bossko')
        } else {
          manaRef.current = Math.min(100, manaRef.current + (isParry ? 40 : 25))
        }

        slashesRef.current.push({
          x: mx - 18,
          y: floorY - 58,
          life: 0.42,
          color: isFireball ? '#facc15' : isParry ? '#38bdf8' : '#f97316',
          large: isFireball || isParry
        })
        spawnBurst(mx, floorY - 56, 'spark', isFireball ? '#facc15' : '#fb923c', isFireball ? 28 : 16)

        m.hp = Math.max(0, m.hp - damage)
        if (!m.enraged && m.hp > 0 && m.hp <= m.maxHp * 0.5) {
          m.enraged = true
          actions.announce(`${m.name} Enraged!`, 'waveup')
        }

        tagsRef.current.push({
          x: mx,
          y: floorY - 118,
          text: isFireball
            ? `FIREBALL -${damage}!`
            : isParry
              ? `PARRY -${damage}!`
              : `-${damage}`,
          life: 1.0,
          color: isFireball ? '#facc15' : isParry ? '#38bdf8' : '#f8fafc',
          big: isFireball || isParry
        })

        actions.completeWord(current, Math.round(damage * 0.6))

        if (m.hp <= 0) {
          const loot = 50 + m.tier * 35
          goldRef.current += loot
          spawnBurst(mx, floorY - 54, 'coin', '#facc15', 22)
          tagsRef.current.push({
            x: mx,
            y: floorY - 144,
            text: `SLAIN! +${loot} GOLD`,
            life: 1.35,
            color: '#facc15',
            big: true
          })
          actions.playSfx('bossko')
          actions.gainLife(1, `${m.name} Slain · +1 Heart`)
          monsterRef.current = createMonster(m.tier + 1)
        }

        loadWord(actions)
      }
      drawFrame()
    }
  })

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
