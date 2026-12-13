/**
 * Rooftop Parkour — Animated Canvas 2D side-scrolling city runner.
 * Your runner sprints across neon city rooftops with parallax buildings.
 * Typing each obstacle's word makes the runner vault smoothly over it with
 * dust particles; colliding with an obstacle costs a life.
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

interface Obstacle {
  id: number
  text: string
  typed: number
  x: number
  cleared: boolean
  height: number
}

interface DustPuff {
  x: number
  y: number
  vx: number
  vy: number
  life: number
}

const SKYLINE = Array.from({ length: 14 }, (_, i) => ({
  w: 44 + ((i * 23) % 46),
  h: 65 + ((i * 37) % 110)
}))

export default function RooftopRunnerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('rooftop-runner')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const obstaclesRef = useRef<Obstacle[]>([])
  const dustRef = useRef<DustPuff[]>([])
  const runnerYRef = useRef(0) // Height above ground (positive = in air)
  const runnerVyRef = useRef(0)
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
      maxLength: Math.min(9, 4 + level),
      excludeWords: active.map((o) => o.text)
    })
    obstaclesRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      x: startX,
      cleared: false,
      height: 28 + (nextIdRef.current % 3) * 8
    })
  }, [])

  const triggerJump = useCallback((x: number, groundY: number) => {
    runnerVyRef.current = 410
    for (let i = 0; i < 10; i += 1) {
      dustRef.current.push({
        x: x + (Math.random() - 0.5) * 14,
        y: groundY - 2,
        vx: -40 - Math.random() * 70,
        vy: -20 - Math.random() * 55,
        life: 0.45
      })
    }
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const groundY = height * 0.76
    const runnerX = width * 0.2
    const t = clockRef.current

    ctx.clearRect(0, 0, width, height)

    // Parallax city skyline silhouette
    ctx.fillStyle = `${palette.elevated}88`
    let sx = -(scrollRef.current * 0.22) % 900
    for (let pass = 0; pass < 3; pass += 1) {
      for (const b of SKYLINE) {
        if (sx + b.w > 0 && sx < width) {
          ctx.fillRect(sx, groundY - b.h, b.w - 6, b.h)
        }
        sx += b.w
      }
    }

    // Rooftop running deck
    ctx.fillStyle = palette.surface
    ctx.fillRect(0, groundY, width, height - groundY)
    ctx.strokeStyle = palette.accent
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, groundY)
    ctx.lineTo(width, groundY)
    ctx.stroke()
    ctx.globalAlpha = 1

    // Dust particles
    ctx.fillStyle = palette.accent
    for (const d of dustRef.current) {
      ctx.globalAlpha = Math.max(0, d.life * 1.8)
      ctx.beginPath()
      ctx.arc(d.x, d.y, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Obstacles & word tags
    const activeTarget = obstaclesRef.current.find((o) => !o.cleared)
    ctx.font = '600 14px "JetBrains Mono Variable", monospace'
    ctx.textBaseline = 'middle'

    for (const obs of obstaclesRef.current) {
      const isCurrent = activeTarget?.id === obs.id
      ctx.fillStyle = obs.cleared ? `${palette.accent}35` : palette.elevated
      ctx.strokeStyle = obs.cleared ? palette.accent : isCurrent ? palette.error : palette.line
      ctx.lineWidth = isCurrent ? 2 : 1.2
      ctx.beginPath()
      ctx.roundRect(obs.x - 15, groundY - obs.height, 30, obs.height, 5)
      ctx.fill()
      ctx.stroke()

      if (!obs.cleared) {
        const tw = ctx.measureText(obs.text).width
        const pw = tw + 18
        const ty = groundY - obs.height - 24
        ctx.fillStyle = palette.surface
        ctx.strokeStyle = isCurrent ? palette.accent : palette.line
        ctx.lineWidth = isCurrent ? 1.8 : 1
        ctx.beginPath()
        ctx.roundRect(obs.x - pw / 2, ty - 12, pw, 24, 7)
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

    // Animated sprinting stick-runner
    const ry = groundY - runnerYRef.current
    const inAir = runnerYRef.current > 4
    const stride = Math.sin(t * 15) * 12

    ctx.save()
    ctx.translate(runnerX, ry)
    ctx.strokeStyle = stumbleRef.current > 0 ? palette.error : palette.accent
    ctx.fillStyle = stumbleRef.current > 0 ? palette.error : palette.accent
    ctx.lineWidth = 4
    ctx.lineCap = 'round'

    // Head
    ctx.beginPath()
    ctx.arc(4, -44, 7, 0, Math.PI * 2)
    ctx.fill()
    // Leaning torso
    ctx.beginPath()
    ctx.moveTo(3, -36)
    ctx.lineTo(-2, -16)
    ctx.stroke()
    // Legs
    ctx.beginPath()
    ctx.moveTo(-2, -16)
    ctx.lineTo(inAir ? 10 : stride, inAir ? -6 : 0)
    ctx.moveTo(-2, -16)
    ctx.lineTo(inAir ? -12 : -stride, inAir ? -4 : 0)
    ctx.stroke()
    // Arms
    ctx.beginPath()
    ctx.moveTo(1, -30)
    ctx.lineTo(inAir ? 14 : -stride * 0.8, inAir ? -38 : -20)
    ctx.moveTo(1, -30)
    ctx.lineTo(inAir ? -10 : stride * 0.8, inAir ? -24 : -20)
    ctx.stroke()
    ctx.restore()
  }, [])

  const engine = useGameEngine({
    gameId: 'rooftop-runner',
    initialLives: 3,
    onReset: () => {
      obstaclesRef.current = []
      dustRef.current = []
      runnerYRef.current = 0
      runnerVyRef.current = 0
      scrollRef.current = 0
      stumbleRef.current = 0
      spawnDistRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      const width = canvasRef.current?.getBoundingClientRect().width ?? 800
      spawnObstacle(actions, width * 0.78)
      spawnDistRef.current = 320
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 800
      const runnerX = width * 0.2
      const level = actions.getMetrics().level
      const runSpeed = 135 + (level - 1) * 18

      scrollRef.current += runSpeed * dt
      stumbleRef.current = Math.max(0, stumbleRef.current - dt)

      // Jump gravity physics
      if (runnerYRef.current > 0 || runnerVyRef.current > 0) {
        runnerYRef.current += runnerVyRef.current * dt
        runnerVyRef.current -= 1250 * dt
        if (runnerYRef.current <= 0) {
          runnerYRef.current = 0
          runnerVyRef.current = 0
        }
      }

      spawnDistRef.current -= runSpeed * dt
      if (spawnDistRef.current <= 0) {
        spawnObstacle(actions, width + 60)
        spawnDistRef.current = Math.max(230, 350 - (level - 1) * 12)
      }

      let collisions = 0
      const kept: Obstacle[] = []
      for (const obs of obstaclesRef.current) {
        obs.x -= runSpeed * dt
        if (!obs.cleared && obs.x <= runnerX + 16) {
          collisions += 1
          stumbleRef.current = 0.45
          obs.cleared = true
        }
        if (obs.x > -60) kept.push(obs)
      }
      obstaclesRef.current = kept

      dustRef.current = dustRef.current
        .map((d) => ({ ...d, x: d.x + d.vx * dt, y: d.y + d.vy * dt, life: d.life - dt }))
        .filter((d) => d.life > 0)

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
        if (rect) triggerJump(rect.width * 0.2, rect.height * 0.76)
        actions.completeWord(target.text, 16)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Type each approaching obstacle word to vault smoothly across the city rooftops"
    >
      <canvas ref={canvasRef} className="h-full w-full flex-1" />
    </GameShell>
  )
}
