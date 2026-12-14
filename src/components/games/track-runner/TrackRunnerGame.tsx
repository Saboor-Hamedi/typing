/**
 * Lane Rush — Canvas 2D 3-Lane Express Maglev Interceptor.
 * Incoming armored word barriers race down 3 parallel high-speed transit rails.
 * Your kinetic railgun sled slides smoothly into the locked lane, firing live
 * pulse blasts on every keystroke with micro-knockback before barriers breach
 * the left energy gate.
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

interface Barrier {
  id: number
  text: string
  typed: number
  lane: 0 | 1 | 2
  /** Normalized horizontal coordinate (0.94 = right entry, 0.12 = gate breach). */
  xRatio: number
  speed: number
  hitFlash: number
  isRepair?: boolean
}

interface RailShot {
  x1: number
  x2: number
  y: number
  life: number
  color?: string
}

interface Shard {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
  color: string
}

interface ScorePopup {
  x: number
  y: number
  text: string
  life: number
}

const LANE_COUNT = 3
const GATE_RATIO = 0.12

export default function TrackRunnerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('track-runner')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const barriersRef = useRef<Barrier[]>([])
  const shotsRef = useRef<RailShot[]>([])
  const shardsRef = useRef<Shard[]>([])
  const popupsRef = useRef<ScorePopup[]>([])
  const lockedRef = useRef<number | null>(null)
  const sledLaneYRef = useRef(1)
  const targetLaneRef = useRef(1)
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

    const speed = (0.12 + (level - 1) * 0.018) * (0.9 + Math.random() * 0.22)
    spawnCountRef.current += 1
    const isRepair = spawnCountRef.current % 8 === 0 && !active.some((b) => b.isRepair)

    barriersRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      lane,
      xRatio: 0.94,
      speed: isRepair ? speed * 0.92 : speed,
      hitFlash: 0,
      isRepair
    })
  }, [])

  const emitShards = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4
      const spd = 65 + Math.random() * 145
      shardsRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.35 + Math.random() * 0.25,
        size: 2 + Math.random() * 2.5,
        color
      })
    }
  }, [])

  const laneCenterY = (lane: number, height: number) => {
    const topPad = height * 0.22
    const span = height * 0.56
    return topPad + (lane / (LANE_COUNT - 1)) * span
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const t = clockRef.current
    const gateX = width * GATE_RATIO
    const laneHeight = Math.min(76, height * 0.21)

    ctx.clearRect(0, 0, width, height)

    // Cyber-metro twilight skyline backdrop
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height)
    skyGrad.addColorStop(0, '#070b1a')
    skyGrad.addColorStop(0.52, '#111b36')
    skyGrad.addColorStop(1, '#090e1f')
    ctx.fillStyle = skyGrad
    ctx.fillRect(0, 0, width, height)

    // Parallax scrolling neon skyline silhouettes behind the elevated maglev tracks
    ctx.save()
    const scrollFar = (t * 28) % 120
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
    for (let i = -1; i < Math.ceil(width / 60) + 2; i += 1) {
      const bx = i * 60 - (scrollFar % 60)
      const bh = 42 + ((Math.abs(i * 19 + 7) % 5) * 18)
      ctx.fillRect(bx, height - bh, 46, bh)
      // Glowing skyline spire window strips
      ctx.fillStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.18)' : 'rgba(244, 114, 182, 0.16)'
      ctx.fillRect(bx + 8, height - bh + 8, 30, 3)
      ctx.fillRect(bx + 8, height - bh + 18, 18, 3)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
    }

    // Overhead maglev tunnel gantry arches rushing right-to-left
    const gantrySpacing = 180
    const gantryOffset = (t * 240) % gantrySpacing
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)'
    ctx.lineWidth = 6
    for (let gx = width - gantryOffset; gx > -20; gx -= gantrySpacing) {
      ctx.beginPath()
      ctx.moveTo(gx, 0)
      ctx.lineTo(gx, height)
      ctx.stroke()
    }
    ctx.restore()

    // Draw 3 Maglev express tracks with animated rushing chevron markers
    for (let lane = 0; lane < LANE_COUNT; lane += 1) {
      const cy = laneCenterY(lane, height)
      const top = cy - laneHeight / 2
      const isFocused = targetLaneRef.current === lane

      ctx.fillStyle = isFocused ? `${palette.accent}0e` : `${palette.elevated}48`
      ctx.strokeStyle = isFocused ? `${palette.accent}55` : `${palette.line}70`
      ctx.lineWidth = isFocused ? 1.5 : 1
      ctx.beginPath()
      ctx.roundRect(16, top, width - 32, laneHeight, 14)
      ctx.fill()
      ctx.stroke()

      // Twin magnetic guide rails
      ctx.strokeStyle = `${palette.line}55`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(gateX + 10, cy - 11)
      ctx.lineTo(width - 26, cy - 11)
      ctx.moveTo(gateX + 10, cy + 11)
      ctx.lineTo(width - 26, cy + 11)
      ctx.stroke()

      // Rushing track speed ties scrolling right-to-left
      const spacing = 64
      const offset = (t * 210) % spacing
      ctx.strokeStyle = isFocused ? `${palette.accent}38` : `${palette.line}40`
      ctx.lineWidth = 1.5
      for (let rx = width - 26 - offset; rx > gateX + 16; rx -= spacing) {
        ctx.beginPath()
        ctx.moveTo(rx + 6, cy - 8)
        ctx.lineTo(rx, cy)
        ctx.lineTo(rx + 6, cy + 8)
        ctx.stroke()
      }

      // Lane label on far left
      ctx.font = '700 10px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = isFocused ? palette.accent : palette.sub
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(`L${lane + 1}`, 28, cy)
    }

    // Left Energy Defense Gate line
    const gateColor = gateHitRef.current > 0 ? palette.error : palette.error
    ctx.save()
    ctx.strokeStyle = gateColor
    ctx.lineWidth = gateHitRef.current > 0 ? 3.5 : 1.8
    ctx.globalAlpha = gateHitRef.current > 0 ? 0.95 : 0.45
    ctx.beginPath()
    ctx.moveTo(gateX, 24)
    ctx.lineTo(gateX, height - 24)
    ctx.stroke()
    ctx.restore()

    // Kinetic Interceptor Sled gliding smoothly between lanes
    const sledY = laneCenterY(sledLaneYRef.current, height)
    const sledX = gateX - 6
    ctx.save()
    ctx.translate(sledX, sledY)
    // Thruster glow
    ctx.fillStyle = `${palette.accent}35`
    ctx.beginPath()
    ctx.ellipse(-10, 0, 10, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    // Armored interceptor nose cone
    ctx.fillStyle = palette.surface
    ctx.strokeStyle = palette.accent
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(16, 0)
    ctx.lineTo(-4, -12)
    ctx.lineTo(-10, -7)
    ctx.lineTo(-10, 7)
    ctx.lineTo(-4, 12)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    // Core emitter
    ctx.fillStyle = palette.accent
    ctx.beginPath()
    ctx.arc(2, 0, 3.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Railgun kinetic shots
    for (const s of shotsRef.current) {
      ctx.save()
      ctx.strokeStyle = s.color ?? palette.accent
      ctx.lineWidth = s.color ? 4.2 : 3.5
      ctx.globalAlpha = Math.max(0, s.life * 5)
      ctx.beginPath()
      ctx.moveTo(s.x1, s.y)
      ctx.lineTo(s.x2, s.y)
      ctx.stroke()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(s.x1, s.y)
      ctx.lineTo(s.x2, s.y)
      ctx.stroke()
      ctx.restore()
    }

    // Incoming Armored Word Barriers
    ctx.font = '600 15px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'

    for (const b of barriersRef.current) {
      const bx = b.xRatio * width
      const by = laneCenterY(b.lane, height)
      const isLocked = b.id === lockedRef.current
      const isDanger = b.xRatio < 0.28
      const repairGold = '#f2c14e'

      const tw = ctx.measureText(b.text).width
      const pw = Math.max(80, tw + 28)
      const ph = 36

      // Leading bumper shield bar on left side of barrier
      ctx.fillStyle = b.isRepair
        ? repairGold
        : isLocked
          ? palette.accent
          : isDanger
            ? palette.error
            : palette.line
      ctx.beginPath()
      ctx.roundRect(bx - pw / 2 - 4, by - ph / 2 + 4, 5, ph - 8, 3)
      ctx.fill()

      // Main armored chassis
      ctx.fillStyle = b.hitFlash > 0 ? `${b.isRepair ? repairGold : palette.accent}2e` : palette.surface
      ctx.strokeStyle = b.isRepair
        ? repairGold
        : isLocked
          ? palette.accent
          : isDanger
            ? palette.error
            : palette.line
      ctx.lineWidth = isLocked || b.isRepair ? 2 : 1.25
      ctx.beginPath()
      ctx.roundRect(bx - pw / 2, by - ph / 2, pw, ph, 10)
      ctx.fill()
      ctx.stroke()

      if (b.isRepair) {
        ctx.save()
        ctx.font = '700 9px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = repairGold
        ctx.fillText('+1 SHIELD', bx, by - ph / 2 - 8)
        ctx.restore()
        ctx.font = '600 15px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'left'
      }

      // Word text with live typed highlight
      const typedStr = b.text.slice(0, b.typed)
      const restStr = b.text.slice(b.typed)
      const sx = bx - tw / 2
      ctx.fillStyle = b.isRepair ? repairGold : palette.accent
      ctx.fillText(typedStr, sx, by + 0.5)
      ctx.fillStyle = isLocked ? palette.text : isDanger ? palette.error : palette.sub
      ctx.fillText(restStr, sx + ctx.measureText(typedStr).width, by + 0.5)
    }

    // Shatter shards
    for (const sh of shardsRef.current) {
      ctx.fillStyle = sh.color
      ctx.globalAlpha = Math.max(0, sh.life * 2)
      ctx.fillRect(sh.x - sh.size / 2, sh.y - sh.size / 2, sh.size, sh.size)
    }
    ctx.globalAlpha = 1

    // Score popups
    ctx.font = '700 13px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    for (const p of popupsRef.current) {
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = Math.max(0, p.life * 1.4)
      ctx.fillText(p.text, p.x, p.y)
    }
    ctx.globalAlpha = 1
  }, [])

  const engine = useGameEngine({
    gameId: 'track-runner',
    initialLives: 4,
    onReset: () => {
      barriersRef.current = []
      shotsRef.current = []
      shardsRef.current = []
      popupsRef.current = []
      lockedRef.current = null
      sledLaneYRef.current = 1
      targetLaneRef.current = 1
      gateHitRef.current = 0
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      spawnBarrier(actions)
      spawnTimerRef.current = 0.85
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      gateHitRef.current = Math.max(0, gateHitRef.current - dt * 2.8)
      sledLaneYRef.current += (targetLaneRef.current - sledLaneYRef.current) * Math.min(1, dt * 18)

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 440
      const level = actions.getMetrics().level
      const palette = readCanvasPalette()

      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 || barriersRef.current.length === 0) {
        spawnBarrier(actions)
        spawnTimerRef.current = Math.max(0.8, 2.1 - (level - 1) * 0.14)
      }

      const survivors: Barrier[] = []
      let breaches = 0
      for (const b of barriersRef.current) {
        b.xRatio -= b.speed * dt
        b.hitFlash = Math.max(0, b.hitFlash - dt * 6)
        if (b.xRatio <= GATE_RATIO + 0.03) {
          breaches += 1
          emitShards(width * GATE_RATIO, laneCenterY(b.lane, height), palette.error, 14)
          if (lockedRef.current === b.id) lockedRef.current = null
        } else {
          survivors.push(b)
        }
      }
      barriersRef.current = survivors

      shotsRef.current = shotsRef.current
        .map((s) => ({ ...s, life: s.life - dt }))
        .filter((s) => s.life > 0)

      shardsRef.current = shardsRef.current
        .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
        .filter((s) => s.life > 0)

      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 44 * dt, life: p.life - dt }))
        .filter((p) => p.life > 0)

      if (breaches > 0) {
        gateHitRef.current = 1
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

      actions.registerHit()
      target.typed += 1
      target.hitFlash = 1
      // Tactile kinetic micro-knockback on every shot
      target.xRatio = Math.min(0.94, target.xRatio + 0.012)
      targetLaneRef.current = target.lane

      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 440
      const palette = readCanvasPalette()
      const bx = target.xRatio * width
      const by = laneCenterY(target.lane, height)
      const piercing = actions.getMetrics().combo >= 6
      const shotColor = target.isRepair || piercing ? '#f2c14e' : undefined

      shotsRef.current.push({
        x1: width * GATE_RATIO + 10,
        x2: piercing ? width - 26 : bx - 24,
        y: by,
        life: piercing ? 0.22 : 0.18,
        color: shotColor
      })
      emitShards(bx - 22, by, shotColor ?? palette.accent, 5)

      // Overdrive Piercing Railgun pushes back any trailing barriers in the same lane
      if (piercing) {
        for (const other of active) {
          if (other.id !== target.id && other.lane === target.lane) {
            other.xRatio = Math.min(0.94, other.xRatio + 0.032)
            other.hitFlash = 0.7
          }
        }
      }

      if (target.typed >= target.text.length) {
        const distBonus = Math.round(((target.xRatio - GATE_RATIO) / (0.94 - GATE_RATIO)) * 20)
        const repairBonus = target.isRepair ? 25 : 0
        const gained = actions.completeWord(target.text, distBonus + repairBonus)
        emitShards(bx, by, target.isRepair ? '#f2c14e' : palette.accent, target.isRepair ? 26 : 18)

        if (target.isRepair) {
          actions.gainLife(1, 'Shield Core Repaired · +1 Shield')
          popupsRef.current.push({ x: bx, y: by - 18, text: `+1 SHIELD · +${gained}`, life: 1.0 })
        } else {
          popupsRef.current.push({ x: bx, y: by - 18, text: `+${gained}`, life: 0.75 })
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
      footerHint="6× combo unlocks Piercing Overdrive Railgun · golden repair barriers restore +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
