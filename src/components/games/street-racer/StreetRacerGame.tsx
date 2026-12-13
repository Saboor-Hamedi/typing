/**
 * Turbo Racer — Smooth-paced animated Canvas 2D highway car racing game.
 * Players type clean, readable short lines (phrases) to maintain a steady,
 * fluid cruising pace and glide past rival sports cars without jerky jumps.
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
  relY: number
  speed: number
  color: string
}

const RIVAL_COLORS = ['#dc2626', '#2563eb', '#d97706']

const RACING_LINES = [
  'hold the clean line',
  'steady hands win laps',
  'smooth pace beats rush',
  'eyes ahead on apex',
  'shift clean into gear',
  'keep your rhythm calm',
  'glide past the pack',
  'focus through the bend',
  'light touch on throttle',
  'stay cool under speed',
  'flow down the straight',
  'carve the open lane',
  'draft behind the leader',
  'clean exit out wide',
  'build momentum each lap',
  'track stays clear ahead'
]

export default function StreetRacerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('street-racer')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lineRef = useRef('')
  const typedRef = useRef(0)
  const speedRef = useRef(135)
  const targetSpeedRef = useRef(135)
  const roadOffsetRef = useRef(0)
  const playerLaneRef = useRef(1)
  const playerXRef = useRef(0.5)
  const distanceRef = useRef(0)
  const paceTimerRef = useRef(8)
  const paceMaxRef = useRef(8)
  const rivalsRef = useRef<RivalCar[]>([])
  const lineCursorRef = useRef(0)

  const spawnRivals = useCallback(() => {
    rivalsRef.current = [
      { id: 1, lane: 0, relY: -130, speed: 124, color: RIVAL_COLORS[0] },
      { id: 2, lane: 2, relY: -260, speed: 130, color: RIVAL_COLORS[1] },
      { id: 3, lane: 1, relY: -390, speed: 136, color: RIVAL_COLORS[2] }
    ]
  }, [])

  const loadLine = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    let nextLine: string

    if (lineCursorRef.current < RACING_LINES.length) {
      nextLine = RACING_LINES[lineCursorRef.current]
      lineCursorRef.current += 1
    } else {
      // Compose endless clean 3-word short lines from the offline word pool
      const w1 = actions.nextWord({ minLength: 3, maxLength: 6 })
      const w2 = actions.nextWord({ minLength: 3, maxLength: 6, excludeWords: [w1] })
      const w3 = actions.nextWord({ minLength: 3, maxLength: 7, excludeWords: [w1, w2] })
      nextLine = `${w1} ${w2} ${w3}`
    }

    const duration = Math.max(4.8, 9.2 - (level - 1) * 0.32) + Math.max(0, nextLine.length - 18) * 0.16
    lineRef.current = nextLine
    typedRef.current = 0
    paceTimerRef.current = duration
    paceMaxRef.current = duration
  }, [])

  const drawCar = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    bodyColor: string,
    isPlayer: boolean
  ) => {
    ctx.save()
    ctx.translate(x, y)

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)'
    ctx.beginPath()
    ctx.roundRect(-15, -18, 30, 44, 8)
    ctx.fill()

    // Wheels
    ctx.fillStyle = '#18181b'
    ctx.fillRect(-17, -15, 5, 11)
    ctx.fillRect(12, -15, 5, 11)
    ctx.fillRect(-17, 6, 5, 11)
    ctx.fillRect(12, 6, 5, 11)

    // Chassis
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.roundRect(-14, -22, 28, 44, 7)
    ctx.fill()

    // Cabin glass
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
    ctx.beginPath()
    ctx.roundRect(-10, -9, 20, 17, 4)
    ctx.fill()

    // Headlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
    ctx.fillRect(-10, -21, 5, 2.5)
    ctx.fillRect(5, -21, 5, 2.5)

    if (isPlayer) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)'
      ctx.fillRect(-2, -22, 4, 44)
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

    const roadW = Math.min(380, width * 0.52)
    const roadLeft = (width - roadW) / 2
    const laneW = roadW / 3
    const playerY = height * 0.68

    // Subtle full-bleed background
    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, width, height)

    // Steady roadside mileposts
    ctx.fillStyle = palette.line
    for (let y = (roadOffsetRef.current % 64) - 64; y < height + 64; y += 64) {
      ctx.fillRect(roadLeft - 26, y, 8, 16)
      ctx.fillRect(roadLeft + roadW + 18, y, 8, 16)
    }

    // Highway asphalt
    ctx.fillStyle = palette.surface
    ctx.fillRect(roadLeft, 0, roadW, height)

    // Clean curb edges
    ctx.fillStyle = palette.accent
    ctx.globalAlpha = 0.35
    ctx.fillRect(roadLeft, 0, 2.5, height)
    ctx.fillRect(roadLeft + roadW - 2.5, 0, 2.5, height)
    ctx.globalAlpha = 1

    // Smoothly scrolling dashed lane lines
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 2
    ctx.setLineDash([24, 28])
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
        drawCar(ctx, rx, ry, rival.color, false)
      }
    }

    // Player car gliding smoothly
    const px = roadLeft + playerXRef.current * roadW
    drawCar(ctx, px, playerY, palette.accent, true)

    // Minimal telemetry (left & right)
    ctx.font = '600 20px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.accent
    ctx.textAlign = 'left'
    ctx.fillText(`${Math.round(speedRef.current)}`, 26, 40)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText('KM/H · STEADY PACE', 26, 56)

    ctx.textAlign = 'right'
    ctx.font = '600 16px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.text
    ctx.fillText(`${(distanceRef.current / 1000).toFixed(2)} km`, width - 26, 40)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText('DISTANCE', width - 26, 56)

    // Clean short-line prompt docked smoothly at bottom center
    const line = lineRef.current
    if (line) {
      ctx.textAlign = 'left'
      ctx.font = '500 20px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(line).width
      const boxW = Math.min(width - 40, Math.max(320, tw + 56))
      const bx = width / 2 - boxW / 2
      const by = height - 84

      ctx.fillStyle = palette.surface
      ctx.strokeStyle = palette.line
      ctx.lineWidth = 1.25
      ctx.beginPath()
      ctx.roundRect(bx, by, boxW, 60, 14)
      ctx.fill()
      ctx.stroke()

      const typedStr = line.slice(0, typedRef.current)
      const currentChar = line[typedRef.current] ?? ''
      const restStr = line.slice(typedRef.current + 1)
      const startX = width / 2 - tw / 2
      const textY = by + 25

      ctx.textBaseline = 'middle'
      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, startX, textY)

      const curX = startX + ctx.measureText(typedStr).width
      ctx.fillStyle = palette.text
      ctx.fillText(currentChar, curX, textY)
      if (currentChar) {
        const cw = Math.max(8, ctx.measureText(currentChar).width)
        ctx.fillStyle = palette.accent
        ctx.fillRect(curX, textY + 12, cw, 2)
      }

      ctx.fillStyle = palette.sub
      ctx.fillText(restStr, curX + ctx.measureText(currentChar).width, textY)

      // Smooth pace bar
      const ratio = Math.max(0, paceTimerRef.current / Math.max(0.1, paceMaxRef.current))
      ctx.fillStyle = palette.elevated
      ctx.fillRect(bx + 18, by + 48, boxW - 36, 3.5)
      ctx.fillStyle = ratio < 0.25 ? palette.error : palette.accent
      ctx.fillRect(bx + 18, by + 48, (boxW - 36) * ratio, 3.5)
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'street-racer',
    initialLives: 3,
    onReset: () => {
      lineRef.current = ''
      typedRef.current = 0
      speedRef.current = 135
      targetSpeedRef.current = 135
      roadOffsetRef.current = 0
      distanceRef.current = 0
      playerLaneRef.current = 1
      playerXRef.current = 0.5
      lineCursorRef.current = 0
      spawnRivals()
      drawFrame()
    },
    onStart: (actions) => {
      spawnRivals()
      loadLine(actions)
    },
    onTick: (dt, actions) => {
      const level = actions.getMetrics().level
      const liveWpm = actions.getMetrics().wpm
      // Smooth, steady pace derived gently from wave + live WPM (no sudden jumps)
      const desired = Math.min(240, 128 + (level - 1) * 8 + Math.min(75, liveWpm * 0.65))
      targetSpeedRef.current = desired
      speedRef.current += (targetSpeedRef.current - speedRef.current) * Math.min(1, dt * 1.8)

      roadOffsetRef.current += speedRef.current * dt * 1.9
      distanceRef.current += speedRef.current * dt * 0.42

      // Gentle lane weave around slower traffic
      const ahead = rivalsRef.current.find(
        (r) => r.lane === playerLaneRef.current && r.relY < 0 && r.relY > -140
      )
      if (ahead) {
        const open = ([0, 1, 2] as const).find(
          (l) =>
            l !== playerLaneRef.current &&
            rivalsRef.current.every((r) => r.lane !== l || Math.abs(r.relY) > 100)
        )
        if (open !== undefined) playerLaneRef.current = open
      }
      const targetX = (playerLaneRef.current + 0.5) / 3
      playerXRef.current += (targetX - playerXRef.current) * Math.min(1, dt * 4.5)

      for (const rival of rivalsRef.current) {
        rival.relY += (speedRef.current - rival.speed) * dt * 1.15
        if (rival.relY > 280) {
          rival.relY = -300 - Math.random() * 140
          rival.lane = Math.floor(Math.random() * 3) as 0 | 1 | 2
          rival.speed = Math.max(105, speedRef.current - 12 - Math.random() * 16)
        } else if (rival.relY < -460) {
          rival.relY = -200
        }
      }

      if (lineRef.current) {
        paceTimerRef.current = Math.max(0, paceTimerRef.current - dt)
        if (paceTimerRef.current <= 0) {
          const ended = actions.loseLife(1)
          if (!ended) loadLine(actions)
        }
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const current = lineRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        drawFrame()
        return
      }

      actions.registerHit()
      typedRef.current += 1

      if (typedRef.current >= current.length) {
        const bonus = Math.round((paceTimerRef.current / Math.max(0.1, paceMaxRef.current)) * 30)
        actions.completeWord(current, bonus)
        loadLine(actions)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Type clean short lines at a smooth, steady pace to glide past rival racers"
    >
      <canvas ref={canvasRef} className="h-full w-full flex-1" />
    </GameShell>
  )
}
