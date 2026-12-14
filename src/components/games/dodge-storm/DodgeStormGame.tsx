/**
 * Nova Dodge — High-craft Canvas 2D space starfighter & meteor survival arena.
 * Features a 2-layer parallax starfield + nebula glow, sculpted twin-wing
 * interceptor starfighter with cockpit glass, energy shield halo, dual plasma
 * engines & Spacebar hyper-dash, rotating jagged molten asteroids with crater
 * detail & fiery comet tails, and radiant orbital Star Cores that blast radial
 * shockwaves clearing nearby hazards.
 */

import { useCallback, useEffect, useRef } from 'react'
import { fitCanvasToContainer, readCanvasPalette, useGameEngine } from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import aegisFleetBg from '../../../assets/images/aegis_fleet_bg_1797212958587.jpg'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Asteroid {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  rot: number
  vrot: number
  vertices: number[]
}

interface ThrusterSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
  color: string
}

interface Shockwave {
  x: number
  y: number
  radius: number
  life: number
}

const STARFIELD = Array.from({ length: 64 }, (_, i) => ({
  x: ((i * 73.13) % 100) / 100,
  y: ((i * 41.77) % 100) / 100,
  size: i % 5 === 0 ? 2.1 : i % 2 === 0 ? 1.3 : 0.9,
  twinkle: i * 0.9,
  layer: i % 3 === 0 ? 1 : 0.45
}))

function createAsteroidVertices(sides = 9): number[] {
  return Array.from({ length: sides }, (_, idx) => {
    const jitter = 0.72 + (Math.sin(idx * 3.7 + Math.random() * 6) + 1) * 0.5 * 0.42
    return jitter
  })
}

export default function DodgeStormGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('dodge-storm')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const backdropImgRef = useBackdropImage(aegisFleetBg)
  const playerRef = useRef({ x: 400, y: 240, vx: 0, vy: 0, angle: -Math.PI / 2 })
  const keysRef = useRef({ up: false, down: false, left: false, right: false })
  const asteroidsRef = useRef<Asteroid[]>([])
  const trailRef = useRef<ThrusterSpark[]>([])
  const wavesRef = useRef<Shockwave[]>([])
  const starRef = useRef({ x: 560, y: 200 })
  const spawnTimerRef = useRef(0)
  const invulnRef = useRef(0)
  const dashTimerRef = useRef(0)
  const dashCooldownRef = useRef(0)
  const clockRef = useRef(0)

  const placeStar = useCallback((width: number, height: number) => {
    const p = playerRef.current
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const sx = 68 + Math.random() * Math.max(100, width - 136)
      const sy = 68 + Math.random() * Math.max(100, height - 136)
      if (Math.hypot(sx - p.x, sy - p.y) > 130) {
        starRef.current = { x: sx, y: sy }
        return
      }
    }
    starRef.current = { x: width * 0.7, y: height * 0.35 }
  }, [])

  const triggerDash = useCallback(() => {
    if (dashCooldownRef.current > 0) return
    dashTimerRef.current = 0.18
    dashCooldownRef.current = 1.6
    invulnRef.current = Math.max(invulnRef.current, 0.24)
    const p = playerRef.current
    wavesRef.current.push({ x: p.x, y: p.y, radius: 10, life: 0.45 })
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
    const p = playerRef.current
    ctx.clearRect(0, 0, width, height)

    // Photorealistic deep-space orbital backdrop with subtle player-driven parallax
    drawCoverBackdrop(ctx, backdropImgRef.current, width, height, {
      fallbackTop: palette.bg,
      fallbackBottom: '#040814',
      scrimTop: 0.52,
      scrimBottom: 0.68,
      panX: Math.max(-18, Math.min(18, -(p.x - width * 0.5) * 0.03)),
      vignetteStrength: 0.42
    })

    // Twinkling parallax starfield
    for (const s of STARFIELD) {
      const sx = (s.x * width - (p.x - width / 2) * 0.03 * s.layer + width) % width
      const sy = (s.y * height - (p.y - height / 2) * 0.03 * s.layer + height) % height
      const twinkle = 0.35 + Math.sin(t * 2.4 + s.twinkle) * 0.3
      ctx.fillStyle = palette.text
      ctx.globalAlpha = Math.max(0.12, twinkle)
      ctx.beginPath()
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Radial plasma shockwave rings
    for (const w of wavesRef.current) {
      ctx.strokeStyle = palette.accent
      ctx.globalAlpha = Math.max(0, w.life)
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2)
      ctx.stroke()

      ctx.strokeStyle = '#ffffff'
      ctx.globalAlpha = Math.max(0, w.life * 0.5)
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(w.x, w.y, Math.max(4, w.radius - 6), 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // ── Radiant Orbital Star Core ──
    const star = starRef.current
    ctx.save()
    ctx.translate(star.x, star.y)

    const starHalo = ctx.createRadialGradient(0, 0, 3, 0, 0, 34)
    starHalo.addColorStop(0, `${palette.accent}55`)
    starHalo.addColorStop(1, 'transparent')
    ctx.fillStyle = starHalo
    ctx.beginPath()
    ctx.arc(0, 0, 34, 0, Math.PI * 2)
    ctx.fill()

    // Counter-rotating orbital telemetry rings
    ctx.strokeStyle = `${palette.accent}88`
    ctx.lineWidth = 1.4
    ctx.save()
    ctx.rotate(t * 2.2)
    ctx.beginPath()
    ctx.ellipse(0, 0, 19, 8.5, 0.4, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    ctx.save()
    ctx.rotate(-t * 1.8)
    ctx.beginPath()
    ctx.ellipse(0, 0, 19, 8.5, -0.4, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // Glowing crystal star core
    ctx.rotate(t * 2.5)
    ctx.fillStyle = palette.accent
    ctx.beginPath()
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? 11.5 : 4.6
      const a = (Math.PI * i) / 4
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // ── Jagged Rotating Molten Asteroids with Fiery Comet Tails ──
    for (const m of asteroidsRef.current) {
      const spd = Math.hypot(m.vx, m.vy) || 1
      const ux = m.vx / spd
      const uy = m.vy / spd
      const tailLen = m.r * 3.4

      // Fiery reentry plasma tail
      const tailGrad = ctx.createLinearGradient(m.x, m.y, m.x - ux * tailLen, m.y - uy * tailLen)
      tailGrad.addColorStop(0, 'rgba(251, 146, 60, 0.72)')
      tailGrad.addColorStop(0.45, 'rgba(239, 68, 68, 0.36)')
      tailGrad.addColorStop(1, 'rgba(239, 68, 68, 0)')
      ctx.fillStyle = tailGrad
      const nx = -uy
      const ny = ux
      ctx.beginPath()
      ctx.moveTo(m.x + nx * m.r * 0.85, m.y + ny * m.r * 0.85)
      ctx.lineTo(m.x - ux * tailLen, m.y - uy * tailLen)
      ctx.lineTo(m.x - nx * m.r * 0.85, m.y - ny * m.r * 0.85)
      ctx.closePath()
      ctx.fill()

      // Jagged rocky asteroid hull
      ctx.save()
      ctx.translate(m.x, m.y)
      ctx.rotate(m.rot)
      const rockGrad = ctx.createRadialGradient(-m.r * 0.3, -m.r * 0.3, m.r * 0.1, 0, 0, m.r * 1.15)
      rockGrad.addColorStop(0, '#94a3b8')
      rockGrad.addColorStop(0.55, '#475569')
      rockGrad.addColorStop(1, '#1e293b')
      ctx.fillStyle = rockGrad
      ctx.strokeStyle = '#f97316'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      m.vertices.forEach((mult, idx) => {
        const a = (Math.PI * 2 * idx) / m.vertices.length
        const vx = Math.cos(a) * m.r * mult
        const vy = Math.sin(a) * m.r * mult
        if (idx === 0) ctx.moveTo(vx, vy)
        else ctx.lineTo(vx, vy)
      })
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Surface craters
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
      ctx.beginPath()
      ctx.arc(-m.r * 0.25, -m.r * 0.15, m.r * 0.24, 0, Math.PI * 2)
      ctx.arc(m.r * 0.28, m.r * 0.22, m.r * 0.17, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // Ship plasma thruster & explosion sparks
    for (const tr of trailRef.current) {
      ctx.fillStyle = tr.color
      ctx.globalAlpha = Math.max(0, tr.life * 1.7)
      ctx.beginPath()
      ctx.arc(tr.x, tr.y, tr.size * tr.life, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // ── Sculpted Twin-Wing Interceptor Starfighter ──
    const blinkOff =
      invulnRef.current > 0 && dashTimerRef.current <= 0 && Math.floor(t * 18) % 2 === 0
    if (!blinkOff) {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.angle)

      // Subtle dash shield bubble
      if (dashTimerRef.current > 0) {
        ctx.strokeStyle = palette.accent
        ctx.fillStyle = `${palette.accent}22`
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(0, 0, 24, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
      }

      // Twin vectoring afterburner exhaust cones with bright core shock-diamonds
      const thrusting = Math.hypot(p.vx, p.vy) > 30 || dashTimerRef.current > 0
      const flameLen =
        (thrusting ? 17 : 7) + Math.sin(t * 52) * 3.5 + (dashTimerRef.current > 0 ? 12 : 0)
      for (const wy of [-4.8, 4.8]) {
        const fGrad = ctx.createLinearGradient(-15, wy, -15 - flameLen, wy)
        fGrad.addColorStop(0, '#ffffff')
        fGrad.addColorStop(0.35, '#38bdf8')
        fGrad.addColorStop(0.7, palette.accent)
        fGrad.addColorStop(1, 'transparent')
        ctx.fillStyle = fGrad
        ctx.beginPath()
        ctx.moveTo(-14.5, wy - 2.4)
        ctx.lineTo(-14.5 - flameLen, wy)
        ctx.lineTo(-14.5, wy + 2.4)
        ctx.closePath()
        ctx.fill()
      }

      // Swept supersonic delta main wings with trailing ailerons
      ctx.fillStyle = '#475569'
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(9, 0)
      ctx.lineTo(-4, -21)
      ctx.lineTo(-10, -21)
      ctx.lineTo(-11, -7)
      ctx.lineTo(-11, 7)
      ctx.lineTo(-10, 21)
      ctx.lineTo(-4, 21)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Rear twin horizontal tail stabilizers
      ctx.fillStyle = '#334155'
      ctx.beginPath()
      ctx.moveTo(-10, -5)
      ctx.lineTo(-17, -12.5)
      ctx.lineTo(-20, -11)
      ctx.lineTo(-15, -4)
      ctx.lineTo(-15, 4)
      ctx.lineTo(-20, 11)
      ctx.lineTo(-17, 12.5)
      ctx.lineTo(-10, 5)
      ctx.closePath()
      ctx.fill()

      // Realistic aviation wingtip navigation lights (Red Port / Green Starboard)
      ctx.fillStyle = '#ef4444'
      ctx.beginPath()
      ctx.arc(-7.5, -20.5, 1.8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#22c55e'
      ctx.beginPath()
      ctx.arc(-7.5, 20.5, 1.8, 0, Math.PI * 2)
      ctx.fill()

      // Squadron accent chevrons on wings
      ctx.fillStyle = palette.accent
      ctx.fillRect(-7, -15, 3.2, 5.5)
      ctx.fillRect(-7, 9.5, 3.2, 5.5)

      // Blended-wing metallic fuselage + tapered nose radome
      const hullGrad = ctx.createLinearGradient(-16, -6, 24, 6)
      hullGrad.addColorStop(0, '#334155')
      hullGrad.addColorStop(0.5, '#cbd5e1')
      hullGrad.addColorStop(0.82, '#f8fafc')
      hullGrad.addColorStop(1, '#64748b')
      ctx.fillStyle = hullGrad
      ctx.beginPath()
      ctx.moveTo(25, 0)
      ctx.quadraticCurveTo(14, -5.2, 2, -6.2)
      ctx.lineTo(-15, -7)
      ctx.lineTo(-17, -4.5)
      ctx.lineTo(-14, 0)
      ctx.lineTo(-17, 4.5)
      ctx.lineTo(-15, 7)
      ctx.lineTo(2, 6.2)
      ctx.quadraticCurveTo(14, 5.2, 25, 0)
      ctx.closePath()
      ctx.fill()

      // Subtle dark nose radome cone & fuselage spine seam
      ctx.fillStyle = '#1e293b'
      ctx.beginPath()
      ctx.moveTo(25, 0)
      ctx.lineTo(18.5, -2.2)
      ctx.lineTo(18.5, 2.2)
      ctx.closePath()
      ctx.fill()

      // Sculpted teardrop tinted glass cockpit canopy + curved sky glint
      ctx.fillStyle = '#090e1a'
      ctx.beginPath()
      ctx.ellipse(6.5, 0, 7.2, 2.8, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(125, 211, 252, 0.58)'
      ctx.beginPath()
      ctx.ellipse(7.5, -0.7, 4.8, 1.1, -0.06, 0, Math.PI * 2)
      ctx.fill()

      // Twin dark titanium exhaust nozzles
      ctx.fillStyle = '#0f172a'
      ctx.fillRect(-16.5, -6.6, 3.2, 3.4)
      ctx.fillRect(-16.5, 3.2, 3.2, 3.4)

      ctx.restore()
    }

    // Subtle HUD cue (with dash cooldown indicator)
    ctx.font = '600 10px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.fillStyle = palette.sub
    ctx.fillText('WASD / ARROWS · SPACE TO HYPER-DASH', 20, 26)

    const dashReady = dashCooldownRef.current <= 0
    ctx.textAlign = 'right'
    ctx.fillStyle = dashReady ? palette.accent : palette.sub
    ctx.fillText(
      dashReady ? 'DASH READY' : `DASH ${dashCooldownRef.current.toFixed(1)}s`,
      width - 20,
      26
    )
  }, [])

  const engine = useGameEngine({
    gameId: 'dodge-storm',
    initialLives: 3,
    onReset: () => {
      const rect = canvasRef.current?.getBoundingClientRect()
      const w = rect?.width ?? 820
      const h = rect?.height ?? 480
      playerRef.current = { x: w / 2, y: h / 2, vx: 0, vy: 0, angle: -Math.PI / 2 }
      asteroidsRef.current = []
      trailRef.current = []
      wavesRef.current = []
      spawnTimerRef.current = 0
      invulnRef.current = 0
      dashTimerRef.current = 0
      dashCooldownRef.current = 0
      clockRef.current = 0
      placeStar(w, h)
      drawFrame()
    },
    onStart: () => {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (rect) {
        playerRef.current = {
          x: rect.width / 2,
          y: rect.height / 2,
          vx: 0,
          vy: 0,
          angle: -Math.PI / 2
        }
        placeStar(rect.width, rect.height)
      }
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      invulnRef.current = Math.max(0, invulnRef.current - dt)
      dashTimerRef.current = Math.max(0, dashTimerRef.current - dt)
      dashCooldownRef.current = Math.max(0, dashCooldownRef.current - dt)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 480
      const level = actions.getMetrics().level
      const palette = readCanvasPalette()

      let dx = 0
      let dy = 0
      if (keysRef.current.left) dx -= 1
      if (keysRef.current.right) dx += 1
      if (keysRef.current.up) dy -= 1
      if (keysRef.current.down) dy += 1

      const p = playerRef.current
      const speed = dashTimerRef.current > 0 ? 640 : 340
      if (dx !== 0 || dy !== 0) {
        const mag = Math.hypot(dx, dy)
        const targetVx = (dx / mag) * speed
        const targetVy = (dy / mag) * speed
        p.vx += (targetVx - p.vx) * Math.min(1, dt * 14)
        p.vy += (targetVy - p.vy) * Math.min(1, dt * 14)
        p.angle = Math.atan2(p.vy, p.vx)
      } else if (dashTimerRef.current > 0) {
        p.vx = Math.cos(p.angle) * speed
        p.vy = Math.sin(p.angle) * speed
      } else {
        p.vx *= Math.pow(0.08, dt)
        p.vy *= Math.pow(0.08, dt)
      }

      p.x = Math.max(22, Math.min(width - 22, p.x + p.vx * dt))
      p.y = Math.max(22, Math.min(height - 22, p.y + p.vy * dt))

      if (Math.hypot(p.vx, p.vy) > 45) {
        trailRef.current.push({
          x: p.x - Math.cos(p.angle) * 14 + (Math.random() - 0.5) * 4,
          y: p.y - Math.sin(p.angle) * 14 + (Math.random() - 0.5) * 4,
          vx: -Math.cos(p.angle) * 40,
          vy: -Math.sin(p.angle) * 40,
          life: 0.42,
          size: dashTimerRef.current > 0 ? 6 : 4,
          color: dashTimerRef.current > 0 ? '#ffffff' : palette.accent
        })
      }

      // Capture Star Core -> plasma shockwave blasts nearby asteroids outward!
      const star = starRef.current
      if (Math.hypot(p.x - star.x, p.y - star.y) < 30) {
        wavesRef.current.push({ x: star.x, y: star.y, radius: 14, life: 0.9 })
        for (let i = 0; i < 16; i += 1) {
          const a = (Math.PI * 2 * i) / 16
          trailRef.current.push({
            x: star.x,
            y: star.y,
            vx: Math.cos(a) * 150,
            vy: Math.sin(a) * 150,
            life: 0.5,
            size: 4.5,
            color: palette.accent
          })
        }
        for (const m of asteroidsRef.current) {
          const dist = Math.hypot(m.x - star.x, m.y - star.y)
          if (dist < 220 && dist > 1) {
            m.vx += ((m.x - star.x) / dist) * 230
            m.vy += ((m.y - star.y) / dist) * 230
          }
        }
        actions.registerHit()
        actions.completeWord('core', 28)
        placeStar(width, height)
      }

      // Spawn rotating molten asteroids from arena perimeter
      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 && asteroidsRef.current.length < 16 + level * 2) {
        const edge = Math.floor(Math.random() * 4)
        const mx = edge === 0 ? -18 : edge === 1 ? width + 18 : Math.random() * width
        const my = edge === 2 ? -18 : edge === 3 ? height + 18 : Math.random() * height
        const angle = Math.atan2(p.y - my, p.x - mx) + (Math.random() - 0.5) * 0.52
        const spd = 135 + (level - 1) * 17 + Math.random() * 75
        asteroidsRef.current.push({
          x: mx,
          y: my,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          r: 10 + Math.random() * 8,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 3.8,
          vertices: createAsteroidVertices(9)
        })
        spawnTimerRef.current = Math.max(0.3, 0.74 - (level - 1) * 0.04)
      }

      const kept: Asteroid[] = []
      for (const m of asteroidsRef.current) {
        m.x += m.vx * dt
        m.y += m.vy * dt
        m.rot += m.vrot * dt
        if (Math.hypot(p.x - m.x, p.y - m.y) < m.r * 0.85 + 12 && invulnRef.current <= 0) {
          invulnRef.current = 1.25
          for (let i = 0; i < 14; i += 1) {
            const a = (Math.PI * 2 * i) / 14
            trailRef.current.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(a) * 140,
              vy: Math.sin(a) * 140,
              life: 0.45,
              size: 4.5,
              color: palette.error
            })
          }
          actions.loseLife(1)
          continue
        }
        if (m.x > -60 && m.x < width + 60 && m.y > -60 && m.y < height + 60) kept.push(m)
      }
      asteroidsRef.current = kept

      trailRef.current = trailRef.current
        .map((tr) => ({
          ...tr,
          x: tr.x + tr.vx * dt,
          y: tr.y + tr.vy * dt,
          life: tr.life - dt
        }))
        .filter((tr) => tr.life > 0)

      wavesRef.current = wavesRef.current
        .map((w) => ({ ...w, radius: w.radius + 290 * dt, life: w.life - dt * 1.4 }))
        .filter((w) => w.life > 0)

      drawFrame()
    },
    onKey: (char) => {
      if (char === ' ') triggerDash()
    },
    onSpecialKey: () => undefined
  })

  useEffect(() => {
    if (engine.status !== 'playing') drawFrame()
  })

  useEffect(() => {
    const onResize = () => drawFrame()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [drawFrame])

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Steer your starfighter with WASD / Arrows · press Space to hyper-dash · capture Star Cores"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
