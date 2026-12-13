/**
 * Fire Leap — Full-bleed Canvas 2D side-scrolling fire & hazard jumper.
 * Features a layered illustrated cyber-runner character (hooded visor helmet,
 * jacket torso, articulated knees & boots, multi-segment flowing cape/scarf,
 * dynamic ground shadow), distant mountain parallax, animated fire pits,
 * fireballs, spikes, drones, double-jump, and instant Down-Arrow slam drop.
 */

import { useCallback, useEffect, useRef } from 'react'
import {
  drawTypingZoneHero,
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine
} from '../../../engine'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

type HazardKind = 'fire' | 'fireball' | 'spikes' | 'drone'

interface Hazard {
  id: number
  kind: HazardKind
  x: number
  width: number
  height: number
  altitude: number
  scored: boolean
  hit: boolean
}

interface Ember {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
  size: number
}

const HAZARD_KINDS: HazardKind[] = ['fire', 'fireball', 'spikes', 'drone']

export default function FlameJumperGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('flame-jumper')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hazardsRef = useRef<Hazard[]>([])
  const embersRef = useRef<Ember[]>([])
  const playerYRef = useRef(0)
  const playerVyRef = useRef(0)
  const jumpsLeftRef = useRef(2)
  const downHeldRef = useRef(false)
  const fastSlamRef = useRef(false)
  const duckTimerRef = useRef(0)
  const invulnRef = useRef(0)
  const spawnDistRef = useRef(0)
  const scrollRef = useRef(0)
  const nextIdRef = useRef(1)
  const clockRef = useRef(0)

  const spawnEmbers = useCallback((x: number, y: number, color: string, count = 10) => {
    for (let i = 0; i < count; i += 1) {
      embersRef.current.push({
        x: x + (Math.random() - 0.5) * 24,
        y,
        vx: -45 + (Math.random() - 0.5) * 110,
        vy: -55 - Math.random() * 125,
        life: 0.45 + Math.random() * 0.25,
        color,
        size: 2 + Math.random() * 2.4
      })
    }
  }, [])

  const doJump = useCallback(() => {
    if (jumpsLeftRef.current <= 0) return
    duckTimerRef.current = 0
    fastSlamRef.current = false
    playerVyRef.current = jumpsLeftRef.current === 2 ? 540 : 470
    jumpsLeftRef.current -= 1
    const rect = canvasRef.current?.getBoundingClientRect()
    if (rect) {
      spawnEmbers(
        rect.width * 0.2,
        rect.height * 0.8 - playerYRef.current,
        readCanvasPalette().accent,
        9
      )
    }
  }, [spawnEmbers])

  const doFastDropOrSlide = useCallback(() => {
    if (playerYRef.current > 2) {
      fastSlamRef.current = true
      playerVyRef.current = -1320
    } else {
      duckTimerRef.current = 0.42
    }
  }, [])

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') downHeldRef.current = true
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') downHeldRef.current = false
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
    const groundY = height * 0.8
    const px = width * 0.2
    const t = clockRef.current

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, width, height)

    // Atmospheric distant mountain ridge parallax
    ctx.fillStyle = `${palette.elevated}bb`
    ctx.beginPath()
    ctx.moveTo(0, groundY)
    for (let x = 0; x <= width + 120; x += 120) {
      const worldX = x + ((scrollRef.current * 0.14) % 240)
      const peak = 55 + Math.abs(Math.sin(worldX * 0.006)) * 95
      ctx.lineTo(x, groundY - peak)
    }
    ctx.lineTo(width, groundY)
    ctx.closePath()
    ctx.fill()

    // Ground volcanic/obsidian deck
    ctx.fillStyle = palette.surface
    ctx.fillRect(0, groundY, width, height - groundY)
    ctx.strokeStyle = palette.accent
    ctx.globalAlpha = 0.6
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(0, groundY)
    ctx.lineTo(width, groundY)
    ctx.stroke()
    ctx.globalAlpha = 1

    ctx.fillStyle = palette.line
    for (let gx = -(scrollRef.current % 72); gx < width; gx += 72) {
      ctx.fillRect(gx, groundY + 14, 26, 3)
    }

    // Hazards
    for (const h of hazardsRef.current) {
      const baseY = groundY - h.altitude
      if (h.kind === 'fire') {
        const f1 = Math.sin(t * 22 + h.id) * 6
        const f2 = Math.cos(t * 18 + h.id) * 5
        // Ambient heat glow
        const glow = ctx.createRadialGradient(h.x, baseY - 12, 4, h.x, baseY - 12, h.width * 0.9)
        glow.addColorStop(0, 'rgba(249,115,22,0.35)')
        glow.addColorStop(1, 'transparent')
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(h.x, baseY - 12, h.width * 0.9, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#ea580c'
        ctx.beginPath()
        ctx.moveTo(h.x - h.width / 2, baseY)
        ctx.quadraticCurveTo(
          h.x - h.width * 0.25,
          baseY - h.height - f1,
          h.x,
          baseY - h.height * 0.6
        )
        ctx.quadraticCurveTo(h.x + h.width * 0.25, baseY - h.height + f2, h.x + h.width / 2, baseY)
        ctx.closePath()
        ctx.fill()

        ctx.fillStyle = '#fde047'
        ctx.beginPath()
        ctx.moveTo(h.x - h.width * 0.28, baseY)
        ctx.quadraticCurveTo(h.x, baseY - h.height * 0.85 + f1 * 0.5, h.x + h.width * 0.28, baseY)
        ctx.closePath()
        ctx.fill()
      } else if (h.kind === 'fireball') {
        const r = h.width / 2
        const cy = baseY - r - Math.abs(Math.sin(t * 8 + h.id)) * 14
        ctx.fillStyle = 'rgba(249, 115, 22, 0.35)'
        ctx.beginPath()
        ctx.ellipse(h.x + 12, cy, r * 1.4, r * 0.9, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ef4444'
        ctx.beginPath()
        ctx.arc(h.x, cy, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#fef08a'
        ctx.beginPath()
        ctx.arc(h.x - 3, cy - 2, r * 0.48, 0, Math.PI * 2)
        ctx.fill()
      } else if (h.kind === 'spikes') {
        const count = 3
        const sw = h.width / count
        for (let i = 0; i < count; i += 1) {
          const sx = h.x - h.width / 2 + i * sw
          ctx.fillStyle = palette.error
          ctx.beginPath()
          ctx.moveTo(sx, baseY)
          ctx.lineTo(sx + sw / 2, baseY - h.height)
          ctx.lineTo(sx + sw, baseY)
          ctx.closePath()
          ctx.fill()
          ctx.fillStyle = 'rgba(255,255,255,0.22)'
          ctx.beginPath()
          ctx.moveTo(sx + sw * 0.5, baseY - h.height)
          ctx.lineTo(sx + sw * 0.65, baseY)
          ctx.lineTo(sx + sw * 0.5, baseY)
          ctx.closePath()
          ctx.fill()
        }
      } else {
        const dy = baseY - h.height / 2 + Math.sin(t * 10 + h.id) * 4
        ctx.fillStyle = palette.elevated
        ctx.strokeStyle = palette.error
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.roundRect(h.x - h.width / 2, dy - h.height / 2, h.width, h.height, 8)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = palette.error
        ctx.beginPath()
        ctx.arc(h.x - 7, dy, 4.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // Rising embers & landing dust
    for (const e of embersRef.current) {
      ctx.fillStyle = e.color
      ctx.globalAlpha = Math.max(0, e.life * 1.6)
      ctx.beginPath()
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Shared illustrated TypingZone hero character
    const inAir = playerYRef.current > 2
    const sliding = !inAir && (duckTimerRef.current > 0 || downHeldRef.current)
    const blinkOff = invulnRef.current > 0 && Math.floor(t * 18) % 2 === 0

    if (!blinkOff) {
      drawTypingZoneHero(ctx, {
        x: px,
        groundY,
        altitude: playerYRef.current,
        accent: palette.accent,
        bodyColor: palette.text,
        clock: t,
        sliding,
        slamming: fastSlamRef.current && inAir
      })
    }

    ctx.font = '600 10px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.fillStyle = palette.sub
    ctx.fillText('SPACE / ↑ JUMP (×2)   ·   ↓ FAST SLAM / SLIDE', 22, 28)
  }, [])

  const engine = useGameEngine({
    gameId: 'flame-jumper',
    initialLives: 3,
    onReset: () => {
      hazardsRef.current = []
      embersRef.current = []
      playerYRef.current = 0
      playerVyRef.current = 0
      jumpsLeftRef.current = 2
      fastSlamRef.current = false
      duckTimerRef.current = 0
      invulnRef.current = 0
      spawnDistRef.current = 0
      scrollRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: () => {
      spawnDistRef.current = 260
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 900
      const groundY = (rect?.height ?? 500) * 0.8
      const px = width * 0.2
      const level = actions.getMetrics().level
      const speed = 300 + (level - 1) * 26

      scrollRef.current += speed * dt
      duckTimerRef.current = Math.max(0, duckTimerRef.current - dt)
      invulnRef.current = Math.max(0, invulnRef.current - dt)

      if (playerYRef.current > 0 || playerVyRef.current > 0) {
        const gravity = fastSlamRef.current ? 3800 : 1550
        playerYRef.current += playerVyRef.current * dt
        playerVyRef.current -= gravity * dt
        if (playerYRef.current <= 0) {
          const slammed = fastSlamRef.current
          playerYRef.current = 0
          playerVyRef.current = 0
          jumpsLeftRef.current = 2
          fastSlamRef.current = false
          if (slammed) spawnEmbers(px, groundY - 2, readCanvasPalette().accent, 16)
        }
      }

      spawnDistRef.current -= speed * dt
      if (spawnDistRef.current <= 0) {
        const kind = HAZARD_KINDS[Math.floor(Math.random() * HAZARD_KINDS.length)]
        hazardsRef.current.push({
          id: nextIdRef.current++,
          kind,
          x: width + 60,
          width: kind === 'fire' ? 48 : kind === 'drone' ? 46 : kind === 'spikes' ? 40 : 32,
          height: kind === 'fire' ? 44 : kind === 'drone' ? 22 : kind === 'spikes' ? 34 : 32,
          altitude: kind === 'drone' ? 40 : 0,
          scored: false,
          hit: false
        })
        spawnDistRef.current = Math.max(245, 420 - (level - 1) * 16) + Math.random() * 140
      }

      const sliding = playerYRef.current <= 2 && (duckTimerRef.current > 0 || downHeldRef.current)
      const pH = sliding ? 24 : 52
      const pW = sliding ? 32 : 20
      const pLeft = px - pW / 2
      const pRight = px + pW / 2
      const pBottom = playerYRef.current
      const pTop = playerYRef.current + pH

      const kept: Hazard[] = []
      for (const h of hazardsRef.current) {
        h.x -= speed * dt
        if (h.kind === 'fire' && Math.random() < 0.28) {
          spawnEmbers(h.x, groundY - h.height * 0.6, '#f97316', 1)
        }

        const hLeft = h.x - h.width * 0.42
        const hRight = h.x + h.width * 0.42
        const hBottom = h.altitude
        const hTop = h.altitude + h.height * 0.85

        const overlap = pRight > hLeft && pLeft < hRight && pTop > hBottom && pBottom < hTop
        if (overlap && !h.hit && invulnRef.current <= 0) {
          h.hit = true
          invulnRef.current = 1.1
          spawnEmbers(px, groundY - playerYRef.current - 22, readCanvasPalette().error, 16)
          actions.loseLife(1)
        } else if (!h.scored && !h.hit && hRight < pLeft) {
          h.scored = true
          actions.registerHit()
          actions.completeWord(h.kind, 15)
        }
        if (h.x > -80) kept.push(h)
      }
      hazardsRef.current = kept

      embersRef.current = embersRef.current
        .map((e) => ({ ...e, x: e.x + e.vx * dt, y: e.y + e.vy * dt, life: e.life - dt }))
        .filter((e) => e.life > 0)

      drawFrame()
    },
    onKey: (char) => {
      if (char === ' ' || char === 'w') doJump()
      if (char === 's') doFastDropOrSlide()
    },
    onSpecialKey: (key) => {
      if (key === 'ArrowUp') doJump()
      if (key === 'ArrowDown') doFastDropOrSlide()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Space / ↑ / W to jump & double-jump · ↓ / S for instant fast-slam or low slide"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
