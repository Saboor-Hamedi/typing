/**
 * Nova Dodge — Upgraded 360-degree thruster ship & meteor survival arena.
 * Features a directional triangular starship with exhaust trail particles,
 * spinning 5-point Star Cores that emit a shockwave ring pushing nearby
 * meteors away on capture, and flaming meteor tails.
 */

import { useCallback, useEffect, useRef } from 'react'
import {
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine
} from '../../../engine'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Meteor {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

interface ThrusterSpark {
  x: number
  y: number
  life: number
}

interface Shockwave {
  x: number
  y: number
  radius: number
  life: number
}

export default function DodgeStormGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('dodge-storm')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const playerRef = useRef({ x: 400, y: 240, angle: -Math.PI / 2 })
  const keysRef = useRef({ up: false, down: false, left: false, right: false })
  const meteorsRef = useRef<Meteor[]>([])
  const trailRef = useRef<ThrusterSpark[]>([])
  const wavesRef = useRef<Shockwave[]>([])
  const starRef = useRef({ x: 560, y: 200 })
  const spawnTimerRef = useRef(0)
  const invulnRef = useRef(0)
  const clockRef = useRef(0)

  const placeStar = useCallback((width: number, height: number) => {
    starRef.current = {
      x: 64 + Math.random() * Math.max(100, width - 128),
      y: 64 + Math.random() * Math.max(100, height - 128)
    }
  }, [])

  useEffect(() => {
    const setKey = (e: KeyboardEvent, active: boolean) => {
      const k = e.key.toLowerCase()
      if (e.key === 'ArrowUp' || k === 'w') keysRef.current.up = active
      if (e.key === 'ArrowDown' || k === 's') keysRef.current.down = active
      if (e.key === 'ArrowLeft' || k === 'a') keysRef.current.left = active
      if (e.key === 'ArrowRight' || k === 'd') keysRef.current.right = active
    }
    const onDown = (e: KeyboardEvent) => setKey(e, true)
    const onUp = (e: KeyboardEvent) => setKey(e, false)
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
    const t = clockRef.current
    ctx.clearRect(0, 0, width, height)

    // Shockwave rings
    for (const w of wavesRef.current) {
      ctx.strokeStyle = palette.accent
      ctx.globalAlpha = Math.max(0, w.life)
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Spinning 5-point Star Core
    const star = starRef.current
    ctx.save()
    ctx.translate(star.x, star.y)
    ctx.rotate(t * 2.4)
    ctx.fillStyle = `${palette.accent}25`
    ctx.beginPath()
    ctx.arc(0, 0, 18 + Math.sin(t * 6) * 3, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = palette.accent
    ctx.beginPath()
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 10 : 4.5
      const a = (Math.PI * i) / 5
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Flaming meteors with velocity tails
    for (const m of meteorsRef.current) {
      const spd = Math.hypot(m.vx, m.vy) || 1
      const tx = m.x - (m.vx / spd) * m.r * 2.4
      const ty = m.y - (m.vy / spd) * m.r * 2.4
      ctx.strokeStyle = `${palette.error}55`
      ctx.lineWidth = m.r * 1.2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(m.x, m.y)
      ctx.lineTo(tx, ty)
      ctx.stroke()

      ctx.fillStyle = palette.error
      ctx.beginPath()
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2)
      ctx.fill()
    }

    // Ship thruster trail
    for (const tr of trailRef.current) {
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = Math.max(0, tr.life * 1.4)
      ctx.beginPath()
      ctx.arc(tr.x, tr.y, 3.2 * tr.life, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Directional starship
    const p = playerRef.current
    const blinkOff = invulnRef.current > 0 && Math.floor(t * 18) % 2 === 0
    if (!blinkOff) {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.angle)
      ctx.fillStyle = palette.accent
      ctx.beginPath()
      ctx.moveTo(15, 0)
      ctx.lineTo(-11, -10)
      ctx.lineTo(-6, 0)
      ctx.lineTo(-11, 10)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = palette.bg
      ctx.beginPath()
      ctx.arc(2, 0, 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    ctx.font = '600 10px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.fillStyle = palette.sub
    ctx.fillText('ARROWS / WASD · COLLECT STAR CORES TO PULSE SHOCKWAVES', 22, 28)
  }, [])

  const engine = useGameEngine({
    gameId: 'dodge-storm',
    initialLives: 3,
    onReset: () => {
      const rect = canvasRef.current?.getBoundingClientRect()
      const w = rect?.width ?? 800
      const h = rect?.height ?? 460
      playerRef.current = { x: w / 2, y: h / 2, angle: -Math.PI / 2 }
      meteorsRef.current = []
      trailRef.current = []
      wavesRef.current = []
      spawnTimerRef.current = 0
      invulnRef.current = 0
      clockRef.current = 0
      placeStar(w, h)
      drawFrame()
    },
    onStart: () => {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (rect) {
        playerRef.current = { x: rect.width / 2, y: rect.height / 2, angle: -Math.PI / 2 }
        placeStar(rect.width, rect.height)
      }
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      invulnRef.current = Math.max(0, invulnRef.current - dt)
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 800
      const height = rect?.height ?? 460
      const level = actions.getMetrics().level

      let dx = 0
      let dy = 0
      if (keysRef.current.left) dx -= 1
      if (keysRef.current.right) dx += 1
      if (keysRef.current.up) dy -= 1
      if (keysRef.current.down) dy += 1
      const p = playerRef.current
      if (dx !== 0 || dy !== 0) {
        const mag = Math.hypot(dx, dy)
        const speed = 325
        p.x = Math.max(18, Math.min(width - 18, p.x + (dx / mag) * speed * dt))
        p.y = Math.max(18, Math.min(height - 18, p.y + (dy / mag) * speed * dt))
        p.angle = Math.atan2(dy, dx)
        trailRef.current.push({
          x: p.x - Math.cos(p.angle) * 11,
          y: p.y - Math.sin(p.angle) * 11,
          life: 0.45
        })
      }

      // Capture Star Core -> emit radial shockwave that repels nearby meteors!
      const star = starRef.current
      if (Math.hypot(p.x - star.x, p.y - star.y) < 25) {
        wavesRef.current.push({ x: star.x, y: star.y, radius: 14, life: 0.85 })
        for (const m of meteorsRef.current) {
          const dist = Math.hypot(m.x - star.x, m.y - star.y)
          if (dist < 190 && dist > 1) {
            m.vx += ((m.x - star.x) / dist) * 180
            m.vy += ((m.y - star.y) / dist) * 180
          }
        }
        actions.registerHit()
        actions.completeWord('core', 28)
        placeStar(width, height)
      }

      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 && meteorsRef.current.length < 18 + level * 2) {
        const edge = Math.floor(Math.random() * 4)
        const mx = edge === 0 ? -12 : edge === 1 ? width + 12 : Math.random() * width
        const my = edge === 2 ? -12 : edge === 3 ? height + 12 : Math.random() * height
        const angle = Math.atan2(p.y - my, p.x - mx) + (Math.random() - 0.5) * 0.55
        const spd = 140 + (level - 1) * 18 + Math.random() * 80
        meteorsRef.current.push({
          x: mx,
          y: my,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          r: 7 + Math.random() * 6
        })
        spawnTimerRef.current = Math.max(0.28, 0.72 - (level - 1) * 0.04)
      }

      const kept: Meteor[] = []
      for (const m of meteorsRef.current) {
        m.x += m.vx * dt
        m.y += m.vy * dt
        if (Math.hypot(p.x - m.x, p.y - m.y) < m.r + 11 && invulnRef.current <= 0) {
          invulnRef.current = 1.2
          actions.loseLife(1)
          continue
        }
        if (m.x > -40 && m.x < width + 40 && m.y > -40 && m.y < height + 40) kept.push(m)
      }
      meteorsRef.current = kept

      trailRef.current = trailRef.current
        .map((tr) => ({ ...tr, life: tr.life - dt }))
        .filter((tr) => tr.life > 0)

      wavesRef.current = wavesRef.current
        .map((w) => ({ ...w, radius: w.radius + 260 * dt, life: w.life - dt * 1.4 }))
        .filter((w) => w.life > 0)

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
      footerHint="Steer your starship with Arrow Keys or WASD · capture Star Cores to blast shockwaves"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
