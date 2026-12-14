/**
 * Wordfall — Orbital Meteor Interceptor (Canvas 2D).
 * Burning atmospheric meteors descend toward a curved planetary shield dome.
 * A rotating ground defense turret tracks the locked word, firing live tracer
 * laser bolts on every keystroke and detonating meteors in mid-air.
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

interface MeteorWord {
  id: number
  text: string
  typed: number
  xRatio: number
  y: number
  speed: number
  radius: number
  spin: number
  isEmp?: boolean
}

interface LaserBolt {
  x1: number
  y1: number
  x2: number
  y2: number
  life: number
  color?: string
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
}

interface ShockRing {
  x: number
  y: number
  radius: number
  life: number
  color: string
}

interface ScorePopup {
  x: number
  y: number
  text: string
  life: number
}

const STARS = Array.from({ length: 48 }, (_, i) => ({
  x: (i * 41 + 13) % 100,
  y: (i * 29 + 7) % 82,
  r: 0.7 + (i % 3) * 0.55,
  twinkle: i * 1.1
}))

const LANES = [0.14, 0.28, 0.42, 0.56, 0.7, 0.85]

export default function FallingWordsGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('falling-words')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const meteorsRef = useRef<MeteorWord[]>([])
  const boltsRef = useRef<LaserBolt[]>([])
  const sparksRef = useRef<Spark[]>([])
  const ringsRef = useRef<ShockRing[]>([])
  const popupsRef = useRef<ScorePopup[]>([])
  const lockedRef = useRef<number | null>(null)
  const turretAngleRef = useRef(-Math.PI / 2)
  const recoilRef = useRef(0)
  const shieldHitRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnCountRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)
  const overdriveRef = useRef(false)

  const spawnMeteor = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = meteorsRef.current
    const maxConcurrent = Math.min(7, 3 + Math.floor(level / 2))
    if (active.length >= maxConcurrent) return

    const text = actions.nextWord({
      minLength: level <= 2 ? 3 : 4,
      maxLength: Math.min(11, 6 + level),
      excludeFirstLetters: active.map((w) => w.text[0] ?? ''),
      excludeWords: active.map((w) => w.text)
    })

    const topBusy = active.filter((w) => w.y < 120)
    const openLanes = LANES.filter((lane) => topBusy.every((w) => Math.abs(w.xRatio - lane) >= 0.12))
    const pool = openLanes.length > 0 ? openLanes : LANES
    const xRatio = pool[Math.floor(Math.random() * pool.length)]
    const speed = (38 + (level - 1) * 7.5) * (0.9 + Math.random() * 0.24)
    spawnCountRef.current += 1
    const isEmp = spawnCountRef.current % 7 === 0 && !active.some((m) => m.isEmp)

    meteorsRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      xRatio,
      y: 20,
      speed: isEmp ? speed * 0.92 : speed,
      radius: 13 + Math.min(6, text.length * 0.55),
      spin: Math.random() * Math.PI * 2,
      isEmp
    })
  }, [])

  const emitExplosion = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.35
      const spd = 60 + Math.random() * 140
      const life = 0.4 + Math.random() * 0.32
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        size: 1.8 + Math.random() * 2.4,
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
    const t = clockRef.current
    const shieldY = height - 48
    const turretX = width / 2
    const turretY = height - 22

    ctx.clearRect(0, 0, width, height)

    // Rich orbital deep-space sky with nebula clouds and glowing Earth limb
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height)
    bgGrad.addColorStop(0, '#040714')
    bgGrad.addColorStop(0.55, '#0b1430')
    bgGrad.addColorStop(0.86, '#10244a')
    bgGrad.addColorStop(1, '#14335e')
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, width, height)

    // Cosmic indigo & teal nebula clouds
    const neb1 = ctx.createRadialGradient(width * 0.22, height * 0.26, 10, width * 0.22, height * 0.26, width * 0.36)
    neb1.addColorStop(0, 'rgba(99, 102, 241, 0.22)')
    neb1.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)')
    neb1.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = neb1
    ctx.fillRect(0, 0, width, height)

    const neb2 = ctx.createRadialGradient(width * 0.78, height * 0.34, 12, width * 0.78, height * 0.34, width * 0.32)
    neb2.addColorStop(0, 'rgba(168, 85, 247, 0.18)')
    neb2.addColorStop(0.6, 'rgba(14, 165, 233, 0.07)')
    neb2.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = neb2
    ctx.fillRect(0, 0, width, height)

    // Distant ringed gas planet in upper right orbit
    ctx.save()
    const px = width * 0.84
    const py = height * 0.2
    const pGrad = ctx.createRadialGradient(px - 7, py - 6, 3, px, py, 24)
    pGrad.addColorStop(0, '#93c5fd')
    pGrad.addColorStop(0.55, '#3b82f6')
    pGrad.addColorStop(1, '#1e1b4b')
    ctx.fillStyle = pGrad
    ctx.globalAlpha = 0.55
    ctx.beginPath()
    ctx.arc(px, py, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.ellipse(px, py, 40, 10, -0.28, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // Crisp twinkling starfield
    for (const s of STARS) {
      const alpha = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + s.twinkle))
      ctx.fillStyle = '#e0f2fe'
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.arc((s.x / 100) * width, (s.y / 100) * height, s.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Glowing planetary atmosphere horizon curve behind the shield
    ctx.save()
    const earthR = Math.max(width * 1.15, 760)
    const earthCy = height + earthR - 64
    const atmoGrad = ctx.createRadialGradient(width / 2, earthCy, earthR - 18, width / 2, earthCy, earthR + 42)
    atmoGrad.addColorStop(0, 'rgba(14, 165, 233, 0.38)')
    atmoGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)')
    atmoGrad.addColorStop(1, 'rgba(56, 189, 248, 0)')
    ctx.fillStyle = atmoGrad
    ctx.beginPath()
    ctx.arc(width / 2, earthCy, earthR + 42, Math.PI * 1.15, Math.PI * 1.85)
    ctx.fill()
    ctx.restore()

    // Curved planetary energy shield dome along bottom
    ctx.save()
    const shieldColor = shieldHitRef.current > 0 ? palette.error : palette.accent
    ctx.strokeStyle = shieldColor
    ctx.lineWidth = shieldHitRef.current > 0 ? 3 : 1.75
    ctx.globalAlpha = shieldHitRef.current > 0 ? 0.9 : 0.45
    ctx.beginPath()
    ctx.moveTo(0, height - 24)
    ctx.quadraticCurveTo(width / 2, shieldY - 14, width, height - 24)
    ctx.stroke()

    const domeGrad = ctx.createLinearGradient(0, shieldY - 12, 0, height)
    domeGrad.addColorStop(0, `${shieldColor}22`)
    domeGrad.addColorStop(1, `${shieldColor}04`)
    ctx.fillStyle = domeGrad
    ctx.lineTo(width, height)
    ctx.lineTo(0, height)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Laser tracer bolts
    for (const b of boltsRef.current) {
      ctx.save()
      ctx.strokeStyle = b.color ?? palette.accent
      ctx.lineWidth = 2.6
      ctx.globalAlpha = Math.max(0, b.life * 4.2)
      ctx.beginPath()
      ctx.moveTo(b.x1, b.y1)
      ctx.lineTo(b.x2, b.y2)
      ctx.stroke()

      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(b.x1, b.y1)
      ctx.lineTo(b.x2, b.y2)
      ctx.stroke()
      ctx.restore()
    }

    // Expanding blast rings
    for (const r of ringsRef.current) {
      ctx.strokeStyle = r.color
      ctx.lineWidth = 2.2
      ctx.globalAlpha = Math.max(0, r.life)
      ctx.beginPath()
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Descending atmospheric meteors + word labels
    ctx.font = '600 14px "JetBrains Mono Variable", monospace'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'

    for (const m of meteorsRef.current) {
      const x = m.xRatio * width
      const y = m.y
      const isLocked = m.id === lockedRef.current
      const isDanger = y >= shieldY - 90
      const empColor = '#f2c14e'
      const coreTint = m.isEmp ? empColor : isDanger ? palette.error : palette.accent

      // Re-entry plasma flame tail
      const tailLen = 36 + m.speed * 0.25
      const tailGrad = ctx.createLinearGradient(x, y - tailLen, x, y)
      tailGrad.addColorStop(0, `${coreTint}00`)
      tailGrad.addColorStop(0.55, `${coreTint}38`)
      tailGrad.addColorStop(1, `${coreTint}92`)
      ctx.fillStyle = tailGrad
      ctx.beginPath()
      ctx.moveTo(x, y - tailLen)
      ctx.lineTo(x + m.radius * 0.8, y)
      ctx.lineTo(x - m.radius * 0.8, y)
      ctx.closePath()
      ctx.fill()

      // Pulsing golden EMP halo
      if (m.isEmp) {
        ctx.save()
        ctx.strokeStyle = empColor
        ctx.lineWidth = 1.6
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 7)
        ctx.beginPath()
        ctx.arc(x, y, m.radius + 8, 0, Math.PI * 2)
        ctx.stroke()
        ctx.font = '700 9px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = empColor
        ctx.fillText('EMP', x, y - m.radius - 11)
        ctx.restore()
      }

      // Rotating faceted rocky meteor core
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(m.spin + t * 1.1)
      ctx.beginPath()
      const sides = 7
      for (let i = 0; i < sides; i += 1) {
        const a = (Math.PI * 2 * i) / sides
        const rad = m.radius * (0.82 + ((i * 7) % 3) * 0.12)
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad)
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
      }
      ctx.closePath()
      ctx.fillStyle = m.isEmp ? '#422006' : palette.elevated
      ctx.fill()
      ctx.lineWidth = isLocked || m.isEmp ? 2 : 1.25
      ctx.strokeStyle = m.isEmp ? empColor : isLocked ? palette.accent : isDanger ? palette.error : palette.line
      ctx.stroke()
      ctx.restore()

      // Targeting reticle around locked meteor
      if (isLocked) {
        ctx.save()
        ctx.strokeStyle = m.isEmp ? empColor : palette.accent
        ctx.lineWidth = 1.4
        ctx.globalAlpha = 0.85
        const rr = m.radius + 7 + Math.sin(t * 8) * 1.5
        ctx.beginPath()
        ctx.arc(x, y, rr, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      // Crisp word tag seated below meteor core
      ctx.font = '600 14px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'left'
      const labelY = y + m.radius + 16
      const tw = ctx.measureText(m.text).width
      const pw = tw + 18
      ctx.fillStyle = palette.surface
      ctx.strokeStyle = m.isEmp ? empColor : isLocked ? palette.accent : isDanger ? palette.error : palette.line
      ctx.lineWidth = isLocked || m.isEmp ? 1.8 : 1
      ctx.beginPath()
      ctx.roundRect(x - pw / 2, labelY - 12, pw, 24, 7)
      ctx.fill()
      ctx.stroke()

      const typedStr = m.text.slice(0, m.typed)
      const restStr = m.text.slice(m.typed)
      const sx = x - tw / 2
      ctx.fillStyle = m.isEmp ? empColor : palette.accent
      ctx.fillText(typedStr, sx, labelY + 0.5)
      ctx.fillStyle = isLocked ? palette.text : isDanger ? palette.error : palette.sub
      ctx.fillText(restStr, sx + ctx.measureText(typedStr).width, labelY + 0.5)
    }

    // Ground interceptor turret at bottom center
    ctx.save()
    ctx.translate(turretX, turretY)
    ctx.rotate(turretAngleRef.current)
    const kick = recoilRef.current * 5
    // Twin railgun barrels
    ctx.fillStyle = palette.text
    ctx.fillRect(6 - kick, -5, 18, 3.2)
    ctx.fillRect(6 - kick, 1.8, 18, 3.2)
    ctx.fillStyle = palette.accent
    ctx.fillRect(19 - kick, -5, 5, 3.2)
    ctx.fillRect(19 - kick, 1.8, 5, 3.2)
    ctx.restore()

    // Turret dome base
    ctx.fillStyle = palette.surface
    ctx.strokeStyle = palette.accent
    ctx.lineWidth = 1.75
    ctx.beginPath()
    ctx.arc(turretX, turretY + 2, 14, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = palette.accent
    ctx.beginPath()
    ctx.arc(turretX, turretY - 1, 4, 0, Math.PI * 2)
    ctx.fill()

    // Sparks
    for (const s of sparksRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife)
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Score popups
    ctx.font = '700 13px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    for (const pop of popupsRef.current) {
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = Math.max(0, pop.life * 1.4)
      ctx.fillText(pop.text, pop.x, pop.y)
    }
    ctx.globalAlpha = 1
  }, [])

  const engine = useGameEngine({
    gameId: 'falling-words',
    initialLives: 4,
    onReset: () => {
      meteorsRef.current = []
      boltsRef.current = []
      sparksRef.current = []
      ringsRef.current = []
      popupsRef.current = []
      lockedRef.current = null
      turretAngleRef.current = -Math.PI / 2
      recoilRef.current = 0
      shieldHitRef.current = 0
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      overdriveRef.current = false
      drawFrame()
    },
    onStart: (actions) => {
      spawnMeteor(actions)
      spawnTimerRef.current = 0.85
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      recoilRef.current = Math.max(0, recoilRef.current - dt * 6)
      shieldHitRef.current = Math.max(0, shieldHitRef.current - dt * 2.5)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 800
      const height = rect?.height ?? 480
      const shieldY = height - 48
      const level = actions.getMetrics().level
      const palette = readCanvasPalette()

      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 || meteorsRef.current.length === 0) {
        spawnMeteor(actions)
        spawnTimerRef.current = Math.max(0.85, 2.25 - (level - 1) * 0.15)
      }

      const survivors: MeteorWord[] = []
      let breaches = 0
      for (const m of meteorsRef.current) {
        m.y += m.speed * dt
        if (m.y + m.radius >= shieldY) {
          breaches += 1
          const mx = m.xRatio * width
          emitExplosion(mx, shieldY, palette.error, 16)
          ringsRef.current.push({ x: mx, y: shieldY, radius: 10, life: 0.9, color: palette.error })
          if (lockedRef.current === m.id) lockedRef.current = null
        } else {
          survivors.push(m)
        }
      }
      meteorsRef.current = survivors

      // Smoothly aim turret at locked meteor (or lowest threat)
      const aimTarget =
        (lockedRef.current !== null
          ? survivors.find((m) => m.id === lockedRef.current)
          : undefined) ?? [...survivors].sort((a, b) => b.y - a.y)[0]
      if (aimTarget) {
        const desired = Math.atan2(aimTarget.y - (height - 22), aimTarget.xRatio * width - width / 2)
        turretAngleRef.current += (desired - turretAngleRef.current) * Math.min(1, dt * 14)
      }

      boltsRef.current = boltsRef.current
        .map((b) => ({ ...b, life: b.life - dt }))
        .filter((b) => b.life > 0)

      sparksRef.current = sparksRef.current
        .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
        .filter((s) => s.life > 0)

      ringsRef.current = ringsRef.current
        .map((r) => ({ ...r, radius: r.radius + 115 * dt, life: r.life - dt * 1.6 }))
        .filter((r) => r.life > 0)

      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 46 * dt, life: p.life - dt }))
        .filter((p) => p.life > 0)

      if (breaches > 0) {
        shieldHitRef.current = 1
        actions.loseLife(breaches)
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const active = meteorsRef.current
      let target =
        lockedRef.current !== null ? active.find((w) => w.id === lockedRef.current) : undefined

      if (!target) {
        target = active.filter((w) => w.text[0] === char).sort((a, b) => b.y - a.y)[0]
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

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 800
      const height = rect?.height ?? 480
      const shieldY = height - 48
      const palette = readCanvasPalette()
      const tx = target.xRatio * width
      const ty = target.y
      const turretX = width / 2
      const turretY = height - 22

      const angle = Math.atan2(ty - turretY, tx - turretX)
      turretAngleRef.current = angle
      recoilRef.current = 1
      const isOverdrive = actions.getMetrics().combo >= 8
      overdriveRef.current = isOverdrive
      const boltColor = target.isEmp ? '#f2c14e' : isOverdrive ? '#f2c14e' : palette.accent

      if (isOverdrive) {
        const px = -Math.sin(angle) * 5
        const py = Math.cos(angle) * 5
        boltsRef.current.push(
          { x1: turretX + px, y1: turretY + py, x2: tx + px * 0.5, y2: ty + py * 0.5, life: 0.24, color: boltColor },
          { x1: turretX - px, y1: turretY - py, x2: tx - px * 0.5, y2: ty - py * 0.5, life: 0.24, color: boltColor }
        )
      } else {
        boltsRef.current.push({ x1: turretX, y1: turretY, x2: tx, y2: ty, life: 0.22, color: boltColor })
      }
      emitExplosion(tx, ty, boltColor, 5)

      if (target.typed >= target.text.length) {
        const altitudeBonus = Math.max(0, Math.round(((shieldY - ty) / shieldY) * 18))
        const empBonus = target.isEmp ? 35 : 0
        const gained = actions.completeWord(target.text, altitudeBonus + empBonus)
        const burstColor = target.isEmp ? '#f2c14e' : palette.accent
        emitExplosion(tx, ty, burstColor, target.isEmp ? 34 : 22)
        ringsRef.current.push({ x: tx, y: ty, radius: 14, life: target.isEmp ? 1.35 : 0.9, color: burstColor })

        const remaining = active.filter((w) => w.id !== target!.id)
        if (target.isEmp) {
          for (const other of remaining) {
            other.y = Math.max(24, other.y - 95)
          }
          ringsRef.current.push({ x: tx, y: ty, radius: 36, life: 1.5, color: '#f2c14e' })
          actions.playSfx('powerup')
          actions.announce('EMP Shockwave · Meteors Repelled!', 'powerup')
          popupsRef.current.push({ x: tx, y: ty - 14, text: `EMP +${gained}`, life: 1.0 })
        } else {
          popupsRef.current.push({ x: tx, y: ty - 14, text: `+${gained}`, life: 0.8 })
        }

        meteorsRef.current = remaining
        lockedRef.current = null
        if (meteorsRef.current.length === 0) spawnMeteor(actions)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Clear Golden EMP meteors to repel all threats upward · 8× combo unlocks Twin Overdrive Lasers"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
