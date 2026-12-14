/**
 * Lane Rush — Canvas 2D 3-Lane Express Armored Rail Turret.
 * Armored rail-drones surge down 3 parallel steel bridge tracks. Your gliding
 * twin-barrel turret slides into the locked lane and fires small real physical
 * bullets with brass casing ejection and knockback, destroying each letter one
 * by one with zero blinking until the target shatters.
 */

import { useCallback, useRef } from 'react'
import laneRushBgUrl from '../../../assets/images/lane_rush_bg_1797209859498.jpg'
import {
  CanvasFxSystem,
  drawWordPlaque,
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Barrier {
  id: number
  text: string
  typed: number
  lane: 0 | 1 | 2
  /** Normalized horizontal coordinate (0.94 = right entry, 0.13 = gate breach). */
  xRatio: number
  speed: number
  hullRecoil: number
  isRepair?: boolean
}

const LANE_COUNT = 3
const GATE_RATIO = 0.13

export default function TrackRunnerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('track-runner')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(laneRushBgUrl)
  const fxRef = useRef(new CanvasFxSystem())

  const barriersRef = useRef<Barrier[]>([])
  const lockedRef = useRef<number | null>(null)
  const sledLaneYRef = useRef(1)
  const targetLaneRef = useRef(1)
  const recoilRef = useRef(0)
  const barrelFlipRef = useRef(0)
  const gateHitRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnCountRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)

  const spawnBarrier = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = barriersRef.current
    if (active.length >= Math.min(6, 3 + Math.floor(level / 2))) return

    const busyRight = new Set(active.filter((b) => b.xRatio > 0.65).map((b) => b.lane))
    const open = ([0, 1, 2] as const).filter((lane) => !busyRight.has(lane))
    const pool = open.length > 0 ? open : ([0, 1, 2] as const)
    const lane = pool[Math.floor(Math.random() * pool.length)]

    const text = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeFirstLetters: active.map((b) => b.text[0] ?? ''),
      excludeWords: active.map((b) => b.text)
    })

    const speed = (0.115 + (level - 1) * 0.017) * (0.9 + Math.random() * 0.22)
    spawnCountRef.current += 1
    const isRepair = spawnCountRef.current % 8 === 0 && !active.some((b) => b.isRepair)

    barriersRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      lane,
      xRatio: 0.94,
      speed: isRepair ? speed * 0.92 : speed,
      hullRecoil: 0,
      isRepair
    })
  }, [])

  const laneCenterY = (lane: number, height: number) => {
    const topPad = height * 0.24
    const span = height * 0.52
    return topPad + (lane / (LANE_COUNT - 1)) * span
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const t = clockRef.current
    const fx = fxRef.current
    const gateX = width * GATE_RATIO
    const laneHeight = Math.min(78, height * 0.21)

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    fx.applyCamera(ctx)

    // Twilight elevated steel harbor bridge backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#070b1a',
      fallbackBottom: '#090e1f',
      scrimTop: 0.44,
      scrimBottom: 0.54
    })

    // Draw 3 armored steel rail lanes with scrolling track ties
    for (let lane = 0; lane < LANE_COUNT; lane += 1) {
      const cy = laneCenterY(lane, height)
      const top = cy - laneHeight / 2
      const isFocused = targetLaneRef.current === lane

      ctx.fillStyle = isFocused ? 'rgba(15, 23, 42, 0.72)' : 'rgba(9, 13, 24, 0.62)'
      ctx.strokeStyle = isFocused ? `${palette.accent}78` : 'rgba(148, 163, 184, 0.22)'
      ctx.lineWidth = isFocused ? 1.5 : 1
      ctx.beginPath()
      ctx.roundRect(16, top, width - 32, laneHeight, 12)
      ctx.fill()
      ctx.stroke()

      // Twin steel guide rails
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(gateX + 12, cy - 12)
      ctx.lineTo(width - 24, cy - 12)
      ctx.moveTo(gateX + 12, cy + 12)
      ctx.lineTo(width - 24, cy + 12)
      ctx.stroke()

      // Scrolling track sleeper bolts rushing right-to-left
      const spacing = 58
      const offset = (t * 215) % spacing
      ctx.strokeStyle = isFocused ? `${palette.accent}35` : 'rgba(148, 163, 184, 0.18)'
      ctx.lineWidth = 1.5
      for (let rx = width - 24 - offset; rx > gateX + 14; rx -= spacing) {
        ctx.beginPath()
        ctx.moveTo(rx, cy - 14)
        ctx.lineTo(rx, cy + 14)
        ctx.stroke()
      }

      // Lane label on far left
      ctx.font = '700 10px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = isFocused ? palette.accent : '#94a3b8'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(`0${lane + 1}`, 26, cy)
    }

    // Left Defense Perimeter Gate
    ctx.save()
    ctx.strokeStyle = gateHitRef.current > 0 ? '#ef4444' : 'rgba(239, 68, 68, 0.55)'
    ctx.lineWidth = gateHitRef.current > 0 ? 3.2 : 1.8
    ctx.beginPath()
    ctx.moveTo(gateX, 24)
    ctx.lineTo(gateX, height - 24)
    ctx.stroke()
    ctx.restore()

    // Armored Tactical Twin-Barrel Rail Turret Sled
    const sledY = laneCenterY(sledLaneYRef.current, height)
    const sledX = gateX - 6
    const kick = recoilRef.current * 5.5
    ctx.save()
    ctx.translate(sledX - kick, sledY)

    // Rear drive thruster glow
    ctx.fillStyle = `${palette.accent}45`
    ctx.beginPath()
    ctx.ellipse(-15, 0, 10 + Math.sin(t * 28) * 1.5, 5.5, 0, 0, Math.PI * 2)
    ctx.fill()

    // Twin precision rifle/autocannon barrels
    ctx.fillStyle = '#cbd5e1'
    ctx.fillRect(6, -7.5, 22, 3.6)
    ctx.fillRect(6, 3.9, 22, 3.6)
    ctx.fillStyle = '#475569'
    ctx.fillRect(22, -8, 6, 4.6)
    ctx.fillRect(22, 3.4, 6, 4.6)

    // Armored chassis hull
    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = palette.accent
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(14, -9)
    ctx.lineTo(18, 0)
    ctx.lineTo(14, 9)
    ctx.lineTo(-10, 13)
    ctx.lineTo(-15, 7)
    ctx.lineTo(-15, -7)
    ctx.lineTo(-10, -13)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Optical sensor dome
    ctx.fillStyle = palette.accent
    ctx.beginPath()
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(1.2, -1, 1.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Pass 1: Draw incoming armored rail-drone hulls (offset cleanly ahead of the word plaque)
    for (const b of barriersRef.current) {
      const bx = b.xRatio * width
      const by = laneCenterY(b.lane, height)
      const isLocked = b.id === lockedRef.current
      const isDanger = b.xRatio < 0.28
      const repairGold = '#facc15'
      const borderCol = b.isRepair
        ? repairGold
        : isLocked
          ? palette.accent
          : isDanger
            ? '#ef4444'
            : '#64748b'

      const droneX = bx - 54 + b.hullRecoil * 4.5
      ctx.save()
      ctx.translate(droneX, by)
      // Armored wedge front shield
      ctx.fillStyle = '#1e293b'
      ctx.strokeStyle = borderCol
      ctx.lineWidth = isLocked || b.isRepair ? 1.8 : 1.2
      ctx.beginPath()
      ctx.moveTo(-14, 0)
      ctx.lineTo(-4, -12)
      ctx.lineTo(10, -10)
      ctx.lineTo(10, 10)
      ctx.lineTo(-4, 12)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()

      // Glowing core eye on drone hull
      ctx.fillStyle = b.isRepair ? repairGold : isDanger ? '#ef4444' : palette.accent
      ctx.beginPath()
      ctx.arc(-2, 0, 3.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // Pass 2: Combat FX BEHIND word plaques (bullets impact armored drone hulls, never obscure letters)
    fx.renderCombatFx(ctx, t)

    // Pass 3: Rock-steady high-contrast word plaques always cleanly on top
    for (const b of barriersRef.current) {
      const bx = b.xRatio * width
      const by = laneCenterY(b.lane, height)
      const isLocked = b.id === lockedRef.current
      const isDanger = b.xRatio < 0.28
      const repairGold = '#facc15'
      const borderCol = b.isRepair
        ? repairGold
        : isLocked
          ? palette.accent
          : isDanger
            ? '#ef4444'
            : 'rgba(148, 163, 184, 0.48)'

      if (b.isRepair) {
        ctx.save()
        ctx.font = '700 9px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = repairGold
        ctx.fillText('+1 SHIELD', bx, by - 25)
        ctx.restore()
      }

      drawWordPlaque(ctx, {
        x: bx,
        y: by,
        word: b.text,
        typed: b.typed,
        borderColor: borderCol,
        typedColor: b.isRepair ? repairGold : '#fbbf24',
        restColor: isLocked ? '#ffffff' : isDanger ? '#fca5a5' : '#cbd5e1',
        bgColor: 'rgba(7, 11, 20, 0.96)',
        fontSize: 15,
        minWidth: 48,
        highlighted: isLocked || Boolean(b.isRepair),
        destroyTyped: true
      })
    }

    // Pass 4: Foreground shards & floating score popups
    fx.renderOverlayFx(ctx)
    ctx.restore()
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'track-runner',
    initialLives: 4,
    onReset: () => {
      barriersRef.current = []
      lockedRef.current = null
      sledLaneYRef.current = 1
      targetLaneRef.current = 1
      recoilRef.current = 0
      barrelFlipRef.current = 0
      gateHitRef.current = 0
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      fxRef.current.reset()
      drawFrame()
    },
    onStart: (actions) => {
      spawnBarrier(actions)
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

      recoilRef.current = Math.max(0, recoilRef.current - simDt * 12)
      gateHitRef.current = Math.max(0, gateHitRef.current - simDt * 2.8)
      sledLaneYRef.current += (targetLaneRef.current - sledLaneYRef.current) * Math.min(1, simDt * 20)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 440
      const level = actions.getMetrics().level

      spawnTimerRef.current -= simDt
      if (spawnTimerRef.current <= 0 || barriersRef.current.length === 0) {
        spawnBarrier(actions)
        spawnTimerRef.current = Math.max(0.85, 2.15 - (level - 1) * 0.14)
      }

      const survivors: Barrier[] = []
      let breaches = 0
      for (const b of barriersRef.current) {
        b.xRatio -= b.speed * simDt
        b.hullRecoil = Math.max(0, b.hullRecoil - simDt * 11)
        if (b.xRatio <= GATE_RATIO + 0.03) {
          breaches += 1
          const gy = laneCenterY(b.lane, height)
          fxRef.current.burst(width * GATE_RATIO, gy, ['#ef4444', '#fca5a5'], { count: 18 })
          fxRef.current.ring(width * GATE_RATIO, gy, '#ef4444', { startRadius: 12, expandSpeed: 180 })
          if (lockedRef.current === b.id) lockedRef.current = null
        } else {
          survivors.push(b)
        }
      }
      barriersRef.current = survivors

      if (breaches > 0) {
        gateHitRef.current = 1
        fxRef.current.triggerShake(0.85, -1, 0)
        fxRef.current.triggerHitStop(0.04)
        actions.loseLife(breaches)
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const active = barriersRef.current
      let target =
        lockedRef.current !== null ? active.find((b) => b.id === lockedRef.current) : undefined

      if (!target) {
        target = active.filter((b) => b.text[0] === char).sort((a, b) => a.xRatio - b.xRatio)[0]
        if (!target) {
          actions.registerMiss()
          return
        }
        lockedRef.current = target.id
        targetLaneRef.current = target.lane
      }

      if (char !== target.text[target.typed]) {
        actions.registerMiss()
        return
      }

      const destroyedChar = target.text[target.typed]
      actions.registerHit()
      target.typed += 1
      target.hullRecoil = 1
      targetLaneRef.current = target.lane
      recoilRef.current = 1
      barrelFlipRef.current = 1 - barrelFlipRef.current

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 440
      const bx = target.xRatio * width
      const by = laneCenterY(target.lane, height)
      const impactX = Math.max(width * GATE_RATIO + 36, bx - 64)
      const piercing = actions.getMetrics().combo >= 6
      const bulletColor = target.isRepair || piercing ? '#fbbf24' : '#f59e0b'
      const muzzleX = width * GATE_RATIO + 22
      const barrelOffset = barrelFlipRef.current === 0 ? -5.6 : 5.6

      // Fire real physical compact bullet(s) into the drone's front armor shield (zero text occlusion)
      if (piercing) {
        fxRef.current.fireBullet({
          x: muzzleX,
          y: by - 5.6,
          targetX: impactX,
          targetY: by - 4,
          speed: 2350,
          color: '#fbbf24',
          caliber: 1.1
        })
        fxRef.current.fireBullet({
          x: muzzleX,
          y: by + 5.6,
          targetX: impactX,
          targetY: by + 4,
          speed: 2350,
          color: '#fbbf24',
          caliber: 1.1,
          ejectCasing: false
        })
      } else {
        fxRef.current.fireBullet({
          x: muzzleX,
          y: by + barrelOffset,
          targetX: impactX,
          targetY: by,
          speed: 2150,
          color: bulletColor,
          caliber: 0.95
        })
      }

      // Destroy the shot letter cleanly upward away from the steady word plaque
      fxRef.current.destroyLetter(bx - 12, by - 4, destroyedChar, bulletColor, 15)

      if (target.typed >= target.text.length) {
        const distBonus = Math.round(((target.xRatio - GATE_RATIO) / (0.94 - GATE_RATIO)) * 20)
        const repairBonus = target.isRepair ? 25 : 0
        const gained = actions.completeWord(target.text, distBonus + repairBonus)

        fxRef.current.burst(bx, by, target.isRepair ? ['#facc15', '#ffffff'] : ['#fbbf24', '#38bdf8'], {
          count: target.isRepair ? 24 : 16
        })
        fxRef.current.ring(bx, by, target.isRepair ? '#facc15' : '#38bdf8', {
          startRadius: 10,
          expandSpeed: 185
        })
        fxRef.current.triggerShake(target.isRepair ? 0.65 : 0.34, -1, 0)
        if (target.isRepair) fxRef.current.triggerHitStop(0.038)

        if (target.isRepair) {
          actions.gainLife(1, 'Shield Core Repaired · +1 Shield')
          fxRef.current.popup(bx, by - 16, `+1 SHIELD · +${gained}`, '#facc15', true)
        } else {
          fxRef.current.popup(bx, by - 16, `+${gained}`, '#fbbf24')
        }

        barriersRef.current = active.filter((b) => b.id !== target!.id)
        lockedRef.current = null
        if (barriersRef.current.length === 0) spawnBarrier(actions)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Every shot fires real kinetic rounds & destroys one letter · 6× combo unlocks Twin AP Rounds · golden barriers restore +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
