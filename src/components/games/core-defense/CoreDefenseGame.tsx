/**
 * Core Guard — Canvas 2D 360° Orbital Reactor Defense.
 * A rotating radar sweep monitors 4 cardinal approach vectors while incoming
 * armored drone missiles converge on your central reactor turret. Every keystroke
 * fires twin plasma beams with micro-knockback; clearing golden EMP drones
 * unleashes a full-arena shockwave that pushes back every active threat.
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

type Axis = 'north' | 'south' | 'east' | 'west'

interface Threat {
  id: number
  text: string
  typed: number
  axis: Axis
  /** Normalized radial distance from center (0.45 = perimeter, 0.095 = core impact). */
  dist: number
  speed: number
  isEmp: boolean
  hitFlash: number
}

interface LaserPulse {
  x1: number
  y1: number
  x2: number
  y2: number
  life: number
  color: string
}

interface Spark {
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
  maxRadius: number
  life: number
  color: string
}

interface ScorePopup {
  x: number
  y: number
  text: string
  life: number
  color: string
}

const AXES: Axis[] = ['north', 'south', 'east', 'west']
const CORE_DIST = 0.095

function axisAngle(axis: Axis): number {
  if (axis === 'north') return -Math.PI / 2
  if (axis === 'east') return 0
  if (axis === 'south') return Math.PI / 2
  return Math.PI
}

function threatXY(axis: Axis, dist: number, width: number, height: number) {
  const cx = width / 2
  const cy = height / 2
  const rx = width * dist
  const ry = height * dist
  if (axis === 'north') return { x: cx, y: cy - ry }
  if (axis === 'south') return { x: cx, y: cy + ry }
  if (axis === 'west') return { x: cx - rx, y: cy }
  return { x: cx + rx, y: cy }
}

export default function CoreDefenseGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('core-defense')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const threatsRef = useRef<Threat[]>([])
  const beamsRef = useRef<LaserPulse[]>([])
  const sparksRef = useRef<Spark[]>([])
  const wavesRef = useRef<Shockwave[]>([])
  const popupsRef = useRef<ScorePopup[]>([])
  const lockedRef = useRef<number | null>(null)
  const turretAngleRef = useRef(-Math.PI / 2)
  const targetAngleRef = useRef(-Math.PI / 2)
  const coreHitRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnTimerRef = useRef(0)
  const spawnCountRef = useRef(0)
  const clockRef = useRef(0)

  const spawnThreat = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = threatsRef.current
    if (active.length >= Math.min(6, 3 + Math.floor(level / 2))) return

    const outerAxes = new Set(active.filter((t) => t.dist > 0.34).map((t) => t.axis))
    const openAxes = AXES.filter((axis) => !outerAxes.has(axis))
    const pool = openAxes.length > 0 ? openAxes : AXES
    const axis = pool[Math.floor(Math.random() * pool.length)]

    const text = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeFirstLetters: active.map((t) => t.text[0] ?? ''),
      excludeWords: active.map((t) => t.text)
    })

    spawnCountRef.current += 1
    const isEmp = spawnCountRef.current % 7 === 0 && !active.some((t) => t.isEmp)
    const speed = (0.052 + (level - 1) * 0.009) * (0.9 + Math.random() * 0.2)

    threatsRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      axis,
      dist: 0.45,
      speed: isEmp ? speed * 1.08 : speed,
      isEmp,
      hitFlash: 0
    })
  }, [])

  const emitSparks = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.35
      const spd = 65 + Math.random() * 140
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.4 + Math.random() * 0.22,
        size: 2 + Math.random() * 2,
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
    const cx = width / 2
    const cy = height / 2
    const maxR = Math.min(width, height) * 0.46
    const t = clockRef.current

    ctx.clearRect(0, 0, width, height)

    // Deep space orbital defense backdrop
    const spaceGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, Math.max(width, height) * 0.72)
    spaceGrad.addColorStop(0, '#0f203c')
    spaceGrad.addColorStop(0.55, '#081124')
    spaceGrad.addColorStop(1, '#040712')
    ctx.fillStyle = spaceGrad
    ctx.fillRect(0, 0, width, height)

    // Subtle deep-space stars
    for (let i = 0; i < 42; i += 1) {
      const sx = ((i * 73 + 19) % 100) * (width / 100)
      const sy = ((i * 41 + 11) % 100) * (height / 100)
      const alpha = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.8 + i))
      ctx.fillStyle = `rgba(186, 230, 253, ${alpha})`
      ctx.beginPath()
      ctx.arc(sx, sy, 0.8 + (i % 3) * 0.45, 0, Math.PI * 2)
      ctx.fill()
    }

    // Armored hexagonal station superstructure rings
    ctx.save()
    ctx.translate(cx, cy)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)'
    ctx.lineWidth = 1.4
    for (const hexR of [maxR * 0.48, maxR * 0.86]) {
      ctx.beginPath()
      for (let i = 0; i < 6; i += 1) {
        const a = (Math.PI / 3) * i + Math.PI / 6
        const hx = Math.cos(a) * hexR
        const hy = Math.sin(a) * hexR
        if (i === 0) ctx.moveTo(hx, hy)
        else ctx.lineTo(hx, hy)
      }
      ctx.closePath()
      ctx.stroke()
    }
    ctx.restore()

    // Rotating tactical radar sweep wedge
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(t * 1.15)
    const sweepGrad = ctx.createRadialGradient(0, 0, 12, 0, 0, maxR)
    sweepGrad.addColorStop(0, `${palette.accent}24`)
    sweepGrad.addColorStop(1, `${palette.accent}00`)
    ctx.fillStyle = sweepGrad
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, maxR, -0.55, 0)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = `${palette.accent}60`
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(maxR, 0)
    ctx.stroke()
    ctx.restore()

    // Cardinal approach corridors & concentric range rings
    ctx.strokeStyle = `${palette.line}75`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, cy)
    ctx.lineTo(width, cy)
    ctx.moveTo(cx, 0)
    ctx.lineTo(cx, height)
    ctx.stroke()

    for (const rScale of [0.35, 0.65, 0.95]) {
      ctx.save()
      ctx.strokeStyle = `${palette.line}55`
      ctx.setLineDash(rScale < 0.7 ? [4, 6] : [])
      ctx.beginPath()
      ctx.arc(cx, cy, maxR * rScale, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // Cardinal compass labels
    ctx.font = '700 10px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = `${palette.sub}88`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('N', cx, 14)
    ctx.fillText('S', cx, height - 14)
    ctx.fillText('W', 16, cy)
    ctx.fillText('E', width - 16, cy)

    // Shockwaves (EMP & detonation rings)
    for (const w of wavesRef.current) {
      ctx.strokeStyle = w.color
      ctx.lineWidth = 2.4
      ctx.globalAlpha = Math.max(0, w.life)
      ctx.beginPath()
      ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Plasma laser beams
    for (const b of beamsRef.current) {
      ctx.save()
      ctx.strokeStyle = b.color
      ctx.lineWidth = 4
      ctx.globalAlpha = Math.max(0, b.life * 4.5)
      ctx.beginPath()
      ctx.moveTo(b.x1, b.y1)
      ctx.lineTo(b.x2, b.y2)
      ctx.stroke()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.moveTo(b.x1, b.y1)
      ctx.lineTo(b.x2, b.y2)
      ctx.stroke()
      ctx.restore()
    }

    // Central Reactor Shield Dome & Rotating Twin-Barrel Turret
    const coreColor = coreHitRef.current > 0 ? palette.error : palette.accent
    ctx.save()
    ctx.fillStyle = `${coreColor}18`
    ctx.beginPath()
    ctx.arc(cx, cy, 42 + Math.sin(t * 4) * 2, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = coreColor
    ctx.lineWidth = coreHitRef.current > 0 ? 3 : 1.8
    ctx.beginPath()
    ctx.arc(cx, cy, 34, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = palette.surface
    ctx.beginPath()
    ctx.arc(cx, cy, 26, 0, Math.PI * 2)
    ctx.fill()

    // Rotating plasma rail turret
    ctx.translate(cx, cy)
    ctx.rotate(turretAngleRef.current)
    ctx.fillStyle = palette.elevated
    ctx.strokeStyle = coreColor
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(0, 0, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    // Twin barrels
    ctx.fillStyle = coreColor
    ctx.fillRect(8, -5.5, 22, 3.2)
    ctx.fillRect(8, 2.3, 22, 3.2)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(0, 0, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Incoming Radial Threat Drones & Word Labels
    ctx.font = '600 14px "JetBrains Mono Variable", monospace'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'

    for (const threat of threatsRef.current) {
      const { x, y } = threatXY(threat.axis, threat.dist, width, height)
      const isLocked = threat.id === lockedRef.current
      const isClose = threat.dist < 0.2
      const heading = Math.atan2(cy - y, cx - x)

      // Drone nose craft pointing inward toward reactor
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(heading)
      ctx.fillStyle = threat.isEmp ? '#facc15' : isClose ? palette.error : palette.accent
      ctx.globalAlpha = 0.25
      ctx.beginPath()
      ctx.ellipse(-14, 0, 9, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1

      ctx.fillStyle = threat.hitFlash > 0 ? `${palette.accent}50` : palette.elevated
      ctx.strokeStyle = threat.isEmp
        ? '#facc15'
        : isLocked
          ? palette.accent
          : isClose
            ? palette.error
            : palette.line
      ctx.lineWidth = isLocked || threat.isEmp ? 2 : 1.25
      ctx.beginPath()
      ctx.moveTo(12, 0)
      ctx.lineTo(-8, -8)
      ctx.lineTo(-4, 0)
      ctx.lineTo(-8, 8)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()

      // Word card offset cleanly beside drone
      const labelY = threat.axis === 'north' ? y - 22 : threat.axis === 'south' ? y + 22 : y - 22
      const tw = ctx.measureText(threat.text).width
      const pw = tw + (threat.isEmp ? 36 : 18)
      ctx.fillStyle = palette.surface
      ctx.strokeStyle = threat.isEmp
        ? '#facc15'
        : isLocked
          ? palette.accent
          : isClose
            ? palette.error
            : palette.line
      ctx.lineWidth = isLocked || threat.isEmp ? 1.8 : 1
      ctx.beginPath()
      ctx.roundRect(x - pw / 2, labelY - 12, pw, 24, 7)
      ctx.fill()
      ctx.stroke()

      const startX = x - tw / 2 + (threat.isEmp ? 8 : 0)
      if (threat.isEmp) {
        ctx.font = '700 9px "JetBrains Mono Variable", monospace'
        ctx.fillStyle = '#facc15'
        ctx.fillText('EMP', x - pw / 2 + 6, labelY + 0.5)
        ctx.font = '600 14px "JetBrains Mono Variable", monospace'
      }

      const typedStr = threat.text.slice(0, threat.typed)
      const restStr = threat.text.slice(threat.typed)
      ctx.fillStyle = threat.isEmp ? '#facc15' : palette.accent
      ctx.fillText(typedStr, startX, labelY + 0.5)
      ctx.fillStyle = isLocked ? palette.text : isClose ? palette.error : palette.sub
      ctx.fillText(restStr, startX + ctx.measureText(typedStr).width, labelY + 0.5)
    }

    // Sparks
    for (const s of sparksRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life * 2)
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Score & EMP popups
    ctx.font = '700 13px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    for (const p of popupsRef.current) {
      ctx.fillStyle = p.color
      ctx.globalAlpha = Math.max(0, p.life * 1.4)
      ctx.fillText(p.text, p.x, p.y)
    }
    ctx.globalAlpha = 1
  }, [])

  const engine = useGameEngine({
    gameId: 'core-defense',
    initialLives: 4,
    onReset: () => {
      threatsRef.current = []
      beamsRef.current = []
      sparksRef.current = []
      wavesRef.current = []
      popupsRef.current = []
      lockedRef.current = null
      turretAngleRef.current = -Math.PI / 2
      targetAngleRef.current = -Math.PI / 2
      coreHitRef.current = 0
      spawnTimerRef.current = 0
      spawnCountRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      spawnThreat(actions)
      spawnTimerRef.current = 1.0
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      coreHitRef.current = Math.max(0, coreHitRef.current - dt * 2.5)

      // Smooth shortest-angle turret rotation
      let diff = targetAngleRef.current - turretAngleRef.current
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      turretAngleRef.current += diff * Math.min(1, dt * 18)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 480
      const level = actions.getMetrics().level
      const palette = readCanvasPalette()

      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 || threatsRef.current.length === 0) {
        spawnThreat(actions)
        spawnTimerRef.current = Math.max(0.95, 2.35 - (level - 1) * 0.14)
      }

      const survivors: Threat[] = []
      let breaches = 0
      for (const threat of threatsRef.current) {
        threat.dist -= threat.speed * dt
        threat.hitFlash = Math.max(0, threat.hitFlash - dt * 6)
        if (threat.dist <= CORE_DIST) {
          breaches += 1
          emitSparks(width / 2, height / 2, palette.error, 16)
          wavesRef.current.push({
            x: width / 2,
            y: height / 2,
            radius: 26,
            maxRadius: 95,
            life: 0.9,
            color: palette.error
          })
          if (lockedRef.current === threat.id) lockedRef.current = null
        } else {
          survivors.push(threat)
        }
      }
      threatsRef.current = survivors

      beamsRef.current = beamsRef.current
        .map((b) => ({ ...b, life: b.life - dt }))
        .filter((b) => b.life > 0)

      sparksRef.current = sparksRef.current
        .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
        .filter((s) => s.life > 0)

      wavesRef.current = wavesRef.current
        .map((w) => ({
          ...w,
          radius: w.radius + (w.maxRadius - w.radius) * Math.min(1, dt * 5.5),
          life: w.life - dt * 1.6
        }))
        .filter((w) => w.life > 0)

      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 42 * dt, life: p.life - dt }))
        .filter((p) => p.life > 0)

      if (breaches > 0) {
        coreHitRef.current = 1
        actions.loseLife(breaches)
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const active = threatsRef.current
      let target =
        lockedRef.current !== null ? active.find((t) => t.id === lockedRef.current) : undefined

      if (!target) {
        target = active.filter((t) => t.text[0] === char).sort((a, b) => a.dist - b.dist)[0]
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
      target.hitFlash = 1
      target.dist = Math.min(0.45, target.dist + 0.01)
      targetAngleRef.current = axisAngle(target.axis)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 480
      const palette = readCanvasPalette()
      const { x, y } = threatXY(target.axis, target.dist, width, height)
      const shotColor = target.isEmp ? '#facc15' : palette.accent

      beamsRef.current.push({ x1: width / 2, y1: height / 2, x2: x, y2: y, life: 0.18, color: shotColor })
      emitSparks(x, y, shotColor, 5)

      if (target.typed >= target.text.length) {
        const rangeBonus = Math.round((target.dist / 0.45) * 18) + (target.isEmp ? 25 : 0)
        const gained = actions.completeWord(target.text, rangeBonus)
        emitSparks(x, y, shotColor, 20)
        wavesRef.current.push({
          x,
          y,
          radius: 10,
          maxRadius: 60,
          life: 0.9,
          color: shotColor
        })
        popupsRef.current.push({
          x,
          y: y - 16,
          text: target.isEmp ? `EMP BLAST +${gained}` : `+${gained}`,
          life: 0.85,
          color: shotColor
        })

        // EMP drone blasts all remaining threats outward and plays powerup SFX!
        if (target.isEmp) {
          actions.playSfx('powerup')
          actions.announce('EMP Shockwave — All Threats Repelled!')
          wavesRef.current.push({
            x: width / 2,
            y: height / 2,
            radius: 30,
            maxRadius: Math.max(width, height) * 0.55,
            life: 1.0,
            color: '#facc15'
          })
          for (const other of active) {
            if (other.id !== target.id) {
              other.dist = Math.min(0.46, other.dist + 0.14)
            }
          }
        }

        threatsRef.current = active.filter((t) => t.id !== target!.id)
        lockedRef.current = null
        if (threatsRef.current.length === 0) spawnThreat(actions)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Defend the reactor core on all 4 vectors · clear golden EMP drones to push back all threats"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
