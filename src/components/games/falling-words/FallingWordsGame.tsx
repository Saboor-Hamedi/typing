/**
 * Wordfall — Orbital Meteor Interceptor (Canvas 2D).
 * Burning atmospheric meteors descend toward a curved planetary shield dome.
 * A rotating ground twin-barrel defense cannon tracks the locked meteor and
 * fires real physical anti-air shells that destroy each letter cleanly on impact.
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
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import aegisFleetBg from '../../../assets/images/aegis_fleet_bg_1797212958587.jpg'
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
  hp: number
  maxHp: number
  isEmp?: boolean
  isBoss?: boolean
}

const STARS = Array.from({ length: 48 }, (_, i) => ({
  x: (i * 41 + 13) % 100,
  y: (i * 29 + 7) % 82,
  r: 0.7 + (i % 3) * 0.55,
  twinkle: i * 1.1
}))

const LANES = [0.14, 0.28, 0.42, 0.56, 0.7, 0.85]
const ULT_CHARGE_MAX = 5

export default function FallingWordsGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('falling-words')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const backdropImgRef = useBackdropImage(aegisFleetBg)
  const fxRef = useRef(new CanvasFxSystem())

  const meteorsRef = useRef<MeteorWord[]>([])
  const lockedRef = useRef<number | null>(null)
  const turretAngleRef = useRef(-Math.PI / 2)
  const recoilRef = useRef(0)
  const barrelFlipRef = useRef(0)
  const shieldHitRef = useRef(0)
  const ultChargeRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnCountRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)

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
    const openLanes = LANES.filter((lane) =>
      topBusy.every((w) => Math.abs(w.xRatio - lane) >= 0.12)
    )
    const pool = openLanes.length > 0 ? openLanes : LANES
    const xRatio = pool[Math.floor(Math.random() * pool.length)]
    const speed = (38 + (level - 1) * 7.5) * (0.9 + Math.random() * 0.24)
    spawnCountRef.current += 1
    const isBoss = spawnCountRef.current % 7 === 0 && !active.some((m) => m.isBoss)
    const isEmp = !isBoss && spawnCountRef.current % 8 === 0 && !active.some((m) => m.isEmp)

    meteorsRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      xRatio,
      y: 22,
      speed: isBoss ? speed * 0.68 : isEmp ? speed * 0.92 : speed,
      radius: isBoss ? 24 : 13 + Math.min(6, text.length * 0.55),
      spin: Math.random() * Math.PI * 2,
      hp: isBoss ? 2 : 1,
      maxHp: isBoss ? 2 : 1,
      isEmp,
      isBoss
    })
  }, [])

  const triggerOrbitalBarrage = useCallback(
    (actions: GameEngineActions) => {
      if (ultChargeRef.current < ULT_CHARGE_MAX) return
      const active = meteorsRef.current
      if (active.length === 0) return

      ultChargeRef.current = 0
      recoilRef.current = 1.4
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 800
      const height = rect?.height ?? 480
      const turretX = width / 2
      const turretY = height - 22

      let totalGained = 0
      for (const m of active) {
        const mx = m.xRatio * width
        const my = m.y
        fxRef.current.fireBullet({
          x: turretX,
          y: turretY - 14,
          targetX: mx,
          targetY: my,
          speed: 2400,
          color: '#facc15',
          caliber: 1.4,
          trailLen: 26
        })
        fxRef.current.burst(mx, my, ['#facc15', '#fb923c', '#ffffff'], { count: 22 })
        fxRef.current.ring(mx, my, '#facc15', { startRadius: 12, expandSpeed: 215 })
        if (m.isBoss) actions.reportBossKill()
        totalGained += actions.completeWord(m.text, m.isBoss ? 45 : 22)
      }

      meteorsRef.current = []
      lockedRef.current = null
      fxRef.current.triggerShake(0.9, 0, 1)
      fxRef.current.triggerHitStop(0.05)
      fxRef.current.popup(
        width * 0.5,
        height * 0.38,
        `ORBITAL BARRAGE · +${totalGained}`,
        '#facc15',
        true
      )
      actions.playSfx('powerup')
      actions.announce('Orbital Flak Barrage — Sky Cleared!', 'powerup')
      spawnMeteor(actions)
    },
    [spawnMeteor]
  )

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const t = clockRef.current
    const fx = fxRef.current
    const shieldY = height - 48
    const turretX = width / 2
    const turretY = height - 22

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    fx.applyCamera(ctx)

    // Photorealistic deep-space orbital backdrop with atmospheric depth
    drawCoverBackdrop(ctx, backdropImgRef.current, width, height, {
      fallbackTop: '#040714',
      fallbackBottom: '#14335e',
      scrimTop: 0.45,
      scrimBottom: 0.62,
      vignetteStrength: 0.38
    })

    // Distant ringed planet
    ctx.save()
    const px = width * 0.84
    const py = height * 0.2
    const pGrad = ctx.createRadialGradient(px - 7, py - 6, 3, px, py, 24)
    pGrad.addColorStop(0, '#93c5fd')
    pGrad.addColorStop(0.55, '#3b82f6')
    pGrad.addColorStop(1, '#1e1b4b')
    ctx.fillStyle = pGrad
    ctx.globalAlpha = 0.52
    ctx.beginPath()
    ctx.arc(px, py, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.ellipse(px, py, 40, 10, -0.28, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // Crisp starfield
    for (const s of STARS) {
      const alpha = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + s.twinkle))
      ctx.fillStyle = '#e0f2fe'
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.arc((s.x / 100) * width, (s.y / 100) * height, s.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Glowing planetary horizon
    ctx.save()
    const earthR = Math.max(width * 1.15, 760)
    const earthCy = height + earthR - 64
    const atmoGrad = ctx.createRadialGradient(
      width / 2,
      earthCy,
      earthR - 18,
      width / 2,
      earthCy,
      earthR + 42
    )
    atmoGrad.addColorStop(0, 'rgba(14, 165, 233, 0.36)')
    atmoGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.14)')
    atmoGrad.addColorStop(1, 'rgba(56, 189, 248, 0)')
    ctx.fillStyle = atmoGrad
    ctx.beginPath()
    ctx.arc(width / 2, earthCy, earthR + 42, Math.PI * 1.15, Math.PI * 1.85)
    ctx.fill()
    ctx.restore()

    // Curved planetary shield dome
    ctx.save()
    const shieldColor = shieldHitRef.current > 0 ? palette.error : palette.accent
    ctx.strokeStyle = shieldColor
    ctx.lineWidth = shieldHitRef.current > 0 ? 3 : 1.75
    ctx.globalAlpha = shieldHitRef.current > 0 ? 0.9 : 0.45
    ctx.beginPath()
    ctx.moveTo(0, height - 24)
    ctx.quadraticCurveTo(width / 2, shieldY - 14, width, height - 24)
    ctx.stroke()
    ctx.restore()

    // Pass 1: Descending atmospheric meteor bodies
    for (const m of meteorsRef.current) {
      const x = m.xRatio * width
      const y = m.y
      const isLocked = m.id === lockedRef.current
      const isDanger = y >= shieldY - 90
      const empColor = '#facc15'
      const coreTint = m.isEmp ? empColor : isDanger ? '#ef4444' : '#f97316'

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

      if (m.isEmp) {
        ctx.save()
        ctx.font = '700 9px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = empColor
        ctx.fillText('EMP', x, y - m.radius - 10)
        ctx.restore()
      } else if (m.isBoss) {
        const damaged = m.hp < m.maxHp
        ctx.save()
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
        ctx.fillRect(x - 20, y - m.radius - 16, 40, 4.5)
        ctx.fillStyle = damaged ? '#fb923c' : '#facc15'
        ctx.fillRect(x - 19, y - m.radius - 15, 38 * (m.hp / m.maxHp), 2.5)
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = damaged ? '#fb923c' : '#facc15'
        ctx.fillText(damaged ? 'CORE EXPOSED' : 'TITAN METEOR ×2', x, y - m.radius - 22)
        ctx.restore()
      }

      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(m.spin + t * (m.isBoss ? 0.65 : 1.1))
      ctx.beginPath()
      const sides = m.isBoss ? 9 : 7
      for (let i = 0; i < sides; i += 1) {
        const a = (Math.PI * 2 * i) / sides
        const rad = m.radius * (0.82 + ((i * 7) % 3) * 0.12)
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad)
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
      }
      ctx.closePath()
      ctx.fillStyle = m.isBoss
        ? m.hp < m.maxHp
          ? '#7c2d12'
          : '#451a03'
        : m.isEmp
          ? '#422006'
          : '#334155'
      ctx.fill()
      ctx.lineWidth = isLocked || m.isEmp || m.isBoss ? 2.1 : 1.25
      ctx.strokeStyle = m.isBoss
        ? m.hp < m.maxHp
          ? '#fb923c'
          : '#facc15'
        : m.isEmp
          ? empColor
          : isLocked
            ? palette.accent
            : isDanger
              ? '#ef4444'
              : '#64748b'
      ctx.stroke()

      if (m.isBoss) {
        // Glowing molten magma core fissure
        ctx.fillStyle = m.hp < m.maxHp ? '#facc15' : '#f97316'
        ctx.beginPath()
        ctx.arc(0, 0, m.radius * 0.34, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()

      if (isLocked) {
        ctx.save()
        ctx.strokeStyle = m.isEmp || m.isBoss ? empColor : palette.accent
        ctx.lineWidth = 1.4
        ctx.beginPath()
        ctx.arc(x, y, m.radius + 7, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
    }

    // Ground Twin-Barrel Anti-Air Defense Cannon
    ctx.save()
    ctx.translate(turretX, turretY)
    ctx.rotate(turretAngleRef.current)
    const kick = recoilRef.current * 5.5
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(6 - kick, -6, 21, 3.4)
    ctx.fillRect(6 - kick, 2.6, 21, 3.4)
    ctx.fillStyle = '#475569'
    ctx.fillRect(21 - kick, -6.5, 6, 4.4)
    ctx.fillRect(21 - kick, 2.1, 6, 4.4)
    ctx.restore()

    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = palette.accent
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.arc(turretX, turretY + 2, 15, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = palette.accent
    ctx.beginPath()
    ctx.arc(turretX, turretY - 1, 4.2, 0, Math.PI * 2)
    ctx.fill()

    // Pass 2: Combat FX BEHIND word plaques
    fx.renderCombatFx(ctx, t)

    // Pass 3: Steady high-contrast word plaques always on top
    for (const m of meteorsRef.current) {
      const x = m.xRatio * width
      const y = m.y
      const isLocked = m.id === lockedRef.current
      const isDanger = y >= shieldY - 90
      const empColor = '#facc15'

      drawWordPlaque(ctx, {
        x,
        y: y + m.radius + 18,
        word: m.text,
        typed: m.typed,
        borderColor: m.isBoss
          ? m.hp < m.maxHp
            ? '#fb923c'
            : '#facc15'
          : m.isEmp
            ? empColor
            : isLocked
              ? palette.accent
              : isDanger
                ? '#ef4444'
                : 'rgba(148, 163, 184, 0.45)',
        typedColor: m.isEmp || m.isBoss ? empColor : '#fbbf24',
        restColor: isLocked ? '#ffffff' : isDanger ? '#fca5a5' : '#cbd5e1',
        bgColor: 'rgba(7, 11, 20, 0.96)',
        fontSize: 14,
        minWidth: 42,
        highlighted: isLocked || Boolean(m.isEmp) || Boolean(m.isBoss),
        destroyTyped: true
      })
    }

    // Pass 4: Shards & floating popups
    fx.renderOverlayFx(ctx)
    ctx.restore()

    // Compact top-left Orbital Barrage HUD
    const ultReady = ultChargeRef.current >= ULT_CHARGE_MAX
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 11px "JetBrains Mono Variable", monospace'
    if (ultReady) {
      ctx.fillStyle = '#facc15'
      ctx.fillText('ORBITAL BARRAGE READY · PRESS SPACE', 18, 12)
    } else {
      ctx.fillStyle = '#94a3b8'
      ctx.fillText(`BARRAGE CHARGE: ${ultChargeRef.current}/${ULT_CHARGE_MAX}`, 18, 12)
      for (let i = 0; i < ULT_CHARGE_MAX; i += 1) {
        ctx.fillStyle = i < ultChargeRef.current ? '#38bdf8' : 'rgba(148, 163, 184, 0.24)'
        ctx.fillRect(18 + i * 20, 28, 16, 3)
      }
    }
    ctx.restore()
  }, [])

  const engine = useGameEngine({
    gameId: 'falling-words',
    initialLives: 4,
    onReset: () => {
      meteorsRef.current = []
      lockedRef.current = null
      turretAngleRef.current = -Math.PI / 2
      recoilRef.current = 0
      barrelFlipRef.current = 0
      shieldHitRef.current = 0
      ultChargeRef.current = 0
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      fxRef.current.reset()
      drawFrame()
    },
    onStart: (actions) => {
      spawnMeteor(actions)
      spawnTimerRef.current = 0.85
      drawFrame()
    },
    onTick: (dt, actions) => {
      const simDt = fxRef.current.step(dt)
      clockRef.current += simDt
      if (simDt === 0) {
        drawFrame()
        return
      }

      recoilRef.current = Math.max(0, recoilRef.current - simDt * 11)
      shieldHitRef.current = Math.max(0, shieldHitRef.current - simDt * 2.5)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 800
      const height = rect?.height ?? 480
      const shieldY = height - 48
      const level = actions.getMetrics().level

      spawnTimerRef.current -= simDt
      if (spawnTimerRef.current <= 0 || meteorsRef.current.length === 0) {
        spawnMeteor(actions)
        spawnTimerRef.current = Math.max(0.85, 2.25 - (level - 1) * 0.15)
      }

      const survivors: MeteorWord[] = []
      let breaches = 0
      for (const m of meteorsRef.current) {
        m.y += m.speed * simDt
        if (m.y + m.radius >= shieldY) {
          breaches += 1
          const mx = m.xRatio * width
          fxRef.current.burst(mx, shieldY, ['#ef4444', '#fca5a5'], { count: 18 })
          fxRef.current.ring(mx, shieldY, '#ef4444', { startRadius: 10, expandSpeed: 175 })
          if (lockedRef.current === m.id) lockedRef.current = null
        } else {
          survivors.push(m)
        }
      }
      meteorsRef.current = survivors

      const aimTarget =
        (lockedRef.current !== null
          ? survivors.find((m) => m.id === lockedRef.current)
          : undefined) ?? [...survivors].sort((a, b) => b.y - a.y)[0]
      if (aimTarget) {
        const desired = Math.atan2(
          aimTarget.y - (height - 22),
          aimTarget.xRatio * width - width / 2
        )
        turretAngleRef.current += (desired - turretAngleRef.current) * Math.min(1, simDt * 16)
      }

      if (breaches > 0) {
        shieldHitRef.current = 1
        fxRef.current.triggerShake(0.85, 0, 1)
        fxRef.current.triggerHitStop(0.04)
        actions.loseLife(breaches)
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      if (char === ' ') {
        triggerOrbitalBarrage(actions)
        drawFrame()
        return
      }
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

      const destroyedChar = target.text[target.typed]
      actions.registerHit()
      target.typed += 1
      barrelFlipRef.current = 1 - barrelFlipRef.current

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 800
      const height = rect?.height ?? 480
      const shieldY = height - 48
      const tx = target.xRatio * width
      const ty = target.y
      const turretX = width / 2
      const turretY = height - 22

      const angle = Math.atan2(ty - turretY, tx - turretX)
      const nx = Math.cos(angle)
      const ny = Math.sin(angle)
      const px = -ny * 4.5
      const py = nx * 4.5
      turretAngleRef.current = angle
      recoilRef.current = 1

      const isOverdrive = actions.getMetrics().combo >= 8
      const bulletColor = target.isEmp || isOverdrive ? '#fbbf24' : '#f59e0b'
      const muzzleDist = 26

      if (isOverdrive) {
        fxRef.current.fireBullet({
          x: turretX + nx * muzzleDist + px,
          y: turretY + ny * muzzleDist + py,
          targetX: tx + px * 0.5,
          targetY: ty + py * 0.5,
          speed: 2200,
          color: '#fbbf24',
          caliber: 1.1
        })
        fxRef.current.fireBullet({
          x: turretX + nx * muzzleDist - px,
          y: turretY + ny * muzzleDist - py,
          targetX: tx - px * 0.5,
          targetY: ty - py * 0.5,
          speed: 2200,
          color: '#fbbf24',
          caliber: 1.1,
          ejectCasing: false
        })
      } else {
        const side = barrelFlipRef.current === 0 ? 1 : -1
        fxRef.current.fireBullet({
          x: turretX + nx * muzzleDist + px * side,
          y: turretY + ny * muzzleDist + py * side,
          targetX: tx,
          targetY: ty,
          speed: 2050,
          color: bulletColor,
          caliber: 1.0
        })
      }

      fxRef.current.destroyLetter(tx, ty + target.radius + 14, destroyedChar, bulletColor, 14)

      if (target.typed >= target.text.length) {
        if (target.hp > 1) {
          target.hp -= 1
          target.typed = 0
          target.y = Math.max(26, target.y - 38)
          target.text = actions.nextWord({
            minLength: 5,
            maxLength: 8,
            excludeFirstLetters: active.map((w) => w.text[0] ?? ''),
            excludeWords: active.map((w) => w.text)
          })
          fxRef.current.burst(tx, ty, ['#fb923c', '#facc15', '#ffffff'], { count: 20 })
          fxRef.current.ring(tx, ty, '#fb923c', { startRadius: 14, expandSpeed: 185 })
          fxRef.current.triggerShake(0.38, -nx, -ny)
          fxRef.current.popup(tx, ty - 18, 'CRUST CRACKED!', '#fb923c', true)
          actions.playSfx('powerup')
          drawFrame()
          return
        }

        const altitudeBonus = Math.max(0, Math.round(((shieldY - ty) / shieldY) * 18))
        const specialBonus = target.isBoss ? 55 : target.isEmp ? 35 : 0
        const gained = actions.completeWord(target.text, altitudeBonus + specialBonus)
        ultChargeRef.current = Math.min(ULT_CHARGE_MAX, ultChargeRef.current + 1)
        const heavy = Boolean(target.isBoss || target.isEmp)
        const burstColor = heavy ? '#facc15' : '#fb923c'

        fxRef.current.burst(tx, ty, [burstColor, '#ffffff', '#ef4444'], {
          count: heavy ? 30 : 18
        })
        fxRef.current.ring(tx, ty, burstColor, {
          startRadius: 12,
          expandSpeed: heavy ? 235 : 175
        })
        fxRef.current.triggerShake(heavy ? 0.72 : 0.34, -nx, -ny)
        if (heavy) fxRef.current.triggerHitStop(0.042)

        const remaining = active.filter((w) => w.id !== target!.id)
        if (target.isBoss) {
          actions.reportBossKill()
          fxRef.current.popup(tx, ty - 16, `TITAN SHATTERED +${gained}`, '#facc15', true)
        } else if (target.isEmp) {
          for (const other of remaining) {
            other.y = Math.max(24, other.y - 95)
          }
          actions.playSfx('powerup')
          actions.announce('EMP Shockwave · Meteors Repelled!', 'powerup')
          fxRef.current.popup(tx, ty - 14, `EMP +${gained}`, '#facc15', true)
        } else {
          fxRef.current.popup(tx, ty - 14, `+${gained}`, '#fbbf24')
        }

        meteorsRef.current = remaining
        lockedRef.current = null
        if (meteorsRef.current.length === 0) spawnMeteor(actions)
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
      footerHint="Shatter 2-stage Titan Meteor Bosses · 5 kills charge Spacebar Orbital Barrage · EMP meteors repel threats"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
