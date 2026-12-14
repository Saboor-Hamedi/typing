/**
 * Core Guard — Canvas 2D 360° Orbital Reactor Defense.
 * A rotating radar monitors 4 cardinal approach vectors while armored drone
 * interceptors converge on your central twin-autocannon turret. Every keystroke
 * fires real physical bullets with knockback and destroys one letter cleanly.
 */

import { useCallback, useEffect, useRef } from 'react'
import {
  CanvasFxSystem,
  drawWordPlaque,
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
  hp: number
  maxHp: number
  isEmp: boolean
  isBoss: boolean
}

const AXES: Axis[] = ['north', 'south', 'east', 'west']
const CORE_DIST = 0.095
const ULT_CHARGE_MAX = 5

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
  const fxRef = useRef(new CanvasFxSystem())

  const threatsRef = useRef<Threat[]>([])
  const lockedRef = useRef<number | null>(null)
  const turretAngleRef = useRef(-Math.PI / 2)
  const targetAngleRef = useRef(-Math.PI / 2)
  const recoilRef = useRef(0)
  const barrelFlipRef = useRef(0)
  const coreHitRef = useRef(0)
  const ultChargeRef = useRef(0)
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
    const isBoss = spawnCountRef.current % 7 === 0 && !active.some((t) => t.isBoss)
    const isEmp = !isBoss && spawnCountRef.current % 8 === 0 && !active.some((t) => t.isEmp)
    const speed = (0.052 + (level - 1) * 0.009) * (0.9 + Math.random() * 0.2)

    threatsRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      axis,
      dist: 0.45,
      speed: isBoss ? speed * 0.68 : isEmp ? speed * 1.08 : speed,
      hp: isBoss ? 2 : 1,
      maxHp: isBoss ? 2 : 1,
      isEmp,
      isBoss
    })
  }, [])

  const triggerNovaPulse = useCallback(
    (actions: GameEngineActions) => {
      if (ultChargeRef.current < ULT_CHARGE_MAX) return
      const active = threatsRef.current
      if (active.length === 0) return

      ultChargeRef.current = 0
      recoilRef.current = 1.4
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 480
      const cx = width / 2
      const cy = height / 2

      fxRef.current.ring(cx, cy, '#facc15', { startRadius: 28, expandSpeed: 360, duration: 0.8 })
      fxRef.current.ring(cx, cy, '#38bdf8', { startRadius: 18, expandSpeed: 280, duration: 0.7 })

      let totalGained = 0
      for (const threat of active) {
        const { x, y } = threatXY(threat.axis, threat.dist, width, height)
        fxRef.current.fireBullet({
          x: cx,
          y: cy,
          targetX: x,
          targetY: y,
          speed: 2400,
          color: '#facc15',
          caliber: 1.35,
          trailLen: 24
        })
        fxRef.current.burst(x, y, ['#facc15', '#38bdf8', '#ffffff'], { count: 22 })
        fxRef.current.ring(x, y, '#facc15', { startRadius: 10, expandSpeed: 205 })
        if (threat.isBoss) actions.reportBossKill()
        totalGained += actions.completeWord(threat.text, threat.isBoss ? 45 : 22)
      }

      threatsRef.current = []
      lockedRef.current = null
      fxRef.current.triggerShake(0.92)
      fxRef.current.triggerHitStop(0.05)
      fxRef.current.popup(cx, cy - 52, `NOVA PULSE · +${totalGained}`, '#facc15', true)
      actions.playSfx('powerup')
      actions.announce('Reactor Nova Pulse — All 4 Vectors Cleared!', 'powerup')
      spawnThreat(actions)
    },
    [spawnThreat]
  )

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
    const fx = fxRef.current

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    fx.applyCamera(ctx)

    // Deep space orbital defense backdrop
    const spaceGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, Math.max(width, height) * 0.72)
    spaceGrad.addColorStop(0, '#0f203c')
    spaceGrad.addColorStop(0.55, '#081124')
    spaceGrad.addColorStop(1, '#040712')
    ctx.fillStyle = spaceGrad
    ctx.fillRect(0, 0, width, height)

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

    // Cardinal approach corridors & concentric tactical range rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, cy)
    ctx.lineTo(width, cy)
    ctx.moveTo(cx, 0)
    ctx.lineTo(cx, height)
    ctx.stroke()

    ctx.font = '600 9px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    for (const [rScale, label] of [
      [0.35, '100M'],
      [0.65, '200M'],
      [0.95, '300M']
    ] as const) {
      ctx.save()
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)'
      ctx.setLineDash(rScale < 0.7 ? [4, 6] : [])
      ctx.beginPath()
      ctx.arc(cx, cy, maxR * rScale, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
      ctx.fillStyle = 'rgba(125, 211, 252, 0.55)'
      ctx.fillText(label, cx + 6, cy - maxR * rScale + 9)
    }

    ctx.font = '700 10px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = 'rgba(186, 230, 253, 0.7)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('N', cx, 14)
    ctx.fillText('S', cx, height - 14)
    ctx.fillText('W', 16, cy)
    ctx.fillText('E', width - 16, cy)

    // Central Reactor Shield Dome, Counter-Rotating Containment Rings & Twin-Autocannon Turret
    const coreColor = coreHitRef.current > 0 ? palette.error : '#38bdf8'
    const kick = recoilRef.current * 4.8
    ctx.save()
    ctx.fillStyle = coreHitRef.current > 0 ? 'rgba(239, 68, 68, 0.16)' : 'rgba(56, 189, 248, 0.14)'
    ctx.beginPath()
    ctx.arc(cx, cy, 44 + Math.sin(t * 4) * 2, 0, Math.PI * 2)
    ctx.fill()

    // Counter-rotating segmented plasma containment arcs
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(t * 0.9)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)'
    ctx.lineWidth = 2
    for (let a = 0; a < 3; a += 1) {
      const start = (Math.PI * 2 * a) / 3
      ctx.beginPath()
      ctx.arc(0, 0, 39, start, start + 0.85)
      ctx.stroke()
    }
    ctx.rotate(-t * 1.9)
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)'
    ctx.lineWidth = 1.4
    for (let a = 0; a < 4; a += 1) {
      const start = (Math.PI * 2 * a) / 4
      ctx.beginPath()
      ctx.arc(0, 0, 31, start, start + 0.55)
      ctx.stroke()
    }
    ctx.restore()

    ctx.strokeStyle = coreColor
    ctx.lineWidth = coreHitRef.current > 0 ? 3 : 1.8
    ctx.beginPath()
    ctx.arc(cx, cy, 34, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.arc(cx, cy, 26, 0, Math.PI * 2)
    ctx.fill()

    ctx.translate(cx, cy)
    ctx.rotate(turretAngleRef.current)
    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = coreColor
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(0, 0, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Twin autocannon barrels with recoil kickback
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(8 - kick, -6, 22, 3.4)
    ctx.fillRect(8 - kick, 2.6, 22, 3.4)
    ctx.fillStyle = '#475569'
    ctx.fillRect(24 - kick, -6.4, 6, 4.2)
    ctx.fillRect(24 - kick, 2.2, 6, 4.2)
    ctx.fillStyle = coreColor
    ctx.beginPath()
    ctx.arc(0, 0, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Pass 1: Incoming Radial Threat Drone bodies
    for (const threat of threatsRef.current) {
      const { x, y } = threatXY(threat.axis, threat.dist, width, height)
      const isLocked = threat.id === lockedRef.current
      const isClose = threat.dist < 0.2
      const heading = Math.atan2(cy - y, cx - x)
      const borderCol = threat.isEmp
        ? '#facc15'
        : isLocked
          ? palette.accent
          : isClose
            ? '#ef4444'
            : 'rgba(148, 163, 184, 0.45)'

      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(heading)
      if (threat.isBoss) {
        const damaged = threat.hp < threat.maxHp
        ctx.fillStyle = damaged ? '#fb923c' : '#facc15'
        ctx.globalAlpha = 0.28
        ctx.beginPath()
        ctx.ellipse(-20, -6, 11, 4.5, 0, 0, Math.PI * 2)
        ctx.ellipse(-20, 6, 11, 4.5, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1

        ctx.fillStyle = damaged ? '#334155' : '#1e293b'
        ctx.strokeStyle = isLocked ? '#38bdf8' : damaged ? '#fb923c' : '#facc15'
        ctx.lineWidth = 2.1
        ctx.beginPath()
        ctx.moveTo(21, 0)
        ctx.lineTo(6, -15)
        ctx.lineTo(-14, -13)
        ctx.lineTo(-9, 0)
        ctx.lineTo(-14, 13)
        ctx.lineTo(6, 15)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = damaged ? '#fb923c' : '#ef4444'
        ctx.beginPath()
        ctx.arc(4, 0, 4.2, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillStyle = threat.isEmp ? '#facc15' : isClose ? '#ef4444' : palette.accent
        ctx.globalAlpha = 0.24
        ctx.beginPath()
        ctx.ellipse(-14, 0, 9, 4, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalAlpha = 1

        ctx.fillStyle = '#1e293b'
        ctx.strokeStyle = borderCol
        ctx.lineWidth = isLocked || threat.isEmp ? 2 : 1.25
        ctx.beginPath()
        ctx.moveTo(13, 0)
        ctx.lineTo(-8, -8.5)
        ctx.lineTo(-4, 0)
        ctx.lineTo(-8, 8.5)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
      }
      ctx.restore()

      if (threat.isBoss) {
        const damaged = threat.hp < threat.maxHp
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
        ctx.fillRect(x - 18, y - 24, 36, 4.5)
        ctx.fillStyle = damaged ? '#fb923c' : '#facc15'
        ctx.fillRect(x - 17, y - 23, 34 * (threat.hp / threat.maxHp), 2.5)
      }
    }

    // Pass 2: Combat FX BEHIND word plaques
    fx.renderCombatFx(ctx, t)

    // Pass 3: Steady high-contrast word plaques always cleanly on top
    for (const threat of threatsRef.current) {
      const { x, y } = threatXY(threat.axis, threat.dist, width, height)
      const isLocked = threat.id === lockedRef.current
      const isClose = threat.dist < 0.2
      const borderCol = threat.isEmp
        ? '#facc15'
        : isLocked
          ? palette.accent
          : isClose
            ? '#ef4444'
            : 'rgba(148, 163, 184, 0.45)'

      const labelY = threat.axis === 'south' ? y + 25 : y - 25
      if (threat.isEmp) {
        ctx.save()
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#facc15'
        ctx.fillText('EMP', x, labelY - 17)
        ctx.restore()
      } else if (threat.isBoss) {
        ctx.save()
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = threat.hp < threat.maxHp ? '#fb923c' : '#facc15'
        ctx.fillText(threat.hp < threat.maxHp ? 'ARMOR CRACKED' : 'CARRIER BOSS ×2', x, labelY - 17)
        ctx.restore()
      }

      drawWordPlaque(ctx, {
        x,
        y: labelY,
        word: threat.text,
        typed: threat.typed,
        borderColor: threat.isBoss ? (threat.hp < threat.maxHp ? '#fb923c' : '#facc15') : borderCol,
        typedColor: threat.isEmp || threat.isBoss ? '#facc15' : '#fbbf24',
        restColor: isLocked ? '#ffffff' : isClose ? '#fca5a5' : '#cbd5e1',
        bgColor: 'rgba(7, 11, 20, 0.96)',
        fontSize: 14,
        minWidth: 42,
        highlighted: isLocked || threat.isEmp || threat.isBoss,
        destroyTyped: true
      })
    }

    // Pass 4: Shards & floating popups
    fx.renderOverlayFx(ctx)
    ctx.restore()

    // Compact top-left Nova Pulse HUD
    const ultReady = ultChargeRef.current >= ULT_CHARGE_MAX
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 11px "JetBrains Mono Variable", monospace'
    if (ultReady) {
      ctx.fillStyle = '#facc15'
      ctx.fillText('NOVA PULSE READY · PRESS SPACE', 18, 12)
    } else {
      ctx.fillStyle = '#94a3b8'
      ctx.fillText(`NOVA CHARGE: ${ultChargeRef.current}/${ULT_CHARGE_MAX}`, 18, 12)
      for (let i = 0; i < ULT_CHARGE_MAX; i += 1) {
        ctx.fillStyle = i < ultChargeRef.current ? '#38bdf8' : 'rgba(148, 163, 184, 0.24)'
        ctx.fillRect(18 + i * 20, 28, 16, 3)
      }
    }
    ctx.restore()
  }, [])

  const engine = useGameEngine({
    gameId: 'core-defense',
    initialLives: 4,
    onReset: () => {
      threatsRef.current = []
      lockedRef.current = null
      turretAngleRef.current = -Math.PI / 2
      targetAngleRef.current = -Math.PI / 2
      recoilRef.current = 0
      barrelFlipRef.current = 0
      coreHitRef.current = 0
      ultChargeRef.current = 0
      spawnTimerRef.current = 0
      spawnCountRef.current = 0
      clockRef.current = 0
      fxRef.current.reset()
      drawFrame()
    },
    onStart: (actions) => {
      spawnThreat(actions)
      spawnTimerRef.current = 1.0
      drawFrame()
    },
    onTick: (dt, actions) => {
      const simDt = fxRef.current.step(dt)
      clockRef.current += simDt
      if (simDt === 0) {
        drawFrame()
        return
      }

      recoilRef.current = Math.max(0, recoilRef.current - simDt * 12)
      coreHitRef.current = Math.max(0, coreHitRef.current - simDt * 2.5)

      let diff = targetAngleRef.current - turretAngleRef.current
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      turretAngleRef.current += diff * Math.min(1, simDt * 18)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 480
      const level = actions.getMetrics().level

      spawnTimerRef.current -= simDt
      if (spawnTimerRef.current <= 0 || threatsRef.current.length === 0) {
        spawnThreat(actions)
        spawnTimerRef.current = Math.max(0.95, 2.35 - (level - 1) * 0.14)
      }

      const survivors: Threat[] = []
      let breaches = 0
      for (const threat of threatsRef.current) {
        threat.dist -= threat.speed * simDt
        if (threat.dist <= CORE_DIST) {
          breaches += 1
          fxRef.current.burst(width / 2, height / 2, ['#ef4444', '#fca5a5'], { count: 18 })
          fxRef.current.ring(width / 2, height / 2, '#ef4444', {
            startRadius: 24,
            expandSpeed: 185
          })
          if (lockedRef.current === threat.id) lockedRef.current = null
        } else {
          survivors.push(threat)
        }
      }
      threatsRef.current = survivors

      if (breaches > 0) {
        coreHitRef.current = 1
        fxRef.current.triggerShake(0.85)
        fxRef.current.triggerHitStop(0.04)
        actions.loseLife(breaches)
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      if (char === ' ') {
        triggerNovaPulse(actions)
        drawFrame()
        return
      }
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

      const destroyedChar = target.text[target.typed]
      actions.registerHit()
      target.typed += 1
      targetAngleRef.current = axisAngle(target.axis)
      turretAngleRef.current = targetAngleRef.current
      recoilRef.current = 1
      barrelFlipRef.current = 1 - barrelFlipRef.current

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 480
      const cx = width / 2
      const cy = height / 2
      const { x, y } = threatXY(target.axis, target.dist, width, height)
      const angle = targetAngleRef.current
      const nx = Math.cos(angle)
      const ny = Math.sin(angle)
      const side = barrelFlipRef.current === 0 ? 1 : -1
      const px = -ny * 4.2 * side
      const py = nx * 4.2 * side
      const bulletColor = target.isEmp ? '#facc15' : '#fbbf24'

      fxRef.current.fireBullet({
        x: cx + nx * 28 + px,
        y: cy + ny * 28 + py,
        targetX: x,
        targetY: y,
        speed: 2150,
        color: bulletColor,
        caliber: 1.0
      })

      const labelY = target.axis === 'south' ? y + 25 : y - 25
      fxRef.current.destroyLetter(x, labelY - 2, destroyedChar, bulletColor, 14)

      if (target.typed >= target.text.length) {
        if (target.hp > 1) {
          target.hp -= 1
          target.typed = 0
          target.dist = Math.min(0.45, target.dist + 0.08)
          target.text = actions.nextWord({
            minLength: 5,
            maxLength: 8,
            excludeFirstLetters: active.map((t) => t.text[0] ?? ''),
            excludeWords: active.map((t) => t.text)
          })
          fxRef.current.burst(x, y, ['#fb923c', '#facc15', '#ffffff'], { count: 18 })
          fxRef.current.ring(x, y, '#fb923c', { startRadius: 12, expandSpeed: 175 })
          fxRef.current.triggerShake(0.38, -nx, -ny)
          fxRef.current.popup(x, y - 18, 'ARMOR CRACKED!', '#fb923c', true)
          actions.playSfx('powerup')
          drawFrame()
          return
        }

        const rangeBonus =
          Math.round((target.dist / 0.45) * 18) + (target.isBoss ? 55 : target.isEmp ? 25 : 0)
        const gained = actions.completeWord(target.text, rangeBonus)
        ultChargeRef.current = Math.min(ULT_CHARGE_MAX, ultChargeRef.current + 1)
        const heavy = target.isBoss || target.isEmp
        const burstCol = heavy ? '#facc15' : '#38bdf8'

        fxRef.current.burst(x, y, [burstCol, '#fbbf24', '#ffffff'], { count: heavy ? 28 : 18 })
        fxRef.current.ring(x, y, burstCol, { startRadius: 10, expandSpeed: heavy ? 215 : 180 })
        fxRef.current.triggerShake(heavy ? 0.72 : 0.34, -nx, -ny)
        if (heavy) fxRef.current.triggerHitStop(0.042)
        if (target.isBoss) actions.reportBossKill()
        fxRef.current.popup(
          x,
          y - 16,
          target.isBoss
            ? `CARRIER DESTROYED +${gained}`
            : target.isEmp
              ? `EMP BLAST +${gained}`
              : `+${gained}`,
          heavy ? '#facc15' : '#fbbf24',
          heavy
        )

        if (target.isEmp) {
          actions.playSfx('powerup')
          actions.announce('EMP Shockwave — All Threats Repelled!')
          fxRef.current.ring(cx, cy, '#facc15', {
            startRadius: 30,
            expandSpeed: 280,
            duration: 0.75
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
      footerHint="Crack 2-stage Carrier Bosses · 5 kills charge Spacebar 360° Nova Pulse · EMP drones repel all vectors"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
