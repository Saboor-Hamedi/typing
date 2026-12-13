/**
 * Brickstorm — Upgraded Canvas 2D Arkanoid / Brick Breaker.
 * Features a glowing plasma ball comet trail, glossy multi-hit bricks,
 * falling Wide-Paddle & Bonus power-up capsules, paddle impact glow,
 * and endless regenerating waves.
 */

import { useCallback, useEffect, useRef } from 'react'
import { fitCanvasToContainer, readCanvasPalette, useGameEngine } from '../../../engine'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Brick {
  col: number
  row: number
  hp: number
  maxHp: number
}

interface Shard {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
}

interface Capsule {
  x: number
  y: number
  kind: 'wide' | 'bonus'
}

const COLS = 9
const ROWS = 4

export default function BrickBreakerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('brick-breaker')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bricksRef = useRef<Brick[]>([])
  const shardsRef = useRef<Shard[]>([])
  const capsulesRef = useRef<Capsule[]>([])
  const trailRef = useRef<{ x: number; y: number }[]>([])
  const paddleXRef = useRef(0.5)
  const wideTimerRef = useRef(0)
  const paddleGlowRef = useRef(0)
  const keysRef = useRef({ left: false, right: false })
  const ballRef = useRef({ x: 400, y: 300, vx: 210, vy: -275 })
  const waveRef = useRef(1)

  const buildBricks = useCallback((wave: number) => {
    const list: Brick[] = []
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const armored = r === 0 && wave >= 2
        list.push({ col: c, row: r, hp: armored ? 2 : 1, maxHp: armored ? 2 : 1 })
      }
    }
    bricksRef.current = list
  }, [])

  const resetBall = useCallback((wave: number) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    const w = rect?.width ?? 800
    const h = rect?.height ?? 460
    const speedBoost = 1 + Math.min(0.65, (wave - 1) * 0.09)
    trailRef.current = []
    ballRef.current = {
      x: w * paddleXRef.current,
      y: h - 56,
      vx: (Math.random() > 0.5 ? 1 : -1) * 215 * speedBoost,
      vy: -285 * speedBoost
    }
  }, [])

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = true
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = true
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = false
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = false
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    ctx.clearRect(0, 0, width, height)

    const pad = 28
    const gap = 8
    const brickW = (width - pad * 2 - gap * (COLS - 1)) / COLS
    const brickH = 24
    const topY = 44

    // Glossy layered bricks
    for (const b of bricksRef.current) {
      const bx = pad + b.col * (brickW + gap)
      const by = topY + b.row * (brickH + gap)
      ctx.fillStyle = b.hp > 1 ? palette.error : palette.accent
      ctx.globalAlpha = b.hp > 1 ? 0.92 : 0.85 - b.row * 0.12
      ctx.beginPath()
      ctx.roundRect(bx, by, brickW, brickH, 6)
      ctx.fill()

      // Top specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.22)'
      ctx.fillRect(bx + 4, by + 3, brickW - 8, 3)
    }
    ctx.globalAlpha = 1

    // Falling power-up capsules
    ctx.font = '700 9px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const cap of capsulesRef.current) {
      ctx.fillStyle = cap.kind === 'wide' ? palette.accent : '#22c55e'
      ctx.beginPath()
      ctx.roundRect(cap.x - 18, cap.y - 9, 36, 18, 9)
      ctx.fill()
      ctx.fillStyle = palette.bg
      ctx.fillText(cap.kind === 'wide' ? 'WIDE' : '+50', cap.x, cap.y + 0.5)
    }

    // Brick shatter shards
    for (const s of shardsRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life * 2)
      ctx.fillRect(s.x - 2.2, s.y - 2.2, 4.4, 4.4)
    }
    ctx.globalAlpha = 1

    // Ball comet trail
    trailRef.current.forEach((pt, idx) => {
      const ratio = (idx + 1) / trailRef.current.length
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = ratio * 0.35
      ctx.beginPath()
      ctx.arc(pt.x, pt.y, 2 + ratio * 5, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.globalAlpha = 1

    // Paddle with wide-boost & hit glow
    const baseW = Math.min(132, width * 0.17)
    const paddleW = wideTimerRef.current > 0 ? baseW * 1.45 : baseW
    const paddleY = height - 34
    const px = paddleXRef.current * width - paddleW / 2

    if (paddleGlowRef.current > 0) {
      ctx.fillStyle = `${palette.accent}35`
      ctx.beginPath()
      ctx.roundRect(px - 6, paddleY - 4, paddleW + 12, 20, 10)
      ctx.fill()
    }
    ctx.fillStyle = wideTimerRef.current > 0 ? '#22c55e' : palette.accent
    ctx.beginPath()
    ctx.roundRect(px, paddleY, paddleW, 12, 6)
    ctx.fill()

    // Plasma ball
    const ball = ballRef.current
    ctx.fillStyle = `${palette.accent}38`
    ctx.beginPath()
    ctx.arc(ball.x, ball.y, 13, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = palette.text
    ctx.beginPath()
    ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2)
    ctx.fill()
  }, [])

  const engine = useGameEngine({
    gameId: 'brick-breaker',
    initialLives: 3,
    onReset: () => {
      waveRef.current = 1
      paddleXRef.current = 0.5
      wideTimerRef.current = 0
      paddleGlowRef.current = 0
      shardsRef.current = []
      capsulesRef.current = []
      trailRef.current = []
      buildBricks(1)
      resetBall(1)
      drawFrame()
    },
    onStart: () => {
      buildBricks(1)
      resetBall(1)
    },
    onTick: (dt, actions) => {
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 800
      const height = rect?.height ?? 460
      const baseW = Math.min(132, width * 0.17)
      const paddleW = wideTimerRef.current > 0 ? baseW * 1.45 : baseW
      const paddleY = height - 34

      wideTimerRef.current = Math.max(0, wideTimerRef.current - dt)
      paddleGlowRef.current = Math.max(0, paddleGlowRef.current - dt * 3)

      if (keysRef.current.left) paddleXRef.current = Math.max(0.08, paddleXRef.current - dt * 0.95)
      if (keysRef.current.right) paddleXRef.current = Math.min(0.92, paddleXRef.current + dt * 0.95)

      const ball = ballRef.current
      ball.x += ball.vx * dt
      ball.y += ball.vy * dt

      trailRef.current.push({ x: ball.x, y: ball.y })
      if (trailRef.current.length > 10) trailRef.current.shift()

      if (ball.x < 8) {
        ball.x = 8
        ball.vx = Math.abs(ball.vx)
      } else if (ball.x > width - 8) {
        ball.x = width - 8
        ball.vx = -Math.abs(ball.vx)
      }
      if (ball.y < 8) {
        ball.y = 8
        ball.vy = Math.abs(ball.vy)
      }

      const pCenter = paddleXRef.current * width
      if (
        ball.vy > 0 &&
        ball.y + 7 >= paddleY &&
        ball.y - 7 <= paddleY + 12 &&
        Math.abs(ball.x - pCenter) <= paddleW / 2 + 6
      ) {
        const offset = (ball.x - pCenter) / (paddleW / 2)
        const speed = Math.hypot(ball.vx, ball.vy)
        const angle = offset * 1.05
        ball.vx = Math.sin(angle) * speed
        ball.vy = -Math.max(190, Math.cos(angle) * speed)
        ball.y = paddleY - 8
        paddleGlowRef.current = 1
        actions.registerHit()
      }

      // Catch falling power-up capsules
      const keptCaps: Capsule[] = []
      for (const cap of capsulesRef.current) {
        cap.y += 155 * dt
        if (
          cap.y + 9 >= paddleY &&
          cap.y - 9 <= paddleY + 14 &&
          Math.abs(cap.x - pCenter) <= paddleW / 2 + 16
        ) {
          if (cap.kind === 'wide') wideTimerRef.current = 8
          else actions.completeWord('bonus', 50)
          actions.registerHit()
          continue
        }
        if (cap.y < height + 20) keptCaps.push(cap)
      }
      capsulesRef.current = keptCaps

      // Brick collisions
      const pad = 28
      const gap = 8
      const brickW = (width - pad * 2 - gap * (COLS - 1)) / COLS
      const brickH = 24
      const topY = 44
      const palette = readCanvasPalette()

      const remaining: Brick[] = []
      let hitBrick = false
      for (const b of bricksRef.current) {
        const bx = pad + b.col * (brickW + gap)
        const by = topY + b.row * (brickH + gap)
        if (
          !hitBrick &&
          ball.x + 7 > bx &&
          ball.x - 7 < bx + brickW &&
          ball.y + 7 > by &&
          ball.y - 7 < by + brickH
        ) {
          hitBrick = true
          ball.vy = -ball.vy
          b.hp -= 1
          for (let i = 0; i < 8; i += 1) {
            shardsRef.current.push({
              x: bx + brickW / 2,
              y: by + brickH / 2,
              vx: (Math.random() - 0.5) * 170,
              vy: (Math.random() - 0.5) * 170,
              life: 0.42,
              color: b.maxHp > 1 ? palette.error : palette.accent
            })
          }
          if (b.hp <= 0) {
            actions.registerHit()
            actions.completeWord('brick', 8)
            if (Math.random() < 0.16) {
              capsulesRef.current.push({
                x: bx + brickW / 2,
                y: by + brickH / 2,
                kind: Math.random() < 0.55 ? 'wide' : 'bonus'
              })
            }
            continue
          }
        }
        remaining.push(b)
      }
      bricksRef.current = remaining

      if (bricksRef.current.length === 0) {
        waveRef.current += 1
        buildBricks(waveRef.current)
        resetBall(waveRef.current)
      }

      if (ball.y > height + 16) {
        const ended = actions.loseLife(1)
        if (!ended) resetBall(waveRef.current)
      }

      shardsRef.current = shardsRef.current
        .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
        .filter((s) => s.life > 0)

      drawFrame()
    },
    onKey: () => undefined,
    onSpecialKey: () => undefined
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Move paddle with ← / →, A / D, or mouse · catch WIDE and +50 capsules"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full cursor-none"
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          if (rect.width > 0) {
            paddleXRef.current = Math.max(
              0.08,
              Math.min(0.92, (event.clientX - rect.left) / rect.width)
            )
          }
        }}
      />
    </GameShell>
  )
}
