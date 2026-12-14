/**
 * Aegis Fleet (id: 'anagram-burst') — Advanced Naval Battleship Defense.
 * Completely replaces the old Alchemy Lab guessing game with realistic naval
 * combat: command an Aegis battleship with dual deck cannons against Torpedo
 * Boats, Missile Destroyers (launching interceptable mid-air anti-ship missiles),
 * 2-Stage Armored Dreadnoughts, and Golden Repair Tugs. Chain 5 clean kills to
 * unleash a Spacebar Broadside Barrage of arcing naval artillery shells.
 */

import { useCallback, useEffect, useRef } from 'react'
import aegisFleetBgUrl from '../../../assets/images/aegis_fleet_bg_1797212958587.jpg'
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

type VesselKind = 'torpedo' | 'destroyer' | 'dreadnought' | 'repair' | 'missile'

interface SeaTarget {
  id: number
  text: string
  typed: number
  kind: VesselKind
  lane: 0 | 1 | 2
  /** Normalized horizontal progress (0.94 = open sea, 0.21 = battleship hull). */
  xRatio: number
  /** Custom vertical ratio for airborne anti-ship missiles. */
  yRatio: number
  speed: number
  hp: number
  maxHp: number
  missileCooldown: number
  hullRecoil: number
  bobPhase: number
}

const SEA_LANES = [0.46, 0.64, 0.82]
const SHIP_DEFENSE_RATIO = 0.21
const BARRAGE_CHARGE_MAX = 5

function drawAlliedBattleship(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aimAngle: number,
  recoil: number,
  clock: number,
  barrageReady: boolean
): void {
  const bob = Math.sin(clock * 2.1) * 2.5
  ctx.save()
  ctx.translate(x, y + bob)

  // Wake foam at waterline
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-64, 18)
  ctx.quadraticCurveTo(0, 22 + Math.sin(clock * 4) * 2, 62, 17)
  ctx.stroke()

  // Battleship steel hull (dark naval grey + red waterline strip)
  ctx.fillStyle = '#1e293b'
  ctx.strokeStyle = barrageReady ? '#facc15' : '#64748b'
  ctx.lineWidth = barrageReady ? 1.8 : 1.3
  ctx.beginPath()
  ctx.moveTo(-58, 16)
  ctx.lineTo(54, 16)
  ctx.lineTo(68, 1)
  ctx.lineTo(36, -4)
  ctx.lineTo(-52, -4)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#991b1b'
  ctx.fillRect(-55, 13, 108, 3.5)

  // Command superstructure & Aegis phased-array radar tower
  ctx.fillStyle = '#334155'
  ctx.strokeStyle = '#94a3b8'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-26, -4)
  ctx.lineTo(-18, -28)
  ctx.lineTo(6, -28)
  ctx.lineTo(14, -4)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Bridge windows
  ctx.fillStyle = '#38bdf8'
  ctx.fillRect(-10, -23, 12, 3.5)

  // Mast & rotating radar bar
  ctx.strokeStyle = '#94a3b8'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-6, -28)
  ctx.lineTo(-6, -46)
  ctx.stroke()

  const radarW = 4 + Math.abs(Math.cos(clock * 4.5)) * 11
  ctx.strokeStyle = barrageReady ? '#facc15' : '#38bdf8'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-6 - radarW, -44)
  ctx.lineTo(-6 + radarW, -44)
  ctx.stroke()

  // Fore & Aft rotating naval deck gun turrets
  const kick = recoil * 5
  for (const [tx, ty] of [
    [28, -5],
    [-36, -5]
  ] as const) {
    ctx.save()
    ctx.translate(tx, ty)
    ctx.rotate(aimAngle)
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(4 - kick, -3.5, 22, 2.4)
    ctx.fillRect(4 - kick, 1.1, 22, 2.4)
    ctx.fillStyle = '#475569'
    ctx.beginPath()
    ctx.roundRect(-8, -6, 16, 12, 3)
    ctx.fill()
    ctx.strokeStyle = barrageReady ? '#facc15' : '#38bdf8'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()
  }

  ctx.restore()
}

function drawSeaTarget(
  ctx: CanvasRenderingContext2D,
  target: SeaTarget,
  x: number,
  y: number,
  clock: number,
  isLocked: boolean
): void {
  const bob = target.kind === 'missile' ? 0 : Math.sin(clock * 3.4 + target.bobPhase) * 2.2
  const shiftX = target.hullRecoil * 5.5

  ctx.save()
  ctx.translate(x + shiftX, y + bob)

  if (target.kind === 'missile') {
    // Airborne sea-skimming anti-ship missile with glowing exhaust plume
    const flame = 12 + Math.sin(clock * 45) * 4
    const grad = ctx.createLinearGradient(14, 0, 14 + flame, 0)
    grad.addColorStop(0, 'rgba(251, 146, 60, 0.95)')
    grad.addColorStop(1, 'rgba(251, 146, 60, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(13, -3)
    ctx.lineTo(15 + flame, 0)
    ctx.lineTo(13, 3)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#f8fafc'
    ctx.strokeStyle = isLocked ? '#38bdf8' : '#ef4444'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(-16, 0)
    ctx.lineTo(-8, -3.5)
    ctx.lineTo(13, -3.5)
    ctx.lineTo(13, 3.5)
    ctx.lineTo(-8, 3.5)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Red warhead nose cone & tail fins
    ctx.fillStyle = '#ef4444'
    ctx.beginPath()
    ctx.moveTo(-16, 0)
    ctx.lineTo(-9, -3.2)
    ctx.lineTo(-9, 3.2)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#64748b'
    ctx.fillRect(6, -6.5, 4, 3)
    ctx.fillRect(6, 3.5, 4, 3)
    ctx.restore()
    return
  }

  // Trailing white foam wake behind surface ship
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.34)'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(18, 9)
  ctx.lineTo(54 + Math.sin(clock * 5 + target.bobPhase) * 4, 9)
  ctx.stroke()

  if (target.kind === 'dreadnought') {
    const damaged = target.hp < target.maxHp
    // Heavy armored twin-turret battleship hull
    ctx.fillStyle = damaged ? '#334155' : '#1e293b'
    ctx.strokeStyle = isLocked ? '#38bdf8' : damaged ? '#fb923c' : '#94a3b8'
    ctx.lineWidth = isLocked ? 2 : 1.5
    ctx.beginPath()
    ctx.moveTo(-42, 0)
    ctx.lineTo(-30, 11)
    ctx.lineTo(38, 11)
    ctx.lineTo(42, -3)
    ctx.lineTo(-34, -3)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Heavy superstructure
    ctx.fillStyle = '#475569'
    ctx.fillRect(-14, -18, 28, 15)
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(-10, -14, 7, 3)

    // Dual heavy forward cannon barrels
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(-38, -7, 16, 2.6)
    ctx.fillRect(-36, -4, 14, 2.2)

    // Armor integrity bar (2 stages)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
    ctx.fillRect(-20, -26, 40, 4.5)
    ctx.fillStyle = damaged ? '#fb923c' : '#38bdf8'
    ctx.fillRect(-19, -25, 38 * (target.hp / target.maxHp), 2.5)

    // Rising smoke plume when armor is cracked
    if (damaged) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)'
      const puff = (clock * 22) % 16
      ctx.beginPath()
      ctx.arc(2 + puff * 0.7, -20 - puff, 5.5, 0, Math.PI * 2)
      ctx.arc(8 + puff * 0.5, -26 - puff * 0.8, 4.2, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (target.kind === 'destroyer') {
    // Sleek guided-missile destroyer
    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = isLocked ? '#38bdf8' : '#cbd5e1'
    ctx.lineWidth = isLocked ? 1.8 : 1.3
    ctx.beginPath()
    ctx.moveTo(-32, 0)
    ctx.lineTo(-22, 9)
    ctx.lineTo(28, 9)
    ctx.lineTo(31, -2)
    ctx.lineTo(-26, -2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#334155'
    ctx.fillRect(-8, -14, 18, 12)
    ctx.fillStyle = '#f97316'
    ctx.fillRect(-16, -6, 6, 4) // VLS missile cell glow
  } else if (target.kind === 'repair') {
    // Golden Allied Salvage / Repair Tug
    ctx.fillStyle = '#92400e'
    ctx.strokeStyle = '#facc15'
    ctx.lineWidth = 1.7
    ctx.beginPath()
    ctx.moveTo(-24, 1)
    ctx.lineTo(-17, 9)
    ctx.lineTo(22, 9)
    ctx.lineTo(24, -2)
    ctx.lineTo(-19, -2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#facc15'
    ctx.fillRect(-7, -12, 14, 10)
    ctx.fillStyle = '#991b1b'
    ctx.fillRect(-1.5, -10, 3, 6)
    ctx.fillRect(-3, -8.5, 6, 3)
  } else {
    // Fast Torpedo Boat
    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = isLocked ? '#38bdf8' : '#94a3b8'
    ctx.lineWidth = isLocked ? 1.8 : 1.2
    ctx.beginPath()
    ctx.moveTo(-23, 2)
    ctx.lineTo(-14, 8)
    ctx.lineTo(20, 8)
    ctx.lineTo(22, 0)
    ctx.lineTo(-16, -1)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(-5, -6, 10, 5)
  }

  ctx.restore()
}

export default function AnagramBurstGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('anagram-burst')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(aegisFleetBgUrl)
  const fxRef = useRef(new CanvasFxSystem())

  const targetsRef = useRef<SeaTarget[]>([])
  const lockedIdRef = useRef<number | null>(null)
  const aimAngleRef = useRef(0)
  const recoilRef = useRef(0)
  const hullHitRef = useRef(0)
  const sunkRef = useRef(0)
  const barrageChargeRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnCountRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)

  const spawnVessel = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = targetsRef.current
    const surfaceShips = active.filter((t) => t.kind !== 'missile')
    if (surfaceShips.length >= Math.min(5, 3 + Math.floor(level / 2))) return

    spawnCountRef.current += 1
    let kind: VesselKind = 'torpedo'
    if (spawnCountRef.current % 9 === 0 && !active.some((t) => t.kind === 'repair')) {
      kind = 'repair'
    } else if (
      level >= 2 &&
      spawnCountRef.current % 5 === 0 &&
      !active.some((t) => t.kind === 'dreadnought')
    ) {
      kind = 'dreadnought'
    } else if (spawnCountRef.current % 2 === 0) {
      kind = 'destroyer'
    }

    const busyRight = new Set(surfaceShips.filter((s) => s.xRatio > 0.68).map((s) => s.lane))
    const openLanes = ([0, 1, 2] as const).filter((lane) => !busyRight.has(lane))
    const pool = openLanes.length > 0 ? openLanes : ([0, 1, 2] as const)
    const lane = pool[Math.floor(Math.random() * pool.length)]

    const text = actions.nextWord({
      minLength: kind === 'dreadnought' ? 5 : kind === 'torpedo' ? 3 : 4,
      maxLength: kind === 'dreadnought' ? 8 : kind === 'torpedo' ? 5 : Math.min(8, 5 + level),
      excludeFirstLetters: active.map((t) => t.text[0] ?? ''),
      excludeWords: active.map((t) => t.text)
    })

    const baseSpeed = 0.055 + (level - 1) * 0.0085
    const speed =
      kind === 'torpedo'
        ? baseSpeed * 1.32
        : kind === 'dreadnought'
          ? baseSpeed * 0.68
          : kind === 'repair'
            ? baseSpeed * 0.85
            : baseSpeed

    targetsRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      kind,
      lane,
      xRatio: 0.95,
      yRatio: SEA_LANES[lane],
      speed,
      hp: kind === 'dreadnought' ? 2 : 1,
      maxHp: kind === 'dreadnought' ? 2 : 1,
      missileCooldown: kind === 'destroyer' ? 3.8 + Math.random() * 2.0 : 99,
      hullRecoil: 0,
      bobPhase: Math.random() * Math.PI * 2
    })
  }, [])

  const launchAntiShipMissile = useCallback((origin: SeaTarget, actions: GameEngineActions) => {
    const active = targetsRef.current
    if (active.filter((t) => t.kind === 'missile').length >= 2) return

    const text = actions.nextWord({
      minLength: 3,
      maxLength: 4,
      excludeFirstLetters: active.map((t) => t.text[0] ?? ''),
      excludeWords: active.map((t) => t.text)
    })

    targetsRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      kind: 'missile',
      lane: origin.lane,
      xRatio: Math.max(0.45, origin.xRatio - 0.03),
      yRatio: 0.22 + (origin.lane === 2 ? 0.1 : origin.lane * 0.05),
      speed: 0.115 + (actions.getMetrics().level - 1) * 0.011,
      hp: 1,
      maxHp: 1,
      missileCooldown: 99,
      hullRecoil: 0,
      bobPhase: 0
    })

    const rect = canvasRef.current?.getBoundingClientRect()
    const w = rect?.width ?? 860
    const h = rect?.height ?? 480
    fxRef.current.burst(origin.xRatio * w, origin.yRatio * h - 10, ['#fb923c', '#e2e8f0'], {
      count: 10,
      speedMin: 35,
      speedMax: 110
    })
  }, [])

  const triggerBroadsideBarrage = useCallback(
    (actions: GameEngineActions) => {
      if (barrageChargeRef.current < BARRAGE_CHARGE_MAX) return
      const active = targetsRef.current
      if (active.length === 0) return

      barrageChargeRef.current = 0
      recoilRef.current = 1.4
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 860
      const height = rect?.height ?? 480
      const shipX = width * 0.12
      const shipY = height * 0.64

      let totalGained = 0
      for (const target of active) {
        const tx = target.xRatio * width
        const ty = target.yRatio * height
        fxRef.current.fireBullet({
          x: shipX + 26,
          y: shipY - 8,
          targetX: tx,
          targetY: ty,
          speed: 980,
          color: '#facc15',
          caliber: 1.45,
          arcHeight: 75 + Math.random() * 55,
          impactSparks: 10,
          impactKind: target.kind === 'missile' ? 'spark' : 'splash'
        })
        fxRef.current.burst(tx, ty, ['#fb923c', '#facc15', '#e0f2fe'], {
          kind: target.kind === 'missile' ? 'spark' : 'splash',
          count: 16
        })
        fxRef.current.ring(tx, ty, '#facc15', { startRadius: 12, expandSpeed: 200 })

        if (target.kind === 'repair') {
          actions.gainLife(1, 'Broadside Escort · +1 Shield')
        } else if (target.kind === 'dreadnought') {
          actions.reportBossKill()
        }
        totalGained += actions.completeWord(target.text, 25)
        sunkRef.current += 1
      }

      targetsRef.current = []
      lockedIdRef.current = null
      fxRef.current.triggerShake(0.95, -1, 0)
      fxRef.current.triggerHitStop(0.05)
      fxRef.current.popup(
        width * 0.52,
        height * 0.36,
        `BROADSIDE BARRAGE · +${totalGained}`,
        '#facc15',
        true
      )
      actions.playSfx('powerup')
      actions.announce('Broadside Artillery Barrage — Fleet Obliterated!', 'powerup')
      spawnVessel(actions)
    },
    [spawnVessel]
  )

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = clockRef.current
    const fx = fxRef.current
    const shipX = width * 0.12
    const shipY = height * 0.64
    const barrageReady = barrageChargeRef.current >= BARRAGE_CHARGE_MAX

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    fx.applyCamera(ctx)

    // Twilight open-ocean naval defense backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#081326',
      fallbackBottom: '#0c233d',
      scrimTop: 0.22,
      scrimBottom: 0.34
    })

    // Subtle animated twilight ocean swell lines across the 3 sea lanes
    ctx.save()
    for (let i = 0; i < 6; i += 1) {
      const wy = height * (0.42 + i * 0.1)
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(125, 211, 252, 0.11)' : 'rgba(186, 230, 253, 0.08)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      for (let x = 0; x <= width; x += 48) {
        const dy = Math.sin(x * 0.018 + t * (1.8 + i * 0.25) + i) * 2.6
        if (x === 0) ctx.moveTo(x, wy + dy)
        else ctx.lineTo(x, wy + dy)
      }
      ctx.stroke()
    }
    ctx.restore()

    // Defense perimeter line ahead of allied battleship
    const defenseX = width * SHIP_DEFENSE_RATIO
    ctx.save()
    ctx.strokeStyle = hullHitRef.current > 0 ? '#ef4444' : 'rgba(56, 189, 248, 0.26)'
    ctx.lineWidth = hullHitRef.current > 0 ? 2.5 : 1.2
    ctx.setLineDash([5, 7])
    ctx.beginPath()
    ctx.moveTo(defenseX, height * 0.14)
    ctx.lineTo(defenseX, height * 0.92)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()

    // Pass 1: Allied Aegis Battleship & Enemy Warships / Missiles
    drawAlliedBattleship(ctx, shipX, shipY, aimAngleRef.current, recoilRef.current, t, barrageReady)

    for (const target of targetsRef.current) {
      const tx = target.xRatio * width
      const ty = target.yRatio * height
      drawSeaTarget(ctx, target, tx, ty, t, target.id === lockedIdRef.current)
    }

    // Pass 2: Combat FX BEHIND word plaques (naval shells, ocean plumes, explosions)
    fx.renderCombatFx(ctx, t)

    // Pass 3: Steady, fixed-column high-contrast word plaques cleanly on top
    for (const target of targetsRef.current) {
      const tx = target.xRatio * width
      const ty = target.yRatio * height
      const isLocked = target.id === lockedIdRef.current
      const isDanger = target.xRatio < 0.36 || target.kind === 'missile'
      const borderCol =
        target.kind === 'repair'
          ? '#facc15'
          : target.kind === 'missile'
            ? '#ef4444'
            : isLocked
              ? '#38bdf8'
              : isDanger
                ? '#f97316'
                : 'rgba(203, 213, 225, 0.5)'

      const labelY = target.kind === 'missile' ? ty + 22 : ty + 27
      if (target.kind === 'missile') {
        ctx.save()
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#fca5a5'
        ctx.fillText('INCOMING MISSILE', tx, ty - 14)
        ctx.restore()
      } else if (target.kind === 'repair') {
        ctx.save()
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#facc15'
        ctx.fillText('REPAIR TUG · +1 SHIELD', tx, ty - 22)
        ctx.restore()
      } else if (target.kind === 'dreadnought') {
        ctx.save()
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = target.hp < target.maxHp ? '#fb923c' : '#93c5fd'
        ctx.fillText(target.hp < target.maxHp ? 'ARMOR CRACKED' : 'ARMORED ×2', tx, ty - 34)
        ctx.restore()
      }

      drawWordPlaque(ctx, {
        x: tx,
        y: labelY,
        word: target.text,
        typed: target.typed,
        borderColor: borderCol,
        typedColor: target.kind === 'repair' ? '#facc15' : '#fbbf24',
        restColor: isLocked ? '#ffffff' : isDanger ? '#fca5a5' : '#e2e8f0',
        bgColor: 'rgba(7, 11, 20, 0.96)',
        fontSize: 14,
        minWidth: 44,
        highlighted: isLocked || target.kind === 'repair' || target.kind === 'missile',
        destroyTyped: true
      })
    }

    // Pass 4: Foreground shards & floating score popups
    fx.renderOverlayFx(ctx)
    ctx.restore()

    // Compact top-left Fleet & Broadside Barrage HUD
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 12px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(`VESSELS SUNK: ${sunkRef.current}`, 18, 14)

    if (barrageReady) {
      ctx.fillStyle = '#facc15'
      ctx.fillText('BROADSIDE READY · PRESS SPACE', 18, 33)
    } else {
      ctx.fillStyle = '#94a3b8'
      ctx.fillText(`BROADSIDE CHARGE: ${barrageChargeRef.current}/${BARRAGE_CHARGE_MAX}`, 18, 33)
      // Subtle inline charge segments
      for (let i = 0; i < BARRAGE_CHARGE_MAX; i += 1) {
        ctx.fillStyle = i < barrageChargeRef.current ? '#38bdf8' : 'rgba(148, 163, 184, 0.24)'
        ctx.fillRect(18 + i * 22, 50, 18, 3.5)
      }
    }
    ctx.restore()
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'anagram-burst',
    initialLives: 4,
    onReset: () => {
      targetsRef.current = []
      lockedIdRef.current = null
      aimAngleRef.current = 0
      recoilRef.current = 0
      hullHitRef.current = 0
      sunkRef.current = 0
      barrageChargeRef.current = 0
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      fxRef.current.reset()
      drawFrame()
    },
    onStart: (actions) => {
      spawnVessel(actions)
      spawnTimerRef.current = 0.9
      drawFrame()
    },
    onTick: (dt, actions) => {
      const simDt = fxRef.current.step(dt)
      clockRef.current += simDt
      if (simDt === 0) {
        drawFrame()
        return
      }

      recoilRef.current = Math.max(0, recoilRef.current - simDt * 10)
      hullHitRef.current = Math.max(0, hullHitRef.current - simDt * 2.5)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 860
      const height = rect?.height ?? 480
      const level = actions.getMetrics().level

      spawnTimerRef.current -= simDt
      if (spawnTimerRef.current <= 0 || targetsRef.current.length === 0) {
        spawnVessel(actions)
        spawnTimerRef.current = Math.max(1.05, 2.45 - (level - 1) * 0.14)
      }

      const kept: SeaTarget[] = []
      let breaches = 0
      for (const target of targetsRef.current) {
        target.xRatio -= target.speed * simDt
        target.hullRecoil = Math.max(0, target.hullRecoil - simDt * 9)

        // Guided-Missile Destroyers fire interceptable anti-ship missiles mid-voyage
        if (target.kind === 'destroyer' && target.xRatio < 0.82 && target.xRatio > 0.42) {
          target.missileCooldown -= simDt
          if (target.missileCooldown <= 0) {
            target.missileCooldown = 6.2
            launchAntiShipMissile(target, actions)
          }
        }

        if (target.xRatio <= SHIP_DEFENSE_RATIO) {
          if (target.kind !== 'repair') {
            breaches += 1
            const bx = width * SHIP_DEFENSE_RATIO
            const by = target.yRatio * height
            fxRef.current.burst(bx, by, ['#ef4444', '#fb923c', '#ffffff'], { count: 22 })
            fxRef.current.ring(bx, by, '#ef4444', { startRadius: 14, expandSpeed: 190 })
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
          : undefined) ?? [...kept].sort((a, b) => a.xRatio - b.xRatio)[0]
      if (focus) {
        const shipX = width * 0.12 + 28
        const shipY = height * 0.64 - 5
        const desired = Math.atan2(focus.yRatio * height - shipY, focus.xRatio * width - shipX)
        aimAngleRef.current += (desired - aimAngleRef.current) * Math.min(1, simDt * 16)
      }

      if (breaches > 0) {
        hullHitRef.current = 1
        fxRef.current.triggerShake(0.85, -1, 0)
        fxRef.current.triggerHitStop(0.045)
        actions.loseLife(breaches)
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      if (char === ' ') {
        triggerBroadsideBarrage(actions)
        drawFrame()
        return
      }

      const active = targetsRef.current
      let target =
        lockedIdRef.current !== null
          ? active.find((item) => item.id === lockedIdRef.current)
          : undefined

      if (!target) {
        // Prioritize urgent airborne missiles first if starting letter matches, otherwise closest vessel
        target = active
          .filter((item) => item.text[0] === char)
          .sort((a, b) => {
            if (a.kind === 'missile' && b.kind !== 'missile') return -1
            if (b.kind === 'missile' && a.kind !== 'missile') return 1
            return a.xRatio - b.xRatio
          })[0]
        if (!target) {
          actions.registerMiss()
          return
        }
        lockedIdRef.current = target.id
      }

      if (char !== target.text[target.typed]) {
        actions.registerMiss()
        return
      }

      const destroyedChar = target.text[target.typed]
      actions.registerHit()
      target.typed += 1
      target.hullRecoil = 1
      recoilRef.current = 1

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 860
      const height = rect?.height ?? 480
      const tx = target.xRatio * width
      const ty = target.yRatio * height
      const shipX = width * 0.12 + 28
      const shipY = height * 0.64 - 5
      aimAngleRef.current = Math.atan2(ty - shipY, tx - shipX)

      const isMissile = target.kind === 'missile'
      const shellColor = target.kind === 'repair' ? '#facc15' : isMissile ? '#38bdf8' : '#fbbf24'
      fxRef.current.fireBullet({
        x: shipX + Math.cos(aimAngleRef.current) * 24,
        y: shipY + Math.sin(aimAngleRef.current) * 24,
        targetX: tx,
        targetY: ty,
        speed: isMissile ? 2400 : 1750,
        color: shellColor,
        caliber: isMissile ? 0.95 : 1.15,
        arcHeight: isMissile ? 0 : 22,
        impactSparks: isMissile ? 5 : 4,
        impactKind: isMissile ? 'spark' : 'splash'
      })

      const labelY = isMissile ? ty + 22 : ty + 27
      fxRef.current.destroyLetter(tx, labelY - 2, destroyedChar, shellColor, 14)

      if (target.typed >= target.text.length) {
        if (target.hp > 1) {
          // Stage 1 Armor Cracked on Dreadnought — assign fresh second word!
          target.hp -= 1
          target.typed = 0
          target.text = actions.nextWord({
            minLength: 5,
            maxLength: 8,
            excludeFirstLetters: active.map((item) => item.text[0] ?? ''),
            excludeWords: active.map((item) => item.text)
          })
          fxRef.current.burst(tx, ty, ['#fb923c', '#facc15', '#e0f2fe'], {
            kind: 'splash',
            count: 16
          })
          fxRef.current.ring(tx, ty, '#fb923c', { startRadius: 12, expandSpeed: 165 })
          fxRef.current.triggerShake(0.32, -1, 0)
          fxRef.current.popup(tx, ty - 22, 'ARMOR CRACKED!', '#fb923c', true)
          actions.playSfx('powerup')
          drawFrame()
          return
        }

        const bonus =
          target.kind === 'dreadnought'
            ? 45
            : target.kind === 'missile'
              ? 30
              : target.kind === 'repair'
                ? 25
                : 16
        const gained = actions.completeWord(target.text, bonus)
        sunkRef.current += 1
        barrageChargeRef.current = Math.min(BARRAGE_CHARGE_MAX, barrageChargeRef.current + 1)

        const heavy = target.kind === 'dreadnought' || target.kind === 'repair'
        fxRef.current.burst(
          tx,
          ty,
          isMissile ? ['#38bdf8', '#fb923c', '#ffffff'] : ['#fb923c', '#facc15', '#e0f2fe'],
          {
            kind: isMissile ? 'spark' : 'splash',
            count: heavy ? 28 : 18
          }
        )
        fxRef.current.ring(tx, ty, target.kind === 'repair' ? '#facc15' : '#fb923c', {
          startRadius: 12,
          expandSpeed: heavy ? 220 : 175
        })
        fxRef.current.triggerShake(heavy ? 0.68 : 0.34, -1, 0)
        if (heavy) fxRef.current.triggerHitStop(0.042)

        if (target.kind === 'repair') {
          actions.gainLife(1, 'Repair Tug Escorted · +1 Shield')
          fxRef.current.popup(tx, ty - 20, `+1 SHIELD · +${gained}`, '#facc15', true)
        } else if (isMissile) {
          fxRef.current.popup(tx, ty - 18, `INTERCEPT +${gained}`, '#38bdf8', true)
        } else if (target.kind === 'dreadnought') {
          actions.reportBossKill()
          fxRef.current.popup(tx, ty - 22, `DREADNOUGHT SUNK +${gained}`, '#facc15', true)
        } else {
          fxRef.current.popup(tx, ty - 18, `+${gained}`, '#fbbf24')
        }

        targetsRef.current = active.filter((item) => item.id !== target!.id)
        lockedIdRef.current = null
        if (targetsRef.current.length === 0) spawnVessel(actions)
      }
      drawFrame()
    }
  })

  useEffect(() => {
    drawFrame()
    const onResize = () => drawFrame()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [drawFrame])

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Sink incoming warships & shoot down airborne missiles · Crack Armored Dreadnoughts twice · 5 kills charge Spacebar Broadside Barrage"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
