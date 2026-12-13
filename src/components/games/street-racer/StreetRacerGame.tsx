/**
 * Turbo Racer — Animated Canvas 2D highway car racing game.
 * Typing words fires nitro exhaust flames, boosts your speed (km/h), and lets
 * you overtake rival cars on a scrolling 3-lane highway. Falling behind the
 * pace threshold costs a life.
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

interface RivalCar {
  id: number
  lane: 0 | 1 | 2
  /** Vertical offset relative to player (negative = ahead, positive = behind). */
  relY: number
  speed: number
  color: string
}

interface ExhaustSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
}

const RIVAL_COLORS = ['#fb7185', '#38bdf8', '#fb923c']

export default function StreetRacerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('street-racer')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wordRef = useRef('')
  const typedRef = useRef(0)
  const speedRef = useRef(120)
  const nitroRef = useRef(0)
  const roadOffsetRef = useRef(0)
  const playerLaneRef = useRef(1)
  const playerXRef = useRef(0.5)
  const distanceRef = useRef(0)
  const paceTimerRef = useRef(5)
  const paceMaxRef = useRef(5)
  const rivalsRef = useRef<RivalCar[]>([])
  const sparksRef = useRef<ExhaustSpark[]>([])

  const spawnRivals = useCallback(() => {
    rivalsRef.current = [
      { id: 1, lane: 0, relY: -120, speed: 128, color: RIVAL_COLORS[0] },
      { id: 2, lane: 2, relY: -220, speed: 136, color: RIVAL_COLORS[1] },
      { id: 3, lane: 1, relY: -330, speed: 145, color: RIVAL_COLORS[2] }
    ]
  }, [])

  const loadWord = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = Math.max(2.2, 4.6 - (level - 1) * 0.22) + Math.max(0, next.length - 4) * 0.2
    wordRef.current = next
    typedRef.current = 0
    paceTimerRef.current = duration
    paceMaxRef.current = duration
  }, [])

  const drawCar = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    bodyColor: string,
    accentColor: string,
    isPlayer: boolean,
    nitro: number
  ) => {
    ctx.save()
    ctx.translate(x, y)

    // Exhaust flame on nitro boost
    if (isPlayer && nitro > 0) {
      const flameLen = 14 + nitro * 22 + Math.random() * 6
      ctx.fillStyle = accentColor
      ctx.beginPath()
      ctx.moveTo(-8, 22)
      ctx.lineTo(0, 22 + flameLen)
      ctx.lineTo(8, 22)
      ctx.closePath()
      ctx.fill()
    }

    // Wheels
    ctx.fillStyle = '#090a0d'
    ctx.fillRect(-17, -15, 5, 11)
    ctx.fillRect(12, -15, 5, 11)
    ctx.fillRect(-17, 6, 5, 11)
    ctx.fillRect(12, 6, 5, 11)

    // Chassis
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.roundRect(-14, -22, 28, 44, 7)
    ctx.fill()

    // Windshield & roof
    ctx.fillStyle = '#0b0e14cc'
    ctx.beginPath()
    ctx.roundRect(-10, -10, 20, 18, 4)
    ctx.fill()

    // Headlights
    ctx.fillStyle = '#ffffffcc'
    ctx.fillRect(-10, -21, 5, 3)
    ctx.fillRect(5, -21, 5, 3)

    // Player stripe
    if (isPlayer) {
      ctx.fillStyle = '#00000044'
      ctx.fillRect(-2.5, -22, 5, 44)
    }
    ctx.restore()
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    ctx.clearRect(0, 0, width, height)

    // Road geometry (centered 3-lane highway)
    const roadW = Math.min(340, width * 0.56)
    const roadLeft = (width - roadW) / 2
    const laneW = roadW / 3
    const playerY = height * 0.72

    // Shoulder / roadside backdrop
    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, width, height)

    // Scrolling roadside speed markers
    ctx.fillStyle = palette.line
    for (let y = (roadOffsetRef.current % 48) - 48; y < height + 48; y += 48) {
      ctx.fillRect(roadLeft - 24, y, 10, 20)
      ctx.fillRect(roadLeft + roadW + 14, y, 10, 20)
    }

    // Asphalt surface
    ctx.fillStyle = palette.surface
    ctx.fillRect(roadLeft, 0, roadW, height)

    // Road edge curbs
    ctx.fillStyle = palette.accent
    ctx.globalAlpha = 0.45
    ctx.fillRect(roadLeft, 0, 3, height)
    ctx.fillRect(roadLeft + roadW - 3, 0, 3, height)
    ctx.globalAlpha = 1

    // Dashed lane dividers
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 2
    ctx.setLineDash([22, 22])
    ctx.lineDashOffset = -roadOffsetRef.current
    for (let i = 1; i < 3; i += 1) {
      const lx = roadLeft + laneW * i
      ctx.beginPath()
      ctx.moveTo(lx, 0)
      ctx.lineTo(lx, height)
      ctx.stroke()
    }
    ctx.setLineDash([])

    // Rival cars
    for (const rival of rivalsRef.current) {
      const rx = roadLeft + laneW * (rival.lane + 0.5)
      const ry = playerY + rival.relY
      if (ry > -50 && ry < height + 50) {
        drawCar(ctx, rx, ry, rival.color, palette.accent, false, 0)
      }
    }

    // Exhaust sparks
    for (const s of sparksRef.current) {
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = Math.max(0, s.life * 2)
      ctx.beginPath()
      ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Player sports car
    const px = roadLeft + playerXRef.current * roadW
    drawCar(ctx, px, playerY, palette.accent, palette.accent, true, nitroRef.current)

    // Speedometer & distance HUD on canvas sides
    ctx.font = '700 22px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.accent
    ctx.textAlign = 'left'
    ctx.fillText(`${Math.round(speedRef.current)}`, 24, 42)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText('KM/H', 24, 58)

    ctx.textAlign = 'right'
    ctx.font = '700 16px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.text
    ctx.fillText(`${(distanceRef.current / 1000).toFixed(2)} km`, width - 24, 42)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText('DISTANCE', width - 24, 58)

    // Active word prompt card at top center
    const word = wordRef.current
    if (word) {
      ctx.textAlign = 'left'
      ctx.font = '600 22px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(word).width
      const boxW = Math.max(170, tw + 44)
      const bx = width / 2 - boxW / 2
      const by = 22

      ctx.fillStyle = `${palette.surface}f2`
      ctx.strokeStyle = nitroRef.current > 0.2 ? palette.accent : palette.line
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.roundRect(bx, by, boxW, 56, 14)
      ctx.fill()
      ctx.stroke()

      const typedStr = word.slice(0, typedRef.current)
      const restStr = word.slice(typedRef.current)
      const sx = width / 2 - tw / 2
      ctx.textBaseline = 'middle'
      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, sx, by + 25)
      ctx.fillStyle = palette.text
      ctx.fillText(restStr, sx + ctx.measureText(typedStr).width, by + 25)

      // Pace timer bar inside prompt
      const ratio = Math.max(0, paceTimerRef.current / Math.max(0.1, paceMaxRef.current))
      ctx.fillStyle = palette.elevated
      ctx.fillRect(bx + 14, by + 44, boxW - 28, 4)
      ctx.fillStyle = ratio < 0.3 ? palette.error : palette.accent
      ctx.fillRect(bx + 14, by + 44, (boxW - 28) * ratio, 4)
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'street-racer',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      speedRef.current = 120
      nitroRef.current = 0
      roadOffsetRef.current = 0
      distanceRef.current = 0
      playerLaneRef.current = 1
      playerXRef.current = 0.5
      sparksRef.current = []
      spawnRivals()
      drawFrame()
    },
    onStart: (actions) => {
      spawnRivals()
      loadWord(actions)
    },
    onTick: (dt, actions) => {
      const level = actions.getMetrics().level
      const baseCruise = 115 + (level - 1) * 12

      // Decay nitro & smoothly ease speed back toward cruise
      nitroRef.current = Math.max(0, nitroRef.current - dt * 1.4)
      const targetSpeed = baseCruise + nitroRef.current * 140
      speedRef.current += (targetSpeed - speedRef.current) * Math.min(1, dt * 6)

      roadOffsetRef.current += speedRef.current * dt * 2.4
      distanceRef.current += speedRef.current * dt * 0.45

      // Smoothly steer player car away from close rivals in same lane
      const aheadSameLane = rivalsRef.current.find(
        (r) => r.lane === playerLaneRef.current && r.relY < 0 && r.relY > -130
      )
      if (aheadSameLane) {
        const alt = ([0, 1, 2] as const).find((l) => l !== playerLaneRef.current)
        if (alt !== undefined) playerLaneRef.current = alt
      }
      const targetX = (playerLaneRef.current + 0.5) / 3
      playerXRef.current += (targetX - playerXRef.current) * Math.min(1, dt * 8)

      // Move rivals relative to player speed
      for (const rival of rivalsRef.current) {
        rival.relY += (speedRef.current - rival.speed) * dt * 1.5
        if (rival.relY > 260) {
          rival.relY = -280 - Math.random() * 160
          rival.lane = Math.floor(Math.random() * 3) as 0 | 1 | 2
          rival.speed = baseCruise + 8 + Math.random() * 30
        } else if (rival.relY < -440) {
          rival.relY = -180
        }
      }

      // Emit exhaust sparks during nitro
      if (nitroRef.current > 0.15 && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect()
        const roadW = Math.min(340, rect.width * 0.56)
        const px = (rect.width - roadW) / 2 + playerXRef.current * roadW
        sparksRef.current.push({
          x: px + (Math.random() - 0.5) * 10,
          y: rect.height * 0.72 + 24,
          vx: (Math.random() - 0.5) * 35,
          vy: 140 + Math.random() * 80,
          life: 0.35
        })
      }

      sparksRef.current = sparksRef.current
        .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
        .filter((s) => s.life > 0)

      // Pace timer check
      if (wordRef.current) {
        paceTimerRef.current = Math.max(0, paceTimerRef.current - dt)
        if (paceTimerRef.current <= 0) {
          speedRef.current = Math.max(70, speedRef.current - 55)
          const ended = actions.loseLife(1)
          if (!ended) loadWord(actions)
        }
      }

      drawFrame()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        speedRef.current = Math.max(80, speedRef.current - 18)
        drawFrame()
        return
      }

      actions.registerHit()
      typedRef.current += 1
      nitroRef.current = Math.min(1, nitroRef.current + 0.18)

      if (typedRef.current >= current.length) {
        nitroRef.current = 1
        const bonus = Math.round((paceTimerRef.current / Math.max(0.1, paceMaxRef.current)) * 28)
        actions.completeWord(current, bonus)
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
      footerHint="Type fast to fire nitro flames and overtake rival cars on the highway"
    >
      <canvas ref={canvasRef} className="h-full w-full flex-1" />
    </GameShell>
  )
}
