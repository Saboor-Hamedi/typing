/**
 * Rooftop Parkour — Upgraded Canvas 2D side-scrolling city runner.
 * Features a 3-layer parallax skyline with lit skyscraper windows, an
 * articulated parkour runner with mid-air somersault flips, motion trails,
 * landing dust bursts, and a steady bottom-center typing prompt bar.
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

type ObstacleKind = 'hvac' | 'barrier' | 'vent'

interface Obstacle {
  id: number
  text: string
  typed: number
  x: number
  cleared: boolean
  height: number
  width: number
  kind: ObstacleKind
}

interface DustPuff {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
}

interface FloatPopup {
  x: number
  y: number
  text: string
  life: number
}

const FAR_TOWERS = Array.from({ length: 12 }, (_, i) => ({
  w: 62 + ((i * 29) % 54),
  h: 95 + ((i * 43) % 130)
}))

const MID_TOWERS = Array.from({ length: 14 }, (_, i) => ({
  w: 48 + ((i * 23) % 44),
  h: 60 + ((i * 37) % 105),
  hasAntenna: i % 3 === 0
}))

const KINDS: ObstacleKind[] = ['hvac', 'barrier', 'vent']

export default function RooftopRunnerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('rooftop-runner')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const obstaclesRef = useRef<Obstacle[]>([])
  const dustRef = useRef<DustPuff[]>([])
  const popupsRef = useRef<FloatPopup[]>([])
  const runnerYRef = useRef(0)
  const runnerVyRef = useRef(0)
  const flipAngleRef = useRef(0)
  const scrollRef = useRef(0)
  const stumbleRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnDistRef = useRef(0)
  const clockRef = useRef(0)

  const spawnObstacle = useCallback((actions: GameEngineActions, startX: number) => {
    const level = actions.getMetrics().level
    const active = obstaclesRef.current
    const text = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(9, 5 + Math.floor(level / 2)),
      excludeWords: active.map((o) => o.text)
    })
    const kind = KINDS[nextIdRef.current % KINDS.length]
    const height = kind === 'hvac' ? 36 : kind === 'vent' ? 44 : 30
    const width = kind === 'hvac' ? 42 : kind === 'vent' ? 28 : 34

    obstaclesRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      x: startX,
      cleared: false,
      height,
      width,
      kind
    })
  }, [])

  const emitDust = useCallback((x: number, groundY: number, count: number) => {
    for (let i = 0; i < count; i += 1) {
      dustRef.current.push({
        x: x + (Math.random() - 0.5) * 18,
        y: groundY - 2,
        vx: -50 - Math.random() * 85,
        vy: -25 - Math.random() * 65,
        life: 0.45 + Math.random() * 0.2,
        size: 2 + Math.random() * 2.5
      })
    }
  }, [])

  const drawRunner = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    color: string,
    alpha: number,
    inAir: boolean,
    flipAngle: number,
    stride: number
  ) => {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x, y - 24)
    if (inAir) ctx.rotate(flipAngle)
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 4
    ctx.lineCap = 'round'

    // Head + flowing scarf
    ctx.beginPath()
    ctx.arc(4, -22, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(-2, -16)
    ctx.quadraticCurveTo(-14, -18 + Math.sin(clockRef.current * 14) * 3, -24, -12)
    ctx.stroke()

    // Athletic forward-leaning torso
    ctx.lineWidth = 4.2
    ctx.beginPath()
    ctx.moveTo(3, -14)
    ctx.lineTo(-3, 6)
    ctx.stroke()

    // Legs (tucked mid-flip or rhythmic sprint)
    ctx.beginPath()
    if (inAir) {
      ctx.moveTo(-3, 6)
      ctx.lineTo(10, 10)
      ctx.lineTo(4, 20)
      ctx.moveTo(-3, 6)
      ctx.lineTo(-12, 14)
    } else {
      ctx.moveTo(-3, 6)
      ctx.lineTo(stride * 0.6, 15)
      ctx.lineTo(stride, 24)
      ctx.moveTo(-3, 6)
      ctx.lineTo(-stride * 0.5, 15)
      ctx.lineTo(-stride, 24)
    }
    ctx.stroke()

    // Pumping arms
    ctx.beginPath()
    ctx.moveTo(1, -8)
    ctx.lineTo(inAir ? 15 : -stride * 0.75, inAir ? -16 : 2)
    ctx.moveTo(1, -8)
    ctx.lineTo(inAir ? -12 : stride * 0.75, inAir ? -2 : 2)
    ctx.stroke()
    ctx.restore()
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const groundY = height * 0.72
    const runnerX = width * 0.22
    const t = clockRef.current

    ctx.clearRect(0, 0, width, height)

    // Subtle celestial orb in upper right
    ctx.fillStyle = `${palette.accent}18`
    ctx.beginPath()
    ctx.arc(width * 0.84, height * 0.2, 42, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = `${palette.accent}35`
    ctx.beginPath()
    ctx.arc(width * 0.84, height * 0.2, 24, 0, Math.PI * 2)
    ctx.fill()

    // Layer 1: Far skyline parallax
    ctx.fillStyle = `${palette.line}55`
    let fx = -(scrollRef.current * 0.1) % 920
    for (let pass = 0; pass < 3; pass += 1) {
      for (const b of FAR_TOWERS) {
        if (fx + b.w > 0 && fx < width) {
          ctx.fillRect(fx, groundY - b.h, b.w - 8, b.h)
        }
        fx += b.w
      }
    }

    // Layer 2: Mid-ground skyline with subtle lit windows & antennas
    let mx = -(scrollRef.current * 0.26) % 860
    for (let pass = 0; pass < 3; pass += 1) {
      for (const b of MID_TOWERS) {
        if (mx + b.w > 0 && mx < width) {
          const top = groundY - b.h
          ctx.fillStyle = `${palette.elevated}cc`
          ctx.fillRect(mx, top, b.w - 6, b.h)

          if (b.hasAntenna) {
            ctx.strokeStyle = palette.line
            ctx.lineWidth = 1.5
            ctx.beginPath()
            ctx.moveTo(mx + (b.w - 6) / 2, top)
            ctx.lineTo(mx + (b.w - 6) / 2, top - 18)
            ctx.stroke()
          }

          // Subtle window dots
          ctx.fillStyle = `${palette.accent}28`
          for (let wy = top + 10; wy < groundY - 14; wy += 16) {
            for (let wx = mx + 7; wx < mx + b.w - 16; wx += 12) {
              ctx.fillRect(wx, wy, 5, 6)
            }
          }
        }
        mx += b.w
      }
    }

    // Layer 3: Foreground rooftop deck & architectural parapet lines
    ctx.fillStyle = palette.surface
    ctx.fillRect(0, groundY, width, height - groundY)

    ctx.strokeStyle = palette.line
    ctx.lineWidth = 1
    for (let gx = -(scrollRef.current % 90); gx < width; gx += 90) {
      ctx.beginPath()
      ctx.moveTo(gx, groundY)
      ctx.lineTo(gx, groundY + 18)
      ctx.stroke()
    }

    ctx.strokeStyle = palette.accent
    ctx.globalAlpha = 0.65
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(0, groundY)
    ctx.lineTo(width, groundY)
    ctx.stroke()
    ctx.globalAlpha = 1

    // Dust puffs
    ctx.fillStyle = palette.accent
    for (const d of dustRef.current) {
      ctx.globalAlpha = Math.max(0, d.life * 1.6)
      ctx.beginPath()
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Rooftop obstacles
    const activeTarget = obstaclesRef.current.find((o) => !o.cleared)
    ctx.font = '600 13px "JetBrains Mono Variable", monospace'
    ctx.textBaseline = 'middle'

    for (const obs of obstaclesRef.current) {
      const isCurrent = activeTarget?.id === obs.id
      const left = obs.x - obs.width / 2
      const top = groundY - obs.height

      ctx.fillStyle = obs.cleared ? `${palette.accent}28` : palette.elevated
      ctx.strokeStyle = obs.cleared ? palette.accent : isCurrent ? palette.error : palette.line
      ctx.lineWidth = isCurrent ? 2 : 1.25
      ctx.beginPath()
      ctx.roundRect(left, top, obs.width, obs.height, 6)
      ctx.fill()
      ctx.stroke()

      // Obstacle architectural detail (vents / hazard stripe)
      ctx.fillStyle = obs.cleared ? `${palette.accent}50` : `${palette.line}99`
      if (obs.kind === 'hvac') {
        ctx.fillRect(left + 6, top + 8, obs.width - 12, 4)
        ctx.fillRect(left + 6, top + 16, obs.width - 12, 4)
      } else if (obs.kind === 'barrier') {
        ctx.fillStyle = obs.cleared ? palette.accent : `${palette.error}80`
        ctx.fillRect(left + 4, top + 6, obs.width - 8, 5)
      }

      // Floating tag above obstacle
      if (!obs.cleared) {
        const tw = ctx.measureText(obs.text).width
        const pw = tw + 16
        const ty = top - 22
        ctx.fillStyle = palette.surface
        ctx.strokeStyle = isCurrent ? palette.accent : palette.line
        ctx.lineWidth = isCurrent ? 1.8 : 1
        ctx.beginPath()
        ctx.roundRect(obs.x - pw / 2, ty - 11, pw, 22, 7)
        ctx.fill()
        ctx.stroke()

        const typedStr = obs.text.slice(0, obs.typed)
        const restStr = obs.text.slice(obs.typed)
        const tx = obs.x - tw / 2
        ctx.fillStyle = palette.accent
        ctx.fillText(typedStr, tx, ty + 0.5)
        ctx.fillStyle = isCurrent ? palette.text : palette.sub
        ctx.fillText(restStr, tx + ctx.measureText(typedStr).width, ty + 0.5)
      }
    }

    // Motion afterimage + articulated runner
    const ry = groundY - runnerYRef.current
    const inAir = runnerYRef.current > 4
    const stride = Math.sin(t * 15) * 14
    const runnerColor = stumbleRef.current > 0 ? palette.error : palette.accent

    if (inAir) {
      drawRunner(ctx, runnerX - 14, ry + 6, runnerColor, 0.22, true, flipAngleRef.current - 0.35, stride)
    }
    drawRunner(ctx, runnerX, ry, runnerColor, 1, inAir, flipAngleRef.current, stride)

    // Floating "+points" popups
    ctx.font = '700 13px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    for (const p of popupsRef.current) {
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = Math.max(0, p.life * 1.4)
      ctx.fillText(p.text, p.x, p.y)
    }
    ctx.globalAlpha = 1

    // Steady bottom-center prompt bar so eyes never have to chase moving text
    if (activeTarget) {
      ctx.textAlign = 'left'
      ctx.font = '600 20px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(activeTarget.text).width
      const boxW = Math.max(200, tw + 56)
      const bx = width / 2 - boxW / 2
      const by = height - 68

      ctx.fillStyle = palette.surface
      ctx.strokeStyle = palette.accent
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.roundRect(bx, by, boxW, 46, 12)
      ctx.fill()
      ctx.stroke()

      const typedStr = activeTarget.text.slice(0, activeTarget.typed)
      const currentChar = activeTarget.text[activeTarget.typed] ?? ''
      const restStr = activeTarget.text.slice(activeTarget.typed + 1)
      const sx = width / 2 - tw / 2
      const ty = by + 23

      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, sx, ty)
      const cx = sx + ctx.measureText(typedStr).width
      ctx.fillStyle = palette.text
      ctx.fillText(currentChar, cx, ty)
      if (currentChar) {
        ctx.fillStyle = palette.accent
        ctx.fillRect(cx, ty + 11, Math.max(8, ctx.measureText(currentChar).width), 2)
      }
      ctx.fillStyle = palette.sub
      ctx.fillText(restStr, cx + ctx.measureText(currentChar).width, ty)
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'rooftop-runner',
    initialLives: 3,
    onReset: () => {
      obstaclesRef.current = []
      dustRef.current = []
      popupsRef.current = []
      runnerYRef.current = 0
      runnerVyRef.current = 0
      flipAngleRef.current = 0
      scrollRef.current = 0
      stumbleRef.current = 0
      spawnDistRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      const width = canvasRef.current?.getBoundingClientRect().width ?? 900
      spawnObstacle(actions, width * 0.78)
      spawnDistRef.current = 330
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 900
      const groundY = (rect?.height ?? 500) * 0.72
      const runnerX = width * 0.22
      const level = actions.getMetrics().level
      // Smooth steady running pace that climbs gently across waves
      const runSpeed = 140 + (level - 1) * 14

      scrollRef.current += runSpeed * dt
      stumbleRef.current = Math.max(0, stumbleRef.current - dt)

      const wasInAir = runnerYRef.current > 0
      if (runnerYRef.current > 0 || runnerVyRef.current > 0) {
        runnerYRef.current += runnerVyRef.current * dt
        runnerVyRef.current -= 1280 * dt
        flipAngleRef.current += dt * 9.5
        if (runnerYRef.current <= 0) {
          runnerYRef.current = 0
          runnerVyRef.current = 0
          flipAngleRef.current = 0
          if (wasInAir) emitDust(runnerX, groundY, 10)
        }
      }

      spawnDistRef.current -= runSpeed * dt
      if (spawnDistRef.current <= 0) {
        spawnObstacle(actions, width + 70)
        spawnDistRef.current = Math.max(250, 360 - (level - 1) * 10)
      }

      let collisions = 0
      const kept: Obstacle[] = []
      for (const obs of obstaclesRef.current) {
        obs.x -= runSpeed * dt
        if (!obs.cleared && obs.x <= runnerX + obs.width * 0.5) {
          collisions += 1
          stumbleRef.current = 0.45
          obs.cleared = true
        }
        if (obs.x > -70) kept.push(obs)
      }
      obstaclesRef.current = kept

      dustRef.current = dustRef.current
        .map((d) => ({ ...d, x: d.x + d.vx * dt, y: d.y + d.vy * dt, life: d.life - dt }))
        .filter((d) => d.life > 0)

      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 48 * dt, life: p.life - dt }))
        .filter((p) => p.life > 0)

      if (collisions > 0) actions.loseLife(collisions)
      drawFrame()
    },
    onKey: (char, actions) => {
      const target = obstaclesRef.current.find((o) => !o.cleared)
      if (!target) return

      if (char !== target.text[target.typed]) {
        actions.registerMiss()
        drawFrame()
        return
      }

      actions.registerHit()
      target.typed += 1

      if (target.typed >= target.text.length) {
        target.cleared = true
        const rect = canvasRef.current?.getBoundingClientRect()
        const groundY = (rect?.height ?? 500) * 0.72
        const runnerX = (rect?.width ?? 900) * 0.22
        runnerVyRef.current = 435
        flipAngleRef.current = 0
        emitDust(runnerX, groundY, 12)

        const gained = actions.completeWord(target.text, 18)
        popupsRef.current.push({ x: runnerX + 12, y: groundY - 72, text: `+${gained}`, life: 0.75 })
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Type the next obstacle word to launch a parkour flip across the neon skyline"
    >
      <canvas ref={canvasRef} className="h-full w-full flex-1" />
    </GameShell>
  )
}
