/**
 * Fire Leap — Full-bleed Canvas 2D side-scrolling hazard jumper.
 * Features the upgraded TypingZone cyber-runner protagonist, layered volcanic
 * parallax mountains, molten lava pits, glowing rolling magma orbs, metallic
 * floor spikes, hovering rotor drones, double-jump, and instant fast-slam.
 */

import { useCallback, useEffect, useRef } from 'react'
import {
  CanvasFxSystem,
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

const HAZARD_KINDS: HazardKind[] = ['fire', 'fireball', 'spikes', 'drone']

export default function FlameJumperGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('flame-jumper')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fxRef = useRef(new CanvasFxSystem())
  const hazardsRef = useRef<Hazard[]>([])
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

  const doJump = useCallback(() => {
    if (jumpsLeftRef.current <= 0) return
    const isDouble = jumpsLeftRef.current === 1
    duckTimerRef.current = 0
    fastSlamRef.current = false
    playerVyRef.current = isDouble ? 480 : 550
    jumpsLeftRef.current -= 1
    const rect = canvasRef.current?.getBoundingClientRect()
    if (rect) {
      const accent = readCanvasPalette().accent
      fxRef.current.burst(rect.width * 0.2, rect.height * 0.8 - playerYRef.current, [accent, '#ffffff'], {
        count: isDouble ? 14 : 9,
        kind: 'dust',
        gravity: 160
      })
      if (isDouble) {
        fxRef.current.ring(rect.width * 0.2, rect.height * 0.8 - playerYRef.current, accent, {
          startRadius: 8,
          expandSpeed: 120,
          duration: 0.28,
          lineWidth: 2
        })
      }
    }
  }, [])

  const doFastDropOrSlide = useCallback(() => {
    if (playerYRef.current > 2) {
      fastSlamRef.current = true
      playerVyRef.current = -1320
    } else {
      duckTimerRef.current = 0.45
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
    ctx.save()
    fxRef.current.applyCamera(ctx)
    ctx.fillStyle = palette.bg
    ctx.fillRect(-16, -16, width + 32, height + 32)

    // Warm horizon atmospheric glow
    const skyGlow = ctx.createLinearGradient(0, groundY - 170, 0, groundY)
    skyGlow.addColorStop(0, 'transparent')
    skyGlow.addColorStop(1, 'rgba(249, 115, 22, 0.08)')
    ctx.fillStyle = skyGlow
    ctx.fillRect(0, groundY - 170, width, 170)

    // Distant volcanic mountain parallax (2 depth layers)
    ctx.fillStyle = `${palette.line}45`
    ctx.beginPath()
    ctx.moveTo(0, groundY)
    for (let x = 0; x <= width + 140; x += 140) {
      const worldX = x + ((scrollRef.current * 0.09) % 280)
      const peak = 78 + Math.abs(Math.sin(worldX * 0.0055)) * 105
      ctx.lineTo(x, groundY - peak)
    }
    ctx.lineTo(width, groundY)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = `${palette.elevated}cc`
    ctx.beginPath()
    ctx.moveTo(0, groundY)
    for (let x = 0; x <= width + 110; x += 110) {
      const worldX = x + ((scrollRef.current * 0.18) % 220)
      const peak = 38 + Math.abs(Math.cos(worldX * 0.009)) * 68
      ctx.lineTo(x, groundY - peak)
    }
    ctx.lineTo(width, groundY)
    ctx.closePath()
    ctx.fill()

    // Foreground basalt deck with track ribs
    ctx.fillStyle = palette.surface
    ctx.fillRect(0, groundY, width, height - groundY)
    ctx.strokeStyle = palette.accent
    ctx.globalAlpha = 0.65
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(0, groundY)
    ctx.lineTo(width, groundY)
    ctx.stroke()
    ctx.globalAlpha = 1

    ctx.fillStyle = palette.line
    for (let gx = -(scrollRef.current % 68); gx < width; gx += 68) {
      ctx.fillRect(gx, groundY + 12, 24, 3)
      ctx.fillRect(gx + 10, groundY + 24, 14, 2)
    }

    // Hazards
    for (const h of hazardsRef.current) {
      const baseY = groundY - h.altitude
      if (h.kind === 'fire') {
        const f1 = Math.sin(t * 20 + h.id) * 6
        const f2 = Math.cos(t * 17 + h.id) * 5

        // Lava vent base plate
        ctx.fillStyle = '#292524'
        ctx.beginPath()
        ctx.roundRect(h.x - h.width * 0.56, baseY - 5, h.width * 1.12, 7, 3)
        ctx.fill()

        const glow = ctx.createRadialGradient(h.x, baseY - 14, 4, h.x, baseY - 14, h.width)
        glow.addColorStop(0, 'rgba(249,115,22,0.42)')
        glow.addColorStop(1, 'transparent')
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(h.x, baseY - 14, h.width, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#ea580c'
        ctx.beginPath()
        ctx.moveTo(h.x - h.width / 2, baseY - 2)
        ctx.quadraticCurveTo(h.x - h.width * 0.28, baseY - h.height - f1, h.x, baseY - h.height * 0.65)
        ctx.quadraticCurveTo(h.x + h.width * 0.28, baseY - h.height + f2, h.x + h.width / 2, baseY - 2)
        ctx.closePath()
        ctx.fill()

        ctx.fillStyle = '#facc15'
        ctx.beginPath()
        ctx.moveTo(h.x - h.width * 0.28, baseY - 2)
        ctx.quadraticCurveTo(h.x, baseY - h.height * 0.85 + f1 * 0.5, h.x + h.width * 0.28, baseY - 2)
        ctx.closePath()
        ctx.fill()
      } else if (h.kind === 'fireball') {
        const r = h.width / 2
        const cy = baseY - r - Math.abs(Math.sin(t * 7.5 + h.id)) * 16

        // Flame tail
        const tail = ctx.createLinearGradient(h.x - r, cy, h.x + r * 2.8, cy)
        tail.addColorStop(0, 'rgba(239, 68, 68, 0.7)')
        tail.addColorStop(1, 'rgba(249, 115, 22, 0)')
        ctx.fillStyle = tail
        ctx.beginPath()
        ctx.moveTo(h.x, cy - r * 0.85)
        ctx.lineTo(h.x + r * 2.8, cy)
        ctx.lineTo(h.x, cy + r * 0.85)
        ctx.closePath()
        ctx.fill()

        const orb = ctx.createRadialGradient(h.x - 3, cy - 3, 2, h.x, cy, r)
        orb.addColorStop(0, '#fef08a')
        orb.addColorStop(0.5, '#f97316')
        orb.addColorStop(1, '#b91c1c')
        ctx.fillStyle = orb
        ctx.beginPath()
        ctx.arc(h.x, cy, r, 0, Math.PI * 2)
        ctx.fill()
      } else if (h.kind === 'spikes') {
        const count = 3
        const sw = h.width / count
        ctx.fillStyle = '#1e293b'
        ctx.fillRect(h.x - h.width / 2 - 2, baseY - 4, h.width + 4, 4)
        for (let i = 0; i < count; i += 1) {
          const sx = h.x - h.width / 2 + i * sw
          ctx.fillStyle = palette.error
          ctx.beginPath()
          ctx.moveTo(sx, baseY - 3)
          ctx.lineTo(sx + sw / 2, baseY - h.height)
          ctx.lineTo(sx + sw, baseY - 3)
          ctx.closePath()
          ctx.fill()
          ctx.fillStyle = 'rgba(255,255,255,0.28)'
          ctx.beginPath()
          ctx.moveTo(sx + sw * 0.5, baseY - h.height)
          ctx.lineTo(sx + sw * 0.68, baseY - 3)
          ctx.lineTo(sx + sw * 0.5, baseY - 3)
          ctx.closePath()
          ctx.fill()
        }
      } else {
        // Hovering security hunter drone with spinning rotor blades & scanner beam
        const dy = baseY - h.height / 2 + Math.sin(t * 9 + h.id) * 4.5
        // Scanner cone pointing down-left
        const scan = ctx.createLinearGradient(h.x - 10, dy, h.x - 42, dy + 22)
        scan.addColorStop(0, `${palette.error}45`)
        scan.addColorStop(1, 'transparent')
        ctx.fillStyle = scan
        ctx.beginPath()
        ctx.moveTo(h.x - 12, dy)
        ctx.lineTo(h.x - 46, dy - 10)
        ctx.lineTo(h.x - 46, dy + 16)
        ctx.closePath()
        ctx.fill()

        // Rotor blur on top
        const rotorW = 14 + Math.abs(Math.sin(t * 48)) * 14
        ctx.strokeStyle = palette.sub
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(h.x - rotorW, dy - h.height / 2 - 4)
        ctx.lineTo(h.x + rotorW, dy - h.height / 2 - 4)
        ctx.stroke()

        // Drone chassis
        ctx.fillStyle = '#1e293b'
        ctx.strokeStyle = palette.error
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.roundRect(h.x - h.width / 2, dy - h.height / 2, h.width, h.height, 9)
        ctx.fill()
        ctx.stroke()

        // Glowing crimson optic eye
        ctx.fillStyle = palette.error
        ctx.beginPath()
        ctx.arc(h.x - 9, dy, 4.8, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(h.x - 10.5, dy - 1.2, 1.4, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // Realistic human parkour runner protagonist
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

    // Shared FX layer (dust puffs, slam shockwaves, sparks, floating clear popups)
    fxRef.current.render(ctx, t)
    ctx.restore()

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
      playerYRef.current = 0
      playerVyRef.current = 0
      jumpsLeftRef.current = 2
      fastSlamRef.current = false
      duckTimerRef.current = 0
      invulnRef.current = 0
      spawnDistRef.current = 0
      scrollRef.current = 0
      clockRef.current = 0
      fxRef.current.reset()
      drawFrame()
    },
    onStart: () => {
      spawnDistRef.current = 260
    },
    onTick: (dt, actions) => {
      const simDt = fxRef.current.step(dt)
      clockRef.current += simDt
      if (simDt === 0) {
        drawFrame()
        return
      }

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 900
      const groundY = (rect?.height ?? 500) * 0.8
      const px = width * 0.2
      const level = actions.getMetrics().level
      const speed = 300 + (level - 1) * 26

      scrollRef.current += speed * simDt
      duckTimerRef.current = Math.max(0, duckTimerRef.current - simDt)
      invulnRef.current = Math.max(0, invulnRef.current - simDt)

      if (playerYRef.current > 0 || playerVyRef.current > 0) {
        const gravity = fastSlamRef.current ? 3800 : 1550
        playerYRef.current += playerVyRef.current * simDt
        playerVyRef.current -= gravity * simDt
        if (playerYRef.current <= 0) {
          const slammed = fastSlamRef.current
          playerYRef.current = 0
          playerVyRef.current = 0
          jumpsLeftRef.current = 2
          fastSlamRef.current = false
          if (slammed) {
            const accent = readCanvasPalette().accent
            fxRef.current.triggerShake(0.55, 0, 1)
            fxRef.current.burst(px, groundY - 2, [accent, '#ffffff'], { count: 16, kind: 'spark' })
            fxRef.current.ring(px, groundY - 2, accent, { startRadius: 10, expandSpeed: 160, duration: 0.3 })
          }
        }
      }

      spawnDistRef.current -= speed * simDt
      if (spawnDistRef.current <= 0) {
        const kind = HAZARD_KINDS[Math.floor(Math.random() * HAZARD_KINDS.length)]
        hazardsRef.current.push({
          id: nextIdRef.current++,
          kind,
          x: width + 60,
          width: kind === 'fire' ? 48 : kind === 'drone' ? 48 : kind === 'spikes' ? 40 : 32,
          height: kind === 'fire' ? 44 : kind === 'drone' ? 22 : kind === 'spikes' ? 34 : 32,
          altitude: kind === 'drone' ? 42 : 0,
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
        h.x -= speed * simDt
        if (h.kind === 'fire' && Math.random() < 0.25) {
          fxRef.current.burst(h.x, groundY - h.height * 0.6, ['#f97316', '#fde047'], {
            count: 1,
            kind: 'ember',
            speedMin: 18,
            speedMax: 52
          })
        }

        const hLeft = h.x - h.width * 0.42
        const hRight = h.x + h.width * 0.42
        const hBottom = h.altitude
        const hTop = h.altitude + h.height * 0.85

        const overlap = pRight > hLeft && pLeft < hRight && pTop > hBottom && pBottom < hTop
        if (overlap && !h.hit && invulnRef.current <= 0) {
          h.hit = true
          invulnRef.current = 1.1
          const err = readCanvasPalette().error
          fxRef.current.triggerShake(0.95, -1, 0.3)
          fxRef.current.triggerHitStop(0.045)
          fxRef.current.burst(px, groundY - playerYRef.current - 22, [err, '#fca5a5'], { count: 18 })
          fxRef.current.popup(px, groundY - playerYRef.current - 58, '-1 SHIELD', err, true)
          actions.loseLife(1)
        } else if (!h.scored && !h.hit && hRight < pLeft) {
          h.scored = true
          actions.registerHit()
          actions.completeWord(h.kind, 15)
          fxRef.current.popup(px + 10, groundY - playerYRef.current - 62, '+15', readCanvasPalette().accent)
        }
        if (h.x > -80) kept.push(h)
      }
      hazardsRef.current = kept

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
