/**
 * Raindrop Typing — Animated Canvas 2D rainstorm & ripple pool game.
 * Glowing raindrops descend with ambient rain streaks toward a water surface.
 * Completing a word bursts the drop into splash droplets; missed drops send
 * expanding shockwave ripples across the pool.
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

interface Raindrop {
  id: number
  text: string
  typed: number
  /** Normalized x [0.12..0.88] and pixel y. */
  xRatio: number
  y: number
  speed: number
}

interface SplashParticle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
}

interface Ripple {
  x: number
  y: number
  radius: number
  life: number
  danger: boolean
}

const AMBIENT_DROPS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 37) % 100,
  y: (i * 53) % 100,
  len: 10 + (i % 4) * 5,
  speed: 220 + (i % 5) * 45
}))

export default function RaindropsGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('raindrops')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dropsRef = useRef<Raindrop[]>([])
  const particlesRef = useRef<SplashParticle[]>([])
  const ripplesRef = useRef<Ripple[]>([])
  const lockedRef = useRef<number | null>(null)
  const nextIdRef = useRef(1)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)

  const spawnDrop = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = dropsRef.current
    if (active.length >= Math.min(7, 3 + Math.floor(level / 2))) return

    const text = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeFirstLetters: active.map((d) => d.text[0] ?? ''),
      excludeWords: active.map((d) => d.text)
    })

    const slots = [0.15, 0.29, 0.43, 0.57, 0.71, 0.85]
    const topBusy = active.filter((d) => d.y < 110)
    const open = slots.filter((s) => topBusy.every((d) => Math.abs(d.xRatio - s) > 0.12))
    const pool = open.length ? open : slots
    const xRatio = pool[Math.floor(Math.random() * pool.length)]
    const speed = 44 + (level - 1) * 9 + Math.random() * 14

    dropsRef.current.push({ id: nextIdRef.current++, text, typed: 0, xRatio, y: -20, speed })
  }, [])

  const burstSplash = useCallback((x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4
      const mag = 55 + Math.random() * 110
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 40,
        life: 0.55 + Math.random() * 0.25,
        color
      })
    }
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const waterY = height - 48
    const t = clockRef.current

    ctx.clearRect(0, 0, width, height)

    // Ambient falling rain streaks
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 1
    ctx.globalAlpha = 0.45
    for (const streak of AMBIENT_DROPS) {
      const sx = (streak.x / 100) * width
      const sy = ((streak.y / 100) * waterY + t * streak.speed) % waterY
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx - 2, sy + streak.len)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Shimmering water pool at bottom
    const poolGrad = ctx.createLinearGradient(0, waterY, 0, height)
    poolGrad.addColorStop(0, `${palette.accent}24`)
    poolGrad.addColorStop(1, `${palette.bg}cc`)
    ctx.fillStyle = poolGrad
    ctx.fillRect(0, waterY, width, height - waterY)

    ctx.strokeStyle = palette.accent
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 1.5
    ctx.beginPath()
    for (let x = 0; x <= width; x += 16) {
      const waveY = waterY + Math.sin(x * 0.03 + t * 3.5) * 2.5
      if (x === 0) ctx.moveTo(x, waveY)
      else ctx.lineTo(x, waveY)
    }
    ctx.stroke()
    ctx.globalAlpha = 1

    // Expanding water ripples
    for (const r of ripplesRef.current) {
      ctx.strokeStyle = r.danger ? palette.error : palette.accent
      ctx.globalAlpha = Math.max(0, r.life)
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.28, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Active word raindrops
    ctx.font = '600 14px "JetBrains Mono Variable", monospace'
    ctx.textBaseline = 'middle'

    for (const drop of dropsRef.current) {
      const x = drop.xRatio * width
      const y = drop.y
      const isLocked = drop.id === lockedRef.current
      const isDanger = y > waterY - 85

      // Teardrop silhouette
      const radius = 20
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(x, y - radius * 1.45)
      ctx.bezierCurveTo(x + radius, y - radius * 0.3, x + radius, y + radius, x, y + radius)
      ctx.bezierCurveTo(x - radius, y + radius, x - radius, y - radius * 0.3, x, y - radius * 1.45)
      ctx.closePath()
      ctx.fillStyle = isLocked ? `${palette.accent}2b` : `${palette.surface}ee`
      ctx.fill()
      ctx.lineWidth = isLocked ? 2 : 1.25
      ctx.strokeStyle = isLocked ? palette.accent : isDanger ? palette.error : palette.line
      ctx.stroke()

      // Glossy highlight
      ctx.fillStyle = '#ffffff26'
      ctx.beginPath()
      ctx.ellipse(x - 6, y - 4, 3, 6, -0.35, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()

      // Word pill centered on drop
      const totalW = ctx.measureText(drop.text).width
      const pillW = totalW + 18
      ctx.fillStyle = palette.surface
      ctx.strokeStyle = isLocked ? palette.accent : isDanger ? palette.error : palette.line
      ctx.lineWidth = isLocked ? 1.8 : 1
      ctx.beginPath()
      ctx.roundRect(x - pillW / 2, y - 12, pillW, 24, 8)
      ctx.fill()
      ctx.stroke()

      const typedStr = drop.text.slice(0, drop.typed)
      const restStr = drop.text.slice(drop.typed)
      const startX = x - totalW / 2
      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, startX, y + 0.5)
      ctx.fillStyle = isLocked ? palette.text : isDanger ? palette.error : palette.sub
      ctx.fillText(restStr, startX + ctx.measureText(typedStr).width, y + 0.5)
    }

    // Splash droplets
    for (const p of particlesRef.current) {
      ctx.fillStyle = p.color
      ctx.globalAlpha = Math.max(0, p.life * 1.4)
      ctx.beginPath()
      ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }, [])

  const engine = useGameEngine({
    gameId: 'raindrops',
    initialLives: 4,
    onReset: () => {
      dropsRef.current = []
      particlesRef.current = []
      ripplesRef.current = []
      lockedRef.current = null
      spawnTimerRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      spawnDrop(actions)
      spawnTimerRef.current = 0.9
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      const canvas = canvasRef.current
      const width = canvas ? canvas.getBoundingClientRect().width : 800
      const height = canvas ? canvas.getBoundingClientRect().height : 460
      const waterY = height - 48

      const level = actions.getMetrics().level
      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 || dropsRef.current.length === 0) {
        spawnDrop(actions)
        spawnTimerRef.current = Math.max(0.85, 2.25 - (level - 1) * 0.14)
      }

      const palette = readCanvasPalette()
      const survivors: Raindrop[] = []
      let missed = 0

      for (const drop of dropsRef.current) {
        drop.y += drop.speed * dt
        if (drop.y >= waterY) {
          missed += 1
          const x = drop.xRatio * width
          ripplesRef.current.push({ x, y: waterY + 6, radius: 10, life: 1, danger: true })
          burstSplash(x, waterY, palette.error, 10)
          if (lockedRef.current === drop.id) lockedRef.current = null
        } else {
          survivors.push(drop)
        }
      }
      dropsRef.current = survivors

      // Update particles & ripples
      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vy: p.vy + 260 * dt,
          life: p.life - dt
        }))
        .filter((p) => p.life > 0)

      ripplesRef.current = ripplesRef.current
        .map((r) => ({ ...r, radius: r.radius + 95 * dt, life: r.life - dt * 1.4 }))
        .filter((r) => r.life > 0)

      if (missed > 0) actions.loseLife(missed)
      drawFrame()
    },
    onKey: (char, actions) => {
      const active = dropsRef.current
      let target =
        lockedRef.current !== null ? active.find((d) => d.id === lockedRef.current) : undefined

      if (!target) {
        target = active.filter((d) => d.text[0] === char).sort((a, b) => b.y - a.y)[0]
        if (!target) {
          actions.registerMiss()
          return
        }
        lockedRef.current = target.id
      }

      if (char !== target.text[target.typed]) {
        actions.registerMiss()
        return
      }

      actions.registerHit()
      target.typed += 1

      if (target.typed >= target.text.length) {
        const canvas = canvasRef.current
        const width = canvas ? canvas.getBoundingClientRect().width : 800
        const palette = readCanvasPalette()
        const x = target.xRatio * width
        burstSplash(x, target.y, palette.accent, 16)
        ripplesRef.current.push({ x, y: target.y, radius: 8, life: 0.85, danger: false })

        actions.completeWord(target.text, 15)
        dropsRef.current = active.filter((d) => d.id !== target!.id)
        lockedRef.current = null
        if (dropsRef.current.length === 0) spawnDrop(actions)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Burst falling raindrops before they splash into the pool"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
