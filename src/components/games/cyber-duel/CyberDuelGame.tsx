/**
 * Shadow Strike — Animated Canvas 2D martial-arts cyber-dojo duel.
 * Two sculpted, articulated cyber-samurai fighters clash beneath a moonlit
 * torii dojo silhouette. Typing attack words launches animated dashes, crescent
 * blade/energy strikes, and flying kicks; typing red parry words counters for
 * heavy shockwave damage.
 */

import { useCallback, useRef } from 'react'
import {
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface HitSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
  color: string
}

interface SlashArc {
  x: number
  y: number
  facing: 1 | -1
  life: number
  color: string
  large?: boolean
}

interface FloatDmg {
  x: number
  y: number
  text: string
  life: number
  color: string
}

const OPPONENTS = ['Kuro', 'Vex', 'Ronin', 'Kaze', 'Titan', 'Shogun']
const DOJO_PETALS = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 59 + 11) % 100,
  y: (i * 37 + 7) % 75,
  spdX: -18 - (i % 4) * 9,
  spdY: 14 + (i % 3) * 8,
  size: 2 + (i % 3)
}))

export default function CyberDuelGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('cyber-duel')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wordRef = useRef('')
  const typedRef = useRef(0)
  const isParryRef = useRef(false)
  const attackTimerRef = useRef(4.5)
  const attackMaxRef = useRef(4.5)

  const roundRef = useRef(1)
  const enemyHpRef = useRef(100)
  const enemyMaxHpRef = useRef(100)
  const chiRef = useRef(0)
  const playerAnimRef = useRef(0)
  const enemyAnimRef = useRef(0)
  const enemyHitRef = useRef(0)
  const playerHitRef = useRef(0)
  const bannerRef = useRef('')
  const sparksRef = useRef<HitSpark[]>([])
  const slashesRef = useRef<SlashArc[]>([])
  const popupsRef = useRef<FloatDmg[]>([])
  const clockRef = useRef(0)

  const spawnSparks = useCallback((x: number, y: number, color: string, count = 16) => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2
      const s = 85 + Math.random() * 165
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 30,
        life: 0.45,
        size: 2.2 + Math.random() * 2.2,
        color
      })
    }
  }, [])

  const loadPrompt = useCallback((actions: GameEngineActions, parry: boolean) => {
    const round = roundRef.current
    const next = actions.nextWord({
      minLength: parry ? 3 : 4,
      maxLength: parry ? 6 : Math.min(10, 5 + round),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = parry
      ? Math.max(2.0, 3.6 - (round - 1) * 0.18)
      : Math.max(2.8, 5.2 - (round - 1) * 0.2)
    wordRef.current = next
    typedRef.current = 0
    isParryRef.current = parry
    attackTimerRef.current = duration
    attackMaxRef.current = duration
  }, [])

  const drawSamuraiFighter = (
    ctx: CanvasRenderingContext2D,
    x: number,
    floorY: number,
    facing: 1 | -1,
    primaryColor: string,
    armorColor: string,
    accentColor: string,
    strike: number,
    recoil: number,
    bob: number,
    t: number
  ) => {
    const lunge = strike * 68 * facing
    const knock = recoil * -28 * facing
    const fx = x + lunge + knock
    const fy = floorY

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)'
    ctx.beginPath()
    ctx.ellipse(fx, floorY + 3, 26 + strike * 10, 6.5, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.save()
    ctx.translate(fx, fy + bob)
    ctx.scale(facing, 1)

    const lean = strike * 0.28 - recoil * 0.22

    // Flowing cloth headband & waist sash ribbons
    const w1 = Math.sin(t * 9 + facing) * 5
    const w2 = Math.cos(t * 9 + facing) * 7
    ctx.fillStyle = primaryColor
    ctx.beginPath()
    ctx.moveTo(-7, -86)
    ctx.quadraticCurveTo(-24, -89 + w1, -40, -79 + w2)
    ctx.lineTo(-36, -73 + w2)
    ctx.quadraticCurveTo(-21, -82 + w1, -7, -81)
    ctx.closePath()
    ctx.fill()

    // Back waist sash tail
    ctx.fillStyle = `${primaryColor}cc`
    ctx.beginPath()
    ctx.moveTo(-6, -42)
    ctx.quadraticCurveTo(-18, -32 + w1 * 0.5, -24, -18 + w2 * 0.5)
    ctx.lineTo(-16, -16 + w2 * 0.5)
    ctx.quadraticCurveTo(-10, -28 + w1 * 0.5, -2, -38)
    ctx.closePath()
    ctx.fill()

    // Back leg (hakama martial arts trousers + greave)
    ctx.save()
    ctx.translate(-5, -36)
    ctx.rotate(-0.34 - strike * 0.28)
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.roundRect(-7, 0, 14, 24, 5)
    ctx.fill()
    ctx.fillStyle = armorColor
    ctx.beginPath()
    ctx.roundRect(-5, 20, 10, 18, 4)
    ctx.fill()
    ctx.fillStyle = primaryColor
    ctx.beginPath()
    ctx.roundRect(-5, 33, 14, 6, 2.5)
    ctx.fill()
    ctx.restore()

    // Front leg (combat lunge or high flying kick)
    ctx.save()
    ctx.translate(6, -36)
    ctx.rotate(strike > 0.35 ? -1.15 : 0.26 + strike * 0.3)
    ctx.fillStyle = '#1e293b'
    ctx.beginPath()
    ctx.roundRect(-7, 0, 14, 24, 5)
    ctx.fill()
    ctx.fillStyle = armorColor
    ctx.beginPath()
    ctx.roundRect(-5.5, 20, 11, 18, 4)
    ctx.fill()
    ctx.fillStyle = primaryColor
    ctx.beginPath()
    ctx.roundRect(-5, 33, 15, 6.5, 2.5)
    ctx.fill()
    ctx.restore()

    // Layered Martial Arts Gi / Cyber-Armor Torso
    ctx.save()
    ctx.translate(0, -68)
    ctx.rotate(lean)

    // Torso tunic
    ctx.fillStyle = armorColor
    ctx.strokeStyle = primaryColor
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(-13, 0, 26, 33, 7)
    ctx.fill()
    ctx.stroke()

    // Diagonal kimono lapel + energy core V-trim
    ctx.strokeStyle = primaryColor
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(-7, 2)
    ctx.lineTo(4, 22)
    ctx.moveTo(7, 2)
    ctx.lineTo(-2, 16)
    ctx.stroke()

    // Waist obi belt
    ctx.fillStyle = primaryColor
    ctx.fillRect(-13, 25, 26, 6)

    // Layered armored shoulder pauldron
    ctx.fillStyle = '#334155'
    ctx.strokeStyle = accentColor
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.roundRect(-16, -2, 12, 11, 4)
    ctx.fill()
    ctx.stroke()

    // Back arm (guarding)
    ctx.save()
    ctx.translate(-8, 6)
    ctx.rotate(0.55)
    ctx.fillStyle = '#1e293b'
    ctx.beginPath()
    ctx.roundRect(-4.5, 0, 9, 20, 4)
    ctx.fill()
    ctx.restore()

    // Front striking arm + glowing energy gauntlet/blade
    ctx.save()
    ctx.translate(7, 6)
    const armAngle = strike > 0.1 ? -1.45 : -0.65
    ctx.rotate(armAngle)
    ctx.fillStyle = armorColor
    ctx.beginPath()
    ctx.roundRect(-4.5, 0, 9, 17, 4)
    ctx.fill()
    ctx.fillStyle = primaryColor
    ctx.beginPath()
    ctx.roundRect(-5, 14, 10, 11, 4)
    ctx.fill()

    // Energy katana / plasma edge visible during strike or guard
    ctx.fillStyle = strike > 0.15 ? '#ffffff' : primaryColor
    ctx.beginPath()
    ctx.moveTo(0, 24)
    ctx.lineTo(3.5, 58)
    ctx.lineTo(-1, 64)
    ctx.lineTo(-3.5, 24)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Sculpted Masked Cyber-Samurai Head
    ctx.save()
    ctx.translate(1, -14)
    // Helmet crest / oni-style ear fins
    ctx.fillStyle = '#1e293b'
    ctx.beginPath()
    ctx.moveTo(-8, -8)
    ctx.lineTo(-15, -18)
    ctx.lineTo(-3, -11)
    ctx.closePath()
    ctx.fill()

    // Head dome
    ctx.fillStyle = armorColor
    ctx.beginPath()
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2)
    ctx.fill()

    // Headband wrap
    ctx.fillStyle = primaryColor
    ctx.fillRect(-12, -5.5, 24, 4)

    // Glowing fierce visor eyes
    ctx.fillStyle = '#090d16'
    ctx.beginPath()
    ctx.roundRect(0, -2, 12.5, 6.5, 2.5)
    ctx.fill()
    ctx.fillStyle = accentColor
    ctx.beginPath()
    ctx.moveTo(3, 0)
    ctx.lineTo(11, -1.2)
    ctx.lineTo(10, 2.6)
    ctx.lineTo(3, 2.2)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    ctx.restore()
    ctx.restore()
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const floorY = height * 0.8
    const t = clockRef.current

    ctx.clearRect(0, 0, width, height)

    // Dramatic crimson-indigo moonlit twilight dojo sky
    const dojoSky = ctx.createLinearGradient(0, 0, 0, floorY)
    dojoSky.addColorStop(0, '#070716')
    dojoSky.addColorStop(0.52, '#1f1035')
    dojoSky.addColorStop(0.86, '#4c122e')
    dojoSky.addColorStop(1, '#7c1d32')
    ctx.fillStyle = dojoSky
    ctx.fillRect(0, 0, width, height)

    // Moonlit Dojo Backdrop: large luminous silver-gold full moon + torii gate
    const moonX = width * 0.5
    const moonY = height * 0.42
    const moonR = Math.min(width, height) * 0.22
    const moonGrad = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 1.65)
    moonGrad.addColorStop(0, 'rgba(254, 243, 199, 0.36)')
    moonGrad.addColorStop(0.55, 'rgba(244, 63, 94, 0.16)')
    moonGrad.addColorStop(1, 'transparent')
    ctx.fillStyle = moonGrad
    ctx.beginPath()
    ctx.arc(moonX, moonY, moonR * 1.65, 0, Math.PI * 2)
    ctx.fill()

    const discGrad = ctx.createRadialGradient(moonX - 10, moonY - 12, 8, moonX, moonY, moonR * 0.68)
    discGrad.addColorStop(0, '#fef9c3')
    discGrad.addColorStop(0.75, '#fde68a')
    discGrad.addColorStop(1, '#f59e0b')
    ctx.fillStyle = discGrad
    ctx.globalAlpha = 0.88
    ctx.beginPath()
    ctx.arc(moonX, moonY, moonR * 0.68, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1

    // Distant mountain pagodas & mist along dojo horizon
    ctx.fillStyle = 'rgba(15, 10, 28, 0.72)'
    ctx.beginPath()
    ctx.moveTo(0, floorY)
    ctx.lineTo(width * 0.16, floorY - 52)
    ctx.lineTo(width * 0.35, floorY - 22)
    ctx.lineTo(width * 0.68, floorY - 28)
    ctx.lineTo(width * 0.86, floorY - 58)
    ctx.lineTo(width, floorY - 20)
    ctx.lineTo(width, floorY)
    ctx.closePath()
    ctx.fill()

    // Vermilion-trimmed Torii gate behind fighters
    const gateW = Math.min(280, width * 0.34)
    const gateTop = floorY - Math.min(185, height * 0.38)
    ctx.fillStyle = '#7f1d1d'
    ctx.fillRect(moonX - gateW / 2 - 14, gateTop, gateW + 28, 12)
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(moonX - gateW / 2 - 18, gateTop - 4, gateW + 36, 5)
    ctx.fillStyle = '#991b1b'
    ctx.fillRect(moonX - gateW / 2, gateTop + 26, gateW, 8)
    ctx.fillRect(moonX - gateW * 0.36, gateTop + 10, 14, floorY - gateTop - 10)
    ctx.fillRect(moonX + gateW * 0.36 - 14, gateTop + 10, 14, floorY - gateTop - 10)

    // Twin flickering stone dojo lanterns flanking the arena
    for (const lx of [width * 0.14, width * 0.86]) {
      const flicker = 0.75 + 0.25 * Math.sin(t * 7 + lx)
      const lGlow = ctx.createRadialGradient(lx, floorY - 46, 3, lx, floorY - 46, 48)
      lGlow.addColorStop(0, `rgba(251, 191, 36, ${0.42 * flicker})`)
      lGlow.addColorStop(1, 'rgba(251, 191, 36, 0)')
      ctx.fillStyle = lGlow
      ctx.beginPath()
      ctx.arc(lx, floorY - 46, 48, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#334155'
      ctx.fillRect(lx - 6, floorY - 36, 12, 36)
      ctx.fillRect(lx - 11, floorY - 56, 22, 20)
      ctx.beginPath()
      ctx.moveTo(lx - 16, floorY - 56)
      ctx.lineTo(lx, floorY - 68)
      ctx.lineTo(lx + 16, floorY - 56)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = `rgba(254, 240, 138, ${flicker})`
      ctx.fillRect(lx - 5, floorY - 51, 10, 11)
    }

    // Dojo timber deck floor with subtle perspective plank lines
    ctx.fillStyle = palette.surface
    ctx.fillRect(0, floorY, width, height - floorY)
    ctx.strokeStyle = palette.accent
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, floorY)
    ctx.lineTo(width, floorY)
    ctx.stroke()
    ctx.globalAlpha = 1

    ctx.strokeStyle = `${palette.line}55`
    ctx.lineWidth = 1
    for (let i = -4; i <= 4; i += 1) {
      ctx.beginPath()
      ctx.moveTo(width / 2 + i * 75, floorY)
      ctx.lineTo(width / 2 + i * 135, height)
      ctx.stroke()
    }

    // Drifting moonlit sakura embers across dojo
    for (const p of DOJO_PETALS) {
      const px = ((p.x / 100) * width + t * p.spdX + width * 10) % width
      const py = ((p.y / 100) * floorY + t * p.spdY) % floorY
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = 0.25
      ctx.beginPath()
      ctx.ellipse(px, py, p.size * 1.4, p.size * 0.7, t + p.x, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Top Fighter HP Bars & Player Shadow Chi Finisher Gauge
    const oppName = OPPONENTS[(roundRef.current - 1) % OPPONENTS.length]
    const barW = Math.min(280, width * 0.36)
    const bx = width - barW - 24
    ctx.font = '700 11px "Inter Variable", sans-serif'
    ctx.textAlign = 'right'
    ctx.fillStyle = palette.error
    ctx.fillText(`RIVAL · ${oppName.toUpperCase()} (RD ${roundRef.current})`, width - 24, 26)
    ctx.fillStyle = palette.elevated
    ctx.beginPath()
    ctx.roundRect(bx, 34, barW, 10, 5)
    ctx.fill()
    ctx.fillStyle = palette.error
    ctx.beginPath()
    ctx.roundRect(bx, 34, barW * Math.max(0, enemyHpRef.current / enemyMaxHpRef.current), 10, 5)
    ctx.fill()

    // Player label + Chi Finisher meter
    const chiReady = chiRef.current >= 100
    ctx.textAlign = 'left'
    ctx.fillStyle = chiReady ? '#facc15' : palette.accent
    ctx.fillText(chiReady ? 'YOU · DRAGON FINISHER READY!' : 'YOU · CYBER STRIKER', 24, 26)

    const chiW = Math.min(180, width * 0.24)
    ctx.fillStyle = palette.elevated
    ctx.beginPath()
    ctx.roundRect(24, 34, chiW, 8, 4)
    ctx.fill()
    ctx.fillStyle = chiReady ? '#facc15' : palette.accent
    ctx.beginPath()
    ctx.roundRect(24, 34, chiW * Math.min(1, chiRef.current / 100), 8, 4)
    ctx.fill()

    if (bannerRef.current) {
      ctx.font = '700 12px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = chiReady ? '#facc15' : isParryRef.current ? palette.error : palette.accent
      ctx.fillText(bannerRef.current, 24, 58)
    }

    // Articulated Cyber-Samurai Fighters
    const leftX = width * 0.33
    const rightX = width * 0.67
    const bob = Math.sin(t * 5.2) * 2.5

    drawSamuraiFighter(
      ctx,
      leftX,
      floorY,
      1,
      palette.accent,
      '#1e293b',
      palette.accent,
      playerAnimRef.current,
      playerHitRef.current,
      bob,
      t
    )
    drawSamuraiFighter(
      ctx,
      rightX,
      floorY,
      -1,
      palette.error,
      '#271722',
      '#fb7185',
      enemyAnimRef.current,
      enemyHitRef.current,
      -bob,
      t
    )

    // Crescent Blade Slash Arcs
    for (const sl of slashesRef.current) {
      const r = sl.large ? 76 : 52
      ctx.save()
      ctx.translate(sl.x, sl.y)
      ctx.scale(sl.facing, 1)
      ctx.strokeStyle = sl.color
      ctx.globalAlpha = Math.max(0, sl.life * 2.4)
      ctx.lineWidth = (sl.large ? 9 : 6) * sl.life + 1
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(0, 0, r, -1.15, 0.95)
      ctx.stroke()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = sl.large ? 3 : 2
      ctx.beginPath()
      ctx.arc(0, 0, r, -0.9, 0.7)
      ctx.stroke()
      ctx.restore()
    }
    ctx.globalAlpha = 1

    // Impact sparks
    for (const s of sparksRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life * 2.2)
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Floating combat damage numbers
    ctx.font = '700 15px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    for (const pop of popupsRef.current) {
      ctx.fillStyle = pop.color
      ctx.globalAlpha = Math.max(0, pop.life * 1.35)
      ctx.fillText(pop.text, pop.x, pop.y)
    }
    ctx.globalAlpha = 1

    // Combat prompt card centered above fighters
    const word = wordRef.current
    if (word) {
      ctx.font = '600 22px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(word).width
      const pw = Math.max(200, tw + 52)
      const px = width / 2 - pw / 2
      const py = height * 0.16
      const parry = isParryRef.current
      const finisher = !parry && chiRef.current >= 100

      ctx.fillStyle = `${palette.surface}f5`
      ctx.strokeStyle = parry ? palette.error : finisher ? '#facc15' : palette.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(px, py, pw, 66, 14)
      ctx.fill()
      ctx.stroke()

      ctx.font = '700 9px "Inter Variable", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = parry ? palette.error : finisher ? '#facc15' : palette.accent
      ctx.fillText(
        parry
          ? 'INCOMING STRIKE — PARRY!'
          : finisher
            ? 'DRAGON FINISHER — 2× DAMAGE!'
            : 'ATTACK COMBO',
        width / 2,
        py + 15
      )

      ctx.font = '600 22px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const typedStr = word.slice(0, typedRef.current)
      const restStr = word.slice(typedRef.current)
      const sx = width / 2 - tw / 2
      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, sx, py + 38)
      ctx.fillStyle = parry ? palette.error : palette.text
      ctx.fillText(restStr, sx + ctx.measureText(typedStr).width, py + 38)

      const ratio = Math.max(0, attackTimerRef.current / Math.max(0.1, attackMaxRef.current))
      ctx.fillStyle = palette.elevated
      ctx.fillRect(px + 16, py + 55, pw - 32, 4)
      ctx.fillStyle = parry || ratio < 0.3 ? palette.error : palette.accent
      ctx.fillRect(px + 16, py + 55, (pw - 32) * ratio, 4)
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'cyber-duel',
    initialLives: 4,
    onReset: () => {
      roundRef.current = 1
      enemyHpRef.current = 100
      enemyMaxHpRef.current = 100
      chiRef.current = 0
      playerAnimRef.current = 0
      enemyAnimRef.current = 0
      enemyHitRef.current = 0
      playerHitRef.current = 0
      bannerRef.current = ''
      sparksRef.current = []
      slashesRef.current = []
      popupsRef.current = []
      wordRef.current = ''
      typedRef.current = 0
      drawFrame()
    },
    onStart: (actions) => loadPrompt(actions, false),
    onTick: (dt, actions) => {
      clockRef.current += dt
      playerAnimRef.current = Math.max(0, playerAnimRef.current - dt * 3.4)
      enemyAnimRef.current = Math.max(0, enemyAnimRef.current - dt * 3.4)
      enemyHitRef.current = Math.max(0, enemyHitRef.current - dt * 4)
      playerHitRef.current = Math.max(0, playerHitRef.current - dt * 4)

      sparksRef.current = sparksRef.current
        .map((s) => ({
          ...s,
          x: s.x + s.vx * dt,
          y: s.y + s.vy * dt,
          vy: s.vy + 220 * dt,
          life: s.life - dt
        }))
        .filter((s) => s.life > 0)

      slashesRef.current = slashesRef.current
        .map((sl) => ({ ...sl, life: sl.life - dt * 2.8 }))
        .filter((sl) => sl.life > 0)

      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 46 * dt, life: p.life - dt }))
        .filter((p) => p.life > 0)

      if (wordRef.current) {
        attackTimerRef.current = Math.max(0, attackTimerRef.current - dt)
        if (attackTimerRef.current <= 0) {
          enemyAnimRef.current = 1
          playerHitRef.current = 1
          chiRef.current = Math.max(0, chiRef.current - 20)
          bannerRef.current = 'HIT TAKEN!'
          const rect = canvasRef.current?.getBoundingClientRect()
          if (rect) {
            const err = readCanvasPalette().error
            spawnSparks(rect.width * 0.36, rect.height * 0.62, err, 18)
            slashesRef.current.push({
              x: rect.width * 0.38,
              y: rect.height * 0.65,
              facing: -1,
              life: 0.45,
              color: err
            })
            popupsRef.current.push({
              x: rect.width * 0.33,
              y: rect.height * 0.55,
              text: '-1 SHIELD',
              life: 0.85,
              color: err
            })
          }
          const ended = actions.loseLife(1)
          if (!ended) loadPrompt(actions, false)
        }
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        drawFrame()
        return
      }

      actions.registerHit()
      typedRef.current += 1

      if (typedRef.current >= current.length) {
        const wasParry = isParryRef.current
        const isFinisher = !wasParry && chiRef.current >= 100
        const baseDmg = wasParry ? 36 : 20 + current.length * 2
        const dmg = isFinisher ? baseDmg * 2 : baseDmg
        actions.completeWord(current, isFinisher ? 40 : wasParry ? 30 : 12)

        if (isFinisher) {
          chiRef.current = 0
          actions.playSfx('powerup')
        } else {
          chiRef.current = Math.min(100, chiRef.current + (wasParry ? 38 : 24))
        }

        playerAnimRef.current = 1
        enemyHitRef.current = 1
        enemyHpRef.current = Math.max(0, enemyHpRef.current - dmg)
        bannerRef.current = isFinisher
          ? `DRAGON FINISHER -${dmg}!`
          : wasParry
            ? `COUNTER PARRY -${dmg}!`
            : `STRIKE -${dmg}!`

        const rect = canvasRef.current?.getBoundingClientRect()
        if (rect) {
          const palette = readCanvasPalette()
          const fxColor = isFinisher ? '#facc15' : palette.accent
          spawnSparks(rect.width * 0.64, rect.height * 0.62, fxColor, isFinisher ? 34 : 22)
          slashesRef.current.push({
            x: rect.width * 0.6,
            y: rect.height * 0.65,
            facing: 1,
            life: 0.5,
            color: fxColor,
            large: isFinisher
          })
          popupsRef.current.push({
            x: rect.width * 0.67,
            y: rect.height * 0.52,
            text: isFinisher ? `FINISHER -${dmg}!` : wasParry ? `PARRY -${dmg}!` : `-${dmg}`,
            life: 0.9,
            color: fxColor
          })
        }

        if (enemyHpRef.current <= 0) {
          const clearedRound = roundRef.current
          roundRef.current += 1
          enemyMaxHpRef.current = 100 + (roundRef.current - 1) * 35
          enemyHpRef.current = enemyMaxHpRef.current
          bannerRef.current = `KO! ROUND ${roundRef.current}`
          actions.playSfx('bossko')
          if (clearedRound % 2 === 0) {
            actions.gainLife(1, `Round ${clearedRound} KO · +1 Shield`)
          }
          loadPrompt(actions, false)
        } else {
          const nextParry = !wasParry && Math.random() < 0.38
          loadPrompt(actions, nextParry)
        }
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Type attack words to slash · type red parry words quickly to counter-strike"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
