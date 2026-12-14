/**
 * Sniper Watch (id: 'mirror-mind') — Twilight Coastal Airspace Marksman Shooter.
 * Completely replaces Laser Prism with realistic harbor airspace defense:
 * hostile Recon Drones, Interceptor Jets, Heavy Gunships, and Gold Med-Supply
 * Choppers cross 3 altitude corridors while your heavy tripod marksman rifle
 * fires real high-caliber bullets with brass casing ejection, destroying each
 * letter cleanly on hit with zero blinking.
 */

import { useCallback, useEffect, useRef } from 'react'
import sniperWatchBgUrl from '../../../assets/images/sniper_watch_bg_1797209861132.jpg'
import {
  CanvasFxSystem,
  drawWordPlaque,
  fitCanvasToContainer,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

type AircraftKind = 'drone' | 'jet' | 'gunship' | 'supply' | 'bomber'

interface AirTarget {
  id: number
  text: string
  typed: number
  kind: AircraftKind
  dir: 1 | -1
  x: number
  y: number
  lane: 0 | 1 | 2
  speed: number
  hp: number
  maxHp: number
  bobPhase: number
}

const ALTITUDE_RATIOS = [0.22, 0.39, 0.56]
const ULT_CHARGE_MAX = 5

function drawAircraft(
  ctx: CanvasRenderingContext2D,
  target: AirTarget,
  clock: number,
  isLocked: boolean
): void {
  const { x, y, dir, kind } = target
  const hoverY = Math.sin(clock * 4.2 + target.bobPhase) * (kind === 'jet' ? 1.8 : 4.2)

  ctx.save()
  ctx.translate(x, y + hoverY)
  ctx.scale(dir, 1)

  if (kind === 'bomber') {
    const damaged = target.hp < target.maxHp
    // Twin jet afterburners
    const flame = 14 + Math.sin(clock * 42) * 4
    ctx.fillStyle = 'rgba(251, 146, 60, 0.88)'
    ctx.beginPath()
    ctx.moveTo(-24, -10)
    ctx.lineTo(-26 - flame, -8)
    ctx.lineTo(-24, -6)
    ctx.moveTo(-24, 6)
    ctx.lineTo(-26 - flame, 8)
    ctx.lineTo(-24, 10)
    ctx.fill()

    // Heavy swept stealth bomber airframe
    ctx.fillStyle = damaged ? '#334155' : '#1e293b'
    ctx.strokeStyle = isLocked ? '#38bdf8' : damaged ? '#fb923c' : '#facc15'
    ctx.lineWidth = 1.9
    ctx.beginPath()
    ctx.moveTo(32, 0)
    ctx.lineTo(10, -8)
    ctx.lineTo(-16, -24)
    ctx.lineTo(-26, -20)
    ctx.lineTo(-20, -6)
    ctx.lineTo(-28, 0)
    ctx.lineTo(-20, 6)
    ctx.lineTo(-26, 20)
    ctx.lineTo(-16, 24)
    ctx.lineTo(10, 8)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = damaged ? '#fb923c' : '#ef4444'
    ctx.beginPath()
    ctx.ellipse(14, 0, 7, 2.8, 0, 0, Math.PI * 2)
    ctx.fill()

    if (damaged) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.48)'
      const puff = (clock * 26) % 16
      ctx.beginPath()
      ctx.arc(-18 - puff, -6 - puff * 0.3, 5.2, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (kind === 'jet') {
    // Twin afterburner exhaust plumes
    const flame = 12 + Math.sin(clock * 40) * 4
    const grad = ctx.createLinearGradient(-18 - flame, 0, -16, 0)
    grad.addColorStop(0, 'rgba(251, 146, 60, 0)')
    grad.addColorStop(1, 'rgba(251, 191, 36, 0.92)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(-16, -3)
    ctx.lineTo(-18 - flame, 0)
    ctx.lineTo(-16, 3)
    ctx.closePath()
    ctx.fill()

    // Swept delta wings & tail fin
    ctx.fillStyle = '#334155'
    ctx.strokeStyle = isLocked ? '#38bdf8' : '#94a3b8'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(22, 0)
    ctx.lineTo(4, -5)
    ctx.lineTo(-12, -16)
    ctx.lineTo(-17, -14)
    ctx.lineTo(-13, -4)
    ctx.lineTo(-19, -8)
    ctx.lineTo(-20, -2)
    ctx.lineTo(-16, 3)
    ctx.lineTo(-12, 14)
    ctx.lineTo(-7, 13)
    ctx.lineTo(4, 4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Sleek fuselage spine & tinted cockpit canopy
    ctx.fillStyle = '#64748b'
    ctx.beginPath()
    ctx.ellipse(2, 0, 18, 3.8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#38bdf8'
    ctx.beginPath()
    ctx.ellipse(8, -1.5, 6.5, 2.2, 0.08, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'gunship' || kind === 'supply') {
    const isGold = kind === 'supply'
    const hullColor = isGold ? '#b45309' : '#1e293b'
    const trimColor = isGold ? '#facc15' : isLocked ? '#38bdf8' : '#94a3b8'

    // Spinning top main rotor blur disc
    const rotorW = 24 + Math.sin(clock * 55) * 4
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-rotorW, -14)
    ctx.lineTo(rotorW, -14)
    ctx.stroke()
    ctx.fillStyle = '#64748b'
    ctx.fillRect(-2, -14, 4, 6)

    // Tail boom & tail rotor
    ctx.fillStyle = hullColor
    ctx.strokeStyle = trimColor
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(-8, -3)
    ctx.lineTo(-28, -5)
    ctx.lineTo(-30, -11)
    ctx.lineTo(-26, -11)
    ctx.lineTo(-24, -1)
    ctx.lineTo(-8, 4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(-28, -7, 4.5, 0, Math.PI * 2)
    ctx.stroke()

    // Armored fuselage cabin
    ctx.fillStyle = hullColor
    ctx.strokeStyle = trimColor
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(20, 2)
    ctx.quadraticCurveTo(18, -8, 4, -9)
    ctx.lineTo(-10, -8)
    ctx.lineTo(-12, 6)
    ctx.lineTo(14, 7)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Cockpit glass
    ctx.fillStyle = isGold ? '#fef08a' : '#38bdf8'
    ctx.beginPath()
    ctx.moveTo(17, 1)
    ctx.lineTo(12, -6)
    ctx.lineTo(4, -6)
    ctx.lineTo(4, 1)
    ctx.closePath()
    ctx.fill()

    // Landing skids / supply crate
    ctx.strokeStyle = '#94a3b8'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(-8, 11)
    ctx.lineTo(14, 11)
    ctx.moveTo(-4, 6)
    ctx.lineTo(-4, 11)
    ctx.moveTo(8, 6)
    ctx.lineTo(8, 11)
    ctx.stroke()

    if (isGold) {
      // Hanging golden med-supply crate
      ctx.strokeStyle = '#fde047'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(2, 11)
      ctx.lineTo(2, 17)
      ctx.stroke()
      ctx.fillStyle = '#facc15'
      ctx.fillRect(-4, 16, 12, 8)
      ctx.fillStyle = '#991b1b'
      ctx.fillRect(1, 17.5, 2, 5)
      ctx.fillRect(-0.5, 19, 5, 2)
    }
  } else {
    // Recon UAV Drone
    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = isLocked ? '#38bdf8' : '#94a3b8'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(16, 0)
    ctx.lineTo(5, -5)
    ctx.lineTo(-14, -10)
    ctx.lineTo(-16, -6)
    ctx.lineTo(-12, 0)
    ctx.lineTo(-16, 6)
    ctx.lineTo(-14, 10)
    ctx.lineTo(5, 5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Optical recon camera lens
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.arc(8, 1.5, 2.4, 0, Math.PI * 2)
    ctx.fill()

    // Rear pusher propeller spin
    const propH = 5 + Math.abs(Math.sin(clock * 48)) * 4
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-17, -propH)
    ctx.lineTo(-17, propH)
    ctx.stroke()
  }

  ctx.restore()
}

export default function MirrorMindGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('mirror-mind')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(sniperWatchBgUrl)
  const fxRef = useRef(new CanvasFxSystem())

  const targetsRef = useRef<AirTarget[]>([])
  const lockedIdRef = useRef<number | null>(null)
  const aimAngleRef = useRef(-Math.PI / 2)
  const reticleXRef = useRef(420)
  const reticleYRef = useRef(180)
  const recoilRef = useRef(0)
  const deadeyeStreakRef = useRef(0)
  const ultChargeRef = useRef(0)
  const killsRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnCountRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)

  const spawnTarget = useCallback((actions: GameEngineActions) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    const width = rect?.width ?? 860
    const height = rect?.height ?? 480
    const level = actions.getMetrics().level
    const active = targetsRef.current
    if (active.length >= Math.min(6, 3 + Math.floor(level / 2))) return

    spawnCountRef.current += 1
    let kind: AircraftKind = 'drone'
    if (spawnCountRef.current % 7 === 0 && !active.some((t) => t.kind === 'bomber')) {
      kind = 'bomber'
    } else if (spawnCountRef.current % 9 === 0 && !active.some((t) => t.kind === 'supply')) {
      kind = 'supply'
    } else if (level >= 2 && spawnCountRef.current % 4 === 0) {
      kind = 'gunship'
    } else if (spawnCountRef.current % 3 === 0) {
      kind = 'jet'
    }

    const busyLanes = new Set(
      active.filter((t) => t.x < 160 || t.x > width - 160).map((t) => t.lane)
    )
    const openLanes = ([0, 1, 2] as const).filter((l) => !busyLanes.has(l))
    const lanePool = openLanes.length > 0 ? openLanes : ([0, 1, 2] as const)
    const lane = lanePool[Math.floor(Math.random() * lanePool.length)]
    const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1

    const text = actions.nextWord({
      minLength: kind === 'bomber' || kind === 'gunship' ? 5 : kind === 'jet' ? 3 : 4,
      maxLength:
        kind === 'bomber' || kind === 'gunship' ? 9 : kind === 'jet' ? 5 : Math.min(8, 5 + level),
      excludeFirstLetters: active.map((t) => t.text[0] ?? ''),
      excludeWords: active.map((t) => t.text)
    })

    const baseSpeed = 58 + (level - 1) * 9.5
    const speed =
      kind === 'bomber'
        ? baseSpeed * 0.64
        : kind === 'jet'
          ? baseSpeed * 1.28
          : kind === 'gunship'
            ? baseSpeed * 0.76
            : kind === 'supply'
              ? baseSpeed * 0.88
              : baseSpeed

    targetsRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      kind,
      dir,
      x: dir === 1 ? -28 : width + 28,
      y: height * ALTITUDE_RATIOS[lane],
      lane,
      speed,
      hp: kind === 'bomber' ? 2 : 1,
      maxHp: kind === 'bomber' ? 2 : 1,
      bobPhase: Math.random() * Math.PI * 2
    })
  }, [])

  const triggerFlakStorm = useCallback(
    (actions: GameEngineActions) => {
      if (ultChargeRef.current < ULT_CHARGE_MAX) return
      const active = targetsRef.current
      if (active.length === 0) return

      ultChargeRef.current = 0
      recoilRef.current = 1.4
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 860
      const height = rect?.height ?? 480
      const gunX = width * 0.5
      const gunY = height - 22

      let totalGained = 0
      for (const target of active) {
        fxRef.current.fireBullet({
          x: gunX,
          y: gunY - 20,
          targetX: target.x,
          targetY: target.y,
          speed: 2500,
          color: '#facc15',
          caliber: 1.45,
          trailLen: 26
        })
        fxRef.current.burst(target.x, target.y, ['#facc15', '#fb923c', '#ffffff'], { count: 22 })
        fxRef.current.ring(target.x, target.y, '#facc15', { startRadius: 12, expandSpeed: 210 })
        if (target.kind === 'supply') actions.gainLife(1, 'Med-Supply Secured · +1 Shield')
        if (target.kind === 'bomber') actions.reportBossKill()
        totalGained += actions.completeWord(target.text, target.kind === 'bomber' ? 45 : 22)
        killsRef.current += 1
      }

      targetsRef.current = []
      lockedIdRef.current = null
      fxRef.current.triggerShake(0.92)
      fxRef.current.triggerHitStop(0.05)
      fxRef.current.popup(
        width * 0.5,
        height * 0.36,
        `FLAK STORM · +${totalGained}`,
        '#facc15',
        true
      )
      actions.playSfx('powerup')
      actions.announce('Flak Storm — Harbor Airspace Cleared!', 'powerup')
      spawnTarget(actions)
    },
    [spawnTarget]
  )

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = clockRef.current
    const fx = fxRef.current
    const gunX = width * 0.5
    const gunY = height - 22

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    fx.applyCamera(ctx)

    // Twilight coastal cliffside fortress & harbor dusk backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#0b162c',
      fallbackBottom: '#1e293b',
      scrimTop: 0.2,
      scrimBottom: 0.34
    })

    // Subtle radar horizon range ticks across the sky
    ctx.save()
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.12)'
    ctx.lineWidth = 1
    ctx.setLineDash([4, 10])
    for (const r of ALTITUDE_RATIOS) {
      const ly = height * r
      ctx.beginPath()
      ctx.moveTo(28, ly)
      ctx.lineTo(width - 28, ly)
      ctx.stroke()
    }
    ctx.setLineDash([])
    ctx.restore()

    // Pass 1: Draw aerial target hulls
    for (const target of targetsRef.current) {
      const isLocked = target.id === lockedIdRef.current
      drawAircraft(ctx, target, t, isLocked)
      if (target.kind === 'bomber') {
        const damaged = target.hp < target.maxHp
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
        ctx.fillRect(target.x - 20, target.y - 32, 40, 4.5)
        ctx.fillStyle = damaged ? '#fb923c' : '#facc15'
        ctx.fillRect(target.x - 19, target.y - 31, 38 * (target.hp / target.maxHp), 2.5)
      }
    }

    // Precision Marksman Ballistic Crosshair around locked target
    const lockedTarget =
      lockedIdRef.current !== null
        ? targetsRef.current.find((item) => item.id === lockedIdRef.current)
        : undefined
    if (lockedTarget) {
      const rx = reticleXRef.current
      const ry = reticleYRef.current
      const r = 24
      ctx.save()
      ctx.translate(rx, ry)
      ctx.strokeStyle = lockedTarget.kind === 'supply' ? '#facc15' : '#38bdf8'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(-r - 8, 0)
      ctx.lineTo(-r + 6, 0)
      ctx.moveTo(r - 6, 0)
      ctx.lineTo(r + 8, 0)
      ctx.moveTo(0, -r - 8)
      ctx.lineTo(0, -r + 6)
      ctx.moveTo(0, r - 6)
      ctx.lineTo(0, r + 8)
      ctx.stroke()
      ctx.restore()
    }

    // Tactical Tripod Sniper Rifle Emplacement (bottom center)
    ctx.save()
    ctx.translate(gunX, gunY)

    ctx.fillStyle = '#0f172a'
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(0, 8, 28, Math.PI, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.rotate(aimAngleRef.current)
    const kick = recoilRef.current * 7
    ctx.fillStyle = '#334155'
    ctx.strokeStyle = '#94a3b8'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.roundRect(-10 - kick, -5.5, 22, 11, 3)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(10 - kick, -2.2, 26, 4.4)
    ctx.fillStyle = '#475569'
    ctx.fillRect(34 - kick, -3.4, 7, 6.8)

    ctx.fillStyle = '#1e293b'
    ctx.fillRect(-3 - kick, -9.5, 16, 3.6)
    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(11 - kick, -9.2, 2.5, 3)
    ctx.restore()

    // Pass 2: Combat FX BEHIND word plaques (bullets impact aircraft hulls cleanly)
    fx.renderCombatFx(ctx, t)

    // Pass 3: Rock-steady high-contrast word plaques always on top
    for (const target of targetsRef.current) {
      const isLocked = target.id === lockedIdRef.current
      const distToExit = target.dir === 1 ? width - target.x : target.x
      const isDanger = distToExit < width * 0.22
      const borderCol =
        target.kind === 'supply'
          ? '#facc15'
          : isLocked
            ? '#38bdf8'
            : isDanger
              ? '#ef4444'
              : 'rgba(203, 213, 225, 0.5)'

      const labelY = target.y + (target.kind === 'supply' ? 38 : target.kind === 'bomber' ? 34 : 28)
      if (target.kind === 'supply') {
        ctx.save()
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#facc15'
        ctx.fillText('SUPPLY · +1 SHIELD', target.x, target.y - 22)
        ctx.restore()
      } else if (target.kind === 'bomber') {
        ctx.save()
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = target.hp < target.maxHp ? '#fb923c' : '#facc15'
        ctx.fillText(
          target.hp < target.maxHp ? 'ARMOR CRACKED' : 'STEALTH BOMBER ×2',
          target.x,
          target.y - 40
        )
        ctx.restore()
      }

      drawWordPlaque(ctx, {
        x: target.x,
        y: labelY,
        word: target.text,
        typed: target.typed,
        borderColor:
          target.kind === 'bomber' ? (target.hp < target.maxHp ? '#fb923c' : '#facc15') : borderCol,
        typedColor: target.kind === 'supply' || target.kind === 'bomber' ? '#facc15' : '#fbbf24',
        restColor: isLocked ? '#ffffff' : isDanger ? '#fca5a5' : '#e2e8f0',
        bgColor: 'rgba(7, 11, 20, 0.96)',
        fontSize: 14,
        minWidth: 42,
        highlighted: isLocked || target.kind === 'supply' || target.kind === 'bomber',
        destroyTyped: true
      })
    }

    // Pass 4: Shards & floating popups
    fx.renderOverlayFx(ctx)
    ctx.restore()

    // Compact top-left Marksman & Flak Storm telemetry
    const ultReady = ultChargeRef.current >= ULT_CHARGE_MAX
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 12px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(`INTERCEPTED: ${killsRef.current}`, 18, 14)
    ctx.font = '700 11px "JetBrains Mono Variable", monospace'
    if (ultReady) {
      ctx.fillStyle = '#facc15'
      ctx.fillText('FLAK STORM READY · PRESS SPACE', 18, 32)
    } else {
      ctx.fillStyle = '#94a3b8'
      ctx.fillText(`FLAK CHARGE: ${ultChargeRef.current}/${ULT_CHARGE_MAX}`, 18, 32)
      for (let i = 0; i < ULT_CHARGE_MAX; i += 1) {
        ctx.fillStyle = i < ultChargeRef.current ? '#38bdf8' : 'rgba(148, 163, 184, 0.24)'
        ctx.fillRect(18 + i * 20, 48, 16, 3)
      }
    }
    ctx.restore()
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'mirror-mind',
    initialLives: 4,
    onReset: () => {
      targetsRef.current = []
      lockedIdRef.current = null
      aimAngleRef.current = -Math.PI / 2
      recoilRef.current = 0
      deadeyeStreakRef.current = 0
      ultChargeRef.current = 0
      killsRef.current = 0
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      fxRef.current.reset()
      drawScene()
    },
    onStart: (actions) => {
      spawnTarget(actions)
      spawnTimerRef.current = 0.85
      drawScene()
    },
    onTick: (dt, actions) => {
      const simDt = fxRef.current.step(dt)
      clockRef.current += simDt
      if (simDt === 0) {
        drawScene()
        return
      }

      recoilRef.current = Math.max(0, recoilRef.current - simDt * 10)
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 860
      const height = rect?.height ?? 480
      const level = actions.getMetrics().level

      spawnTimerRef.current -= simDt
      if (spawnTimerRef.current <= 0 || targetsRef.current.length === 0) {
        spawnTarget(actions)
        spawnTimerRef.current = Math.max(0.9, 2.25 - (level - 1) * 0.14)
      }

      const kept: AirTarget[] = []
      let escaped = 0
      for (const target of targetsRef.current) {
        target.x += target.dir * target.speed * simDt
        const outOfBounds =
          (target.dir === 1 && target.x > width + 32) || (target.dir === -1 && target.x < -32)
        if (outOfBounds) {
          if (target.kind !== 'supply') {
            escaped += 1
          }
          if (lockedIdRef.current === target.id) lockedIdRef.current = null
        } else {
          kept.push(target)
        }
      }
      targetsRef.current = kept

      const focus =
        (lockedIdRef.current !== null
          ? kept.find((item) => item.id === lockedIdRef.current)
          : undefined) ?? kept[0]
      if (focus) {
        const gunX = width * 0.5
        const gunY = height - 22
        const desired = Math.atan2(focus.y - gunY, focus.x - gunX)
        aimAngleRef.current += (desired - aimAngleRef.current) * Math.min(1, simDt * 18)
        reticleXRef.current += (focus.x - reticleXRef.current) * Math.min(1, simDt * 22)
        reticleYRef.current += (focus.y - reticleYRef.current) * Math.min(1, simDt * 22)
      }

      if (escaped > 0) {
        deadeyeStreakRef.current = 0
        fxRef.current.triggerShake(0.75)
        actions.loseLife(escaped)
      }
      drawScene()
    },
    onKey: (char, actions) => {
      if (char === ' ') {
        triggerFlakStorm(actions)
        drawScene()
        return
      }
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 860
      const height = rect?.height ?? 480
      const active = targetsRef.current

      let target =
        lockedIdRef.current !== null
          ? active.find((item) => item.id === lockedIdRef.current)
          : undefined
      if (!target) {
        target = active
          .filter((item) => item.text[0] === char)
          .sort((a, b) => {
            const distA = a.dir === 1 ? width - a.x : a.x
            const distB = b.dir === 1 ? width - b.x : b.x
            return distA - distB
          })[0]
        if (!target) {
          deadeyeStreakRef.current = 0
          actions.registerMiss()
          return
        }
        lockedIdRef.current = target.id
        reticleXRef.current = target.x
        reticleYRef.current = target.y
      }

      if (char !== target.text[target.typed]) {
        deadeyeStreakRef.current = 0
        actions.registerMiss()
        return
      }

      const destroyedChar = target.text[target.typed]
      actions.registerHit()
      target.typed += 1
      recoilRef.current = 1

      const gunX = width * 0.5
      const gunY = height - 22
      const angle = Math.atan2(target.y - gunY, target.x - gunX)
      const nx = Math.cos(angle)
      const ny = Math.sin(angle)
      aimAngleRef.current = angle

      const isDeadeye = deadeyeStreakRef.current >= 5
      const bulletColor = target.kind === 'supply' || isDeadeye ? '#facc15' : '#fbbf24'

      // Fire real high-caliber sniper bullet with brass casing ejection
      fxRef.current.fireBullet({
        x: gunX + nx * 40,
        y: gunY + ny * 40,
        targetX: target.x,
        targetY: target.y,
        speed: isDeadeye ? 2600 : 2300,
        color: bulletColor,
        caliber: isDeadeye ? 1.2 : 1.05,
        trailLen: 22
      })

      const labelY = target.y + (target.kind === 'supply' ? 38 : 28)
      fxRef.current.destroyLetter(target.x, labelY - 2, destroyedChar, bulletColor, 14)

      if (target.typed >= target.text.length) {
        if (target.hp > 1) {
          target.hp -= 1
          target.typed = 0
          target.text = actions.nextWord({
            minLength: 5,
            maxLength: 8,
            excludeFirstLetters: active.map((item) => item.text[0] ?? ''),
            excludeWords: active.map((item) => item.text)
          })
          fxRef.current.burst(target.x, target.y, ['#fb923c', '#facc15', '#ffffff'], { count: 20 })
          fxRef.current.ring(target.x, target.y, '#fb923c', { startRadius: 12, expandSpeed: 185 })
          fxRef.current.triggerShake(0.38, -nx, -ny)
          fxRef.current.popup(target.x, target.y - 20, 'ARMOR CRACKED!', '#fb923c', true)
          actions.playSfx('powerup')
          drawScene()
          return
        }

        killsRef.current += 1
        deadeyeStreakRef.current += 1
        ultChargeRef.current = Math.min(ULT_CHARGE_MAX, ultChargeRef.current + 1)
        const heavy =
          target.kind === 'bomber' || target.kind === 'gunship' || target.kind === 'supply'
        const bonus =
          (target.kind === 'bomber'
            ? 55
            : target.kind === 'gunship'
              ? 30
              : target.kind === 'supply'
                ? 25
                : 15) + (isDeadeye ? 20 : 0)
        const gained = actions.completeWord(target.text, bonus)

        fxRef.current.burst(
          target.x,
          target.y,
          target.kind === 'supply' || target.kind === 'bomber'
            ? ['#facc15', '#fb923c', '#ffffff']
            : ['#fb923c', '#facc15', '#e2e8f0'],
          { count: heavy ? 28 : 16 }
        )
        fxRef.current.ring(
          target.x,
          target.y,
          target.kind === 'supply' || target.kind === 'bomber' ? '#facc15' : '#fb923c',
          {
            startRadius: 12,
            expandSpeed: heavy ? 215 : 190
          }
        )
        fxRef.current.triggerShake(heavy ? 0.72 : 0.36, -nx, -ny)
        if (heavy) fxRef.current.triggerHitStop(0.042)

        if (target.kind === 'bomber') {
          actions.reportBossKill()
          fxRef.current.popup(target.x, target.y - 18, `BOMBER DOWN +${gained}`, '#facc15', true)
        } else if (target.kind === 'supply') {
          actions.gainLife(1, 'Med-Supply Secured · +1 Shield')
          fxRef.current.popup(target.x, target.y - 16, `+1 SHIELD · +${gained}`, '#facc15', true)
        } else {
          fxRef.current.popup(
            target.x,
            target.y - 16,
            isDeadeye ? `DEADEYE +${gained}` : `+${gained}`,
            isDeadeye ? '#facc15' : '#fbbf24',
            heavy
          )
        }

        targetsRef.current = active.filter((item) => item.id !== target!.id)
        lockedIdRef.current = null
        if (targetsRef.current.length === 0) spawnTarget(actions)
      }
      drawScene()
    }
  })

  useEffect(() => {
    drawScene()
    const onResize = () => drawScene()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [drawScene])

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Crack 2-stage Stealth Bomber Bosses · 5 kills charge Spacebar Flak Storm · Gold Choppers restore +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
