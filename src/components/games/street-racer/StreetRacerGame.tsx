/**
 * Turbo Racer — Smooth-paced animated Canvas 2D highway car racing game.
 * Features live race standings (1st-4th), strict non-overlapping lane
 * overtaking, detailed sculpted sports cars with steering tilt, and clean
 * short phrases typed at one steady, fluid cruising pace.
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
  name: string
  lane: 0 | 1 | 2
  /** World track distance in meters (higher = further ahead). */
  z: number
  speed: number
  color: string
}

const RIVAL_PRESETS = [
  { id: 1, name: 'APEX', lane: 0 as const, color: '#dc2626', lead: 90, baseSpeed: 130 },
  { id: 2, name: 'VOLT', lane: 2 as const, color: '#2563eb', lead: 185, baseSpeed: 136 },
  { id: 3, name: 'NOVA', lane: 1 as const, color: '#d97706', lead: 290, baseSpeed: 142 }
]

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

function ordinal(pos: number): string {
  if (pos === 1) return '1ST'
  if (pos === 2) return '2ND'
  if (pos === 3) return '3RD'
  return `${pos}TH`
}

export default function StreetRacerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('street-racer')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lineRef = useRef('')
  const typedRef = useRef(0)
  const speedRef = useRef(135)
  const roadOffsetRef = useRef(0)
  const playerLaneRef = useRef<0 | 1 | 2>(1)
  const playerXRef = useRef(0.5)
  const steerTiltRef = useRef(0)
  const playerZRef = useRef(0)
  const paceTimerRef = useRef(8)
  const paceMaxRef = useRef(8)
  const rivalsRef = useRef<RivalCar[]>([])
  const lineCursorRef = useRef(0)

  const spawnRivals = useCallback(() => {
    rivalsRef.current = RIVAL_PRESETS.map((r) => ({
      id: r.id,
      name: r.name,
      lane: r.lane,
      z: r.lead,
      speed: r.baseSpeed,
      color: r.color
    }))
  }, [])

  const loadLine = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    let nextLine: string

    if (lineCursorRef.current < RACING_LINES.length) {
      nextLine = RACING_LINES[lineCursorRef.current]
      lineCursorRef.current += 1
    } else {
      const w1 = actions.nextWord({ minLength: 3, maxLength: 6 })
      const w2 = actions.nextWord({ minLength: 3, maxLength: 6, excludeWords: [w1] })
      const w3 = actions.nextWord({ minLength: 3, maxLength: 7, excludeWords: [w1, w2] })
      nextLine = `${w1} ${w2} ${w3}`
    }

    const duration =
      Math.max(4.8, 9.2 - (level - 1) * 0.3) + Math.max(0, nextLine.length - 18) * 0.16
    lineRef.current = nextLine
    typedRef.current = 0
    paceTimerRef.current = duration
    paceMaxRef.current = duration
  }, [])

  const drawSportsCar = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    bodyColor: string,
    isPlayer: boolean,
    tilt: number,
    tag?: string
  ) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt)

    // Ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)'
    ctx.beginPath()
    ctx.roundRect(-17, -22, 34, 52, 10)
    ctx.fill()

    // Tires
    ctx.fillStyle = '#111318'
    ctx.fillRect(-19, -18, 5, 13)
    ctx.fillRect(14, -18, 5, 13)
    ctx.fillRect(-19, 8, 5, 13)
    ctx.fillRect(14, 8, 5, 13)

    // Sculpted aerodynamic body
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.moveTo(-12, -26)
    ctx.quadraticCurveTo(0, -31, 12, -26)
    ctx.lineTo(15, -10)
    ctx.lineTo(15, 21)
    ctx.quadraticCurveTo(15, 26, 10, 26)
    ctx.lineTo(-10, 26)
    ctx.quadraticCurveTo(-15, 26, -15, 21)
    ctx.lineTo(-15, -10)
    ctx.closePath()
    ctx.fill()

    // Center racing stripe
    ctx.fillStyle = isPlayer ? 'rgba(255, 255, 255, 0.28)' : 'rgba(0, 0, 0, 0.18)'
    ctx.fillRect(-2.5, -26, 5, 50)

    // Windshield & cockpit canopy
    ctx.fillStyle = 'rgba(12, 18, 30, 0.82)'
    ctx.beginPath()
    ctx.roundRect(-10, -11, 20, 20, 5)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'
    ctx.fillRect(-7, -9, 14, 4)

    // Side mirrors
    ctx.fillStyle = bodyColor
    ctx.fillRect(-18, -7, 4, 3)
    ctx.fillRect(14, -7, 4, 3)

    // Rear spoiler wing
    ctx.fillStyle = '#18181b'
    ctx.fillRect(-15, 21, 30, 4)

    // Headlights & glowing taillights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.fillRect(-10, -25, 5, 2.5)
    ctx.fillRect(5, -25, 5, 2.5)
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(-11, 24, 6, 2)
    ctx.fillRect(5, 24, 6, 2)

    ctx.restore()

    if (tag) {
      ctx.font = '700 9px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = bodyColor
      ctx.fillText(tag, x, y - 34)
    }
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    ctx.clearRect(0, 0, width, height)

    const roadW = Math.min(400, width * 0.5)
    const roadLeft = (width - roadW) / 2
    const laneW = roadW / 3
    const playerY = height * 0.66

    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, width, height)

    // Roadside markers
    ctx.fillStyle = palette.line
    for (let y = (roadOffsetRef.current % 64) - 64; y < height + 64; y += 64) {
      ctx.fillRect(roadLeft - 24, y, 7, 16)
      ctx.fillRect(roadLeft + roadW + 17, y, 7, 16)
    }

    // Asphalt highway
    ctx.fillStyle = palette.surface
    ctx.fillRect(roadLeft, 0, roadW, height)
    ctx.fillStyle = palette.accent
    ctx.globalAlpha = 0.35
    ctx.fillRect(roadLeft, 0, 2.5, height)
    ctx.fillRect(roadLeft + roadW - 2.5, 0, 2.5, height)
    ctx.globalAlpha = 1

    // Smooth dashed lane dividers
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

    // Draw rivals using real world-distance offset (never overlaps player)
    const pxPerMeter = 2.4
    for (const rival of rivalsRef.current) {
      const rx = roadLeft + laneW * (rival.lane + 0.5)
      const ry = playerY - (rival.z - playerZRef.current) * pxPerMeter
      if (ry > -60 && ry < height + 60) {
        drawSportsCar(ctx, rx, ry, rival.color, false, 0, rival.name)
      }
    }

    // Draw player sports car
    const px = roadLeft + playerXRef.current * roadW
    drawSportsCar(ctx, px, playerY, palette.accent, true, steerTiltRef.current, 'YOU')

    // Compute live race standings (1st - 4th)
    const standings = [
      { name: 'YOU', z: playerZRef.current, isPlayer: true, color: palette.accent },
      ...rivalsRef.current.map((r) => ({ name: r.name, z: r.z, isPlayer: false, color: r.color }))
    ].sort((a, b) => b.z - a.z)
    const rank = standings.findIndex((s) => s.isPlayer) + 1

    // Left HUD: Big Position Badge + Smooth Speed
    ctx.textAlign = 'left'
    ctx.font = '700 28px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = rank === 1 ? palette.accent : palette.text
    ctx.fillText(ordinal(rank), 24, 42)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText(`POSITION (${rank} OF 4)`, 24, 58)

    ctx.font = '600 16px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.accent
    ctx.fillText(`${Math.round(speedRef.current)} km/h`, 24, 86)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText(`${(playerZRef.current / 1000).toFixed(2)} km`, 24, 102)

    // Right HUD: Live Standings Board
    ctx.textAlign = 'right'
    ctx.font = '700 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText('STANDINGS', width - 24, 30)
    standings.forEach((entry, idx) => {
      const sy = 50 + idx * 20
      const gap = Math.round(entry.z - playerZRef.current)
      const gapText = entry.isPlayer ? '—' : gap >= 0 ? `+${gap}m` : `${gap}m`
      ctx.font = entry.isPlayer
        ? '700 11px "JetBrains Mono Variable", monospace'
        : '500 11px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = entry.isPlayer ? palette.accent : palette.sub
      ctx.fillText(`${idx + 1}. ${entry.name}  ${gapText}`, width - 24, sy)
    })

    // Bottom short-line typing prompt
    const line = lineRef.current
    if (line) {
      ctx.textAlign = 'left'
      ctx.font = '500 20px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(line).width
      const boxW = Math.min(width - 40, Math.max(320, tw + 56))
      const bx = width / 2 - boxW / 2
      const by = height - 80

      ctx.fillStyle = palette.surface
      ctx.strokeStyle = palette.line
      ctx.lineWidth = 1.25
      ctx.beginPath()
      ctx.roundRect(bx, by, boxW, 58, 14)
      ctx.fill()
      ctx.stroke()

      const typedStr = line.slice(0, typedRef.current)
      const currentChar = line[typedRef.current] ?? ''
      const restStr = line.slice(typedRef.current + 1)
      const startX = width / 2 - tw / 2
      const textY = by + 24

      ctx.textBaseline = 'middle'
      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, startX, textY)

      const curX = startX + ctx.measureText(typedStr).width
      ctx.fillStyle = palette.text
      ctx.fillText(currentChar, curX, textY)
      if (currentChar) {
        ctx.fillStyle = palette.accent
        ctx.fillRect(curX, textY + 12, Math.max(8, ctx.measureText(currentChar).width), 2)
      }
      ctx.fillStyle = palette.sub
      ctx.fillText(restStr, curX + ctx.measureText(currentChar).width, textY)

      const ratio = Math.max(0, paceTimerRef.current / Math.max(0.1, paceMaxRef.current))
      ctx.fillStyle = palette.elevated
      ctx.fillRect(bx + 18, by + 46, boxW - 36, 3.5)
      ctx.fillStyle = ratio < 0.25 ? palette.error : palette.accent
      ctx.fillRect(bx + 18, by + 46, (boxW - 36) * ratio, 3.5)
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'street-racer',
    initialLives: 3,
    onReset: () => {
      lineRef.current = ''
      typedRef.current = 0
      speedRef.current = 135
      roadOffsetRef.current = 0
      playerZRef.current = 0
      playerLaneRef.current = 1
      playerXRef.current = 0.5
      steerTiltRef.current = 0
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
      // Smooth steady speed with gentle WPM interpolation
      const desired = Math.min(230, 128 + (level - 1) * 7 + Math.min(72, liveWpm * 0.65))
      speedRef.current += (desired - speedRef.current) * Math.min(1, dt * 1.8)

      const metersPerSec = speedRef.current * 0.28
      playerZRef.current += metersPerSec * dt
      roadOffsetRef.current += speedRef.current * dt * 1.9

      // Move rivals and keep them in competitive range without overlapping each other
      for (const rival of rivalsRef.current) {
        const rivalBase = 122 + (level - 1) * 6 + rival.id * 5
        // Rubber-band gently so races stay exciting
        const gap = rival.z - playerZRef.current
        const adjust = gap < -90 ? 18 : gap > 220 ? -10 : 0
        rival.speed = rivalBase + adjust
        rival.z += rival.speed * 0.28 * dt
      }

      // Strict non-overlapping lane selection: switch away BEFORE approaching any rival in our lane
      const isLaneSafe = (lane: 0 | 1 | 2) =>
        rivalsRef.current.every((r) => r.lane !== lane || Math.abs(r.z - playerZRef.current) > 46)

      if (!isLaneSafe(playerLaneRef.current)) {
        const safeLanes = ([0, 1, 2] as const).filter(isLaneSafe)
        if (safeLanes.length > 0) {
          // Pick closest safe lane
          safeLanes.sort(
            (a, b) => Math.abs(a - playerLaneRef.current) - Math.abs(b - playerLaneRef.current)
          )
          playerLaneRef.current = safeLanes[0]
        } else {
          // Push rival slightly into an open lane so cars NEVER visually overlap
          const blocker = rivalsRef.current.find(
            (r) => r.lane === playerLaneRef.current && Math.abs(r.z - playerZRef.current) <= 46
          )
          if (blocker) {
            const alt = ([0, 1, 2] as const).find((l) => l !== playerLaneRef.current)
            if (alt !== undefined) blocker.lane = alt
          }
        }
      }

      const targetX = (playerLaneRef.current + 0.5) / 3
      const dx = targetX - playerXRef.current
      playerXRef.current += dx * Math.min(1, dt * 7)
      steerTiltRef.current = Math.max(-0.22, Math.min(0.22, dx * 1.6))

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
      footerHint="Type clean short lines at a smooth pace to climb from 4th to 1st place"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
