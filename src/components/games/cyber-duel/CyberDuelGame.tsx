/**
 * Shadow Duel — Animated Canvas 2D martial-arts fighting game.
 * Two articulated fighters clash in a dojo arena. Typing attack words launches
 * animated dashes, punches, and kicks; when the rival telegraphs a red strike,
 * typing the parry word blocks and counters for heavy damage.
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
  color: string
}

const OPPONENTS = ['Kuro', 'Vex', 'Ronin', 'Kaze', 'Titan', 'Shogun']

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
  const playerAnimRef = useRef(0) // >0 = striking forward
  const enemyAnimRef = useRef(0) // >0 = striking left
  const enemyHitRef = useRef(0)
  const playerHitRef = useRef(0)
  const bannerRef = useRef('')
  const sparksRef = useRef<HitSpark[]>([])
  const clockRef = useRef(0)

  const spawnSparks = useCallback((x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2
      const s = 70 + Math.random() * 140
      sparksRef.current.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4, color })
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

  const drawFighter = (
    ctx: CanvasRenderingContext2D,
    x: number,
    floorY: number,
    facing: 1 | -1,
    color: string,
    strike: number,
    recoil: number,
    bob: number
  ) => {
    ctx.save()
    const lunge = strike * 48 * facing
    const knock = recoil * -22 * facing
    ctx.translate(x + lunge + knock, floorY + bob)
    ctx.scale(facing, 1)

    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'

    // Head + headband trail
    ctx.beginPath()
    ctx.arc(0, -76, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(-10, -78)
    ctx.lineTo(-26, -72 + Math.sin(clockRef.current * 8) * 3)
    ctx.stroke()

    // Torso
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.moveTo(0, -64)
    ctx.lineTo(strike > 0.2 ? 10 : 0, -28)
    ctx.stroke()

    // Legs (combat stance or flying kick)
    ctx.beginPath()
    ctx.moveTo(strike > 0.2 ? 10 : 0, -28)
    ctx.lineTo(-16, 0)
    ctx.moveTo(strike > 0.2 ? 10 : 0, -28)
    if (strike > 0.4) {
      ctx.lineTo(36, -34) // High kick!
    } else {
      ctx.lineTo(18, 0)
    }
    ctx.stroke()

    // Arms (punch or guard)
    ctx.beginPath()
    ctx.moveTo(2, -54)
    if (strike > 0.1) {
      ctx.lineTo(42, -52) // Full punch extension
    } else {
      ctx.lineTo(20, -46)
    }
    ctx.moveTo(0, -54)
    ctx.lineTo(-14, -40)
    ctx.stroke()

    ctx.restore()
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const floorY = height * 0.78
    const t = clockRef.current

    ctx.clearRect(0, 0, width, height)

    // Dojo horizon & floor
    ctx.fillStyle = `${palette.elevated}55`
    ctx.fillRect(0, floorY, width, height - floorY)
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, floorY)
    ctx.lineTo(width, floorY)
    ctx.stroke()

    // Top Fighter HP Bar (Opponent)
    const oppName = OPPONENTS[(roundRef.current - 1) % OPPONENTS.length]
    const barW = Math.min(280, width * 0.4)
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

    // Player label
    ctx.textAlign = 'left'
    ctx.fillStyle = palette.accent
    ctx.fillText('YOU · STRIKER', 24, 26)
    if (bannerRef.current) {
      ctx.font = '700 13px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = isParryRef.current ? palette.error : palette.accent
      ctx.fillText(bannerRef.current, 24, 46)
    }

    // Fighters
    const leftX = width * 0.34
    const rightX = width * 0.66
    const bob = Math.sin(t * 5) * 2.5

    drawFighter(
      ctx,
      leftX,
      floorY,
      1,
      palette.accent,
      playerAnimRef.current,
      playerHitRef.current,
      bob
    )
    drawFighter(
      ctx,
      rightX,
      floorY,
      -1,
      palette.error,
      enemyAnimRef.current,
      enemyHitRef.current,
      -bob
    )

    // Impact sparks
    for (const s of sparksRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life * 2.5)
      ctx.beginPath()
      ctx.arc(s.x, s.y, 3, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Combat prompt card centered above fighters
    const word = wordRef.current
    if (word) {
      ctx.font = '600 22px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(word).width
      const pw = Math.max(190, tw + 48)
      const px = width / 2 - pw / 2
      const py = height * 0.2
      const parry = isParryRef.current

      ctx.fillStyle = `${palette.surface}f5`
      ctx.strokeStyle = parry ? palette.error : palette.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(px, py, pw, 64, 14)
      ctx.fill()
      ctx.stroke()

      ctx.font = '700 9px "Inter Variable", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = parry ? palette.error : palette.accent
      ctx.fillText(parry ? 'INCOMING STRIKE — PARRY!' : 'ATTACK COMBO', width / 2, py + 15)

      ctx.font = '600 22px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const typedStr = word.slice(0, typedRef.current)
      const restStr = word.slice(typedRef.current)
      const sx = width / 2 - tw / 2
      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, sx, py + 37)
      ctx.fillStyle = parry ? palette.error : palette.text
      ctx.fillText(restStr, sx + ctx.measureText(typedStr).width, py + 37)

      const ratio = Math.max(0, attackTimerRef.current / Math.max(0.1, attackMaxRef.current))
      ctx.fillStyle = palette.elevated
      ctx.fillRect(px + 16, py + 53, pw - 32, 4)
      ctx.fillStyle = parry || ratio < 0.3 ? palette.error : palette.accent
      ctx.fillRect(px + 16, py + 53, (pw - 32) * ratio, 4)
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'cyber-duel',
    initialLives: 4,
    onReset: () => {
      roundRef.current = 1
      enemyHpRef.current = 100
      enemyMaxHpRef.current = 100
      playerAnimRef.current = 0
      enemyAnimRef.current = 0
      enemyHitRef.current = 0
      playerHitRef.current = 0
      bannerRef.current = ''
      sparksRef.current = []
      wordRef.current = ''
      typedRef.current = 0
      drawFrame()
    },
    onStart: (actions) => loadPrompt(actions, false),
    onTick: (dt, actions) => {
      clockRef.current += dt
      playerAnimRef.current = Math.max(0, playerAnimRef.current - dt * 3.5)
      enemyAnimRef.current = Math.max(0, enemyAnimRef.current - dt * 3.5)
      enemyHitRef.current = Math.max(0, enemyHitRef.current - dt * 4)
      playerHitRef.current = Math.max(0, playerHitRef.current - dt * 4)

      sparksRef.current = sparksRef.current
        .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
        .filter((s) => s.life > 0)

      if (wordRef.current) {
        attackTimerRef.current = Math.max(0, attackTimerRef.current - dt)
        if (attackTimerRef.current <= 0) {
          enemyAnimRef.current = 1
          playerHitRef.current = 1
          bannerRef.current = 'HIT TAKEN!'
          const rect = canvasRef.current?.getBoundingClientRect()
          if (rect) spawnSparks(rect.width * 0.36, rect.height * 0.62, readCanvasPalette().error)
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
        const dmg = wasParry ? 34 : 20 + current.length * 2
        actions.completeWord(current, wasParry ? 30 : 12)

        playerAnimRef.current = 1
        enemyHitRef.current = 1
        enemyHpRef.current = Math.max(0, enemyHpRef.current - dmg)
        bannerRef.current = wasParry ? `COUNTER PARRY -${dmg}!` : `STRIKE -${dmg}!`

        const rect = canvasRef.current?.getBoundingClientRect()
        if (rect) spawnSparks(rect.width * 0.64, rect.height * 0.62, readCanvasPalette().accent, 18)

        if (enemyHpRef.current <= 0) {
          roundRef.current += 1
          enemyMaxHpRef.current = 100 + (roundRef.current - 1) * 35
          enemyHpRef.current = enemyMaxHpRef.current
          bannerRef.current = `KO! ROUND ${roundRef.current}`
          loadPrompt(actions, false)
        } else {
          // Every ~3rd exchange triggers an enemy parry telegraph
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
      footerHint="Type attack words to strike · type red parry words quickly to counter-hit"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
