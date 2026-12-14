/**
 * Rooftop Parkour — Realistic Canvas 2D Skyline Runner.
 * Features a 3-layer parallax city skyline with rooftop water towers, antennae,
 * and glowing neon beacons, real building gaps, and physically timed parkour
 * vaults: clearing a word arms your vault so the hero sprints forward and
 * launches cleanly over the obstacle right at athletic takeoff range.
 */

import { useCallback, useEffect, useRef } from 'react'
import {
  drawTypingZoneHero,
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import skyscraperCityBg from '../../../assets/images/skyscraper_city_bg_1797214367003.jpg'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

type ObstacleKind = 'hvac' | 'barrier' | 'vent' | 'gap'

interface Obstacle {
  id: number
  text: string
  typed: number
  x: number
  cleared: boolean
  vaulted: boolean
  height: number
  width: number
  kind: ObstacleKind
}

interface DustPuff {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  size: number
  color: string
}

interface FloatPopup {
  x: number
  y: number
  text: string
  life: number
}

const FAR_TOWERS = Array.from({ length: 12 }, (_, i) => ({
  w: 62 + ((i * 29) % 54),
  h: 95 + ((i * 43) % 130)
}))

const MID_TOWERS = Array.from({ length: 14 }, (_, i) => ({
  w: 50 + ((i * 23) % 46),
  h: 65 + ((i * 37) % 108),
  hasAntenna: i % 3 === 0,
  hasWaterTower: i % 4 === 2
}))

const WIND_STREAKS = Array.from({ length: 16 }, (_, i) => ({
  y: 0.1 + ((i * 31) % 58) / 100,
  len: 28 + (i % 4) * 18,
  speed: 260 + (i % 5) * 65,
  offset: i * 117
}))

const KINDS: ObstacleKind[] = ['hvac', 'gap', 'barrier', 'vent']

export default function RooftopRunnerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('rooftop-runner')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const backdropImgRef = useBackdropImage(skyscraperCityBg)
  const obstaclesRef = useRef<Obstacle[]>([])
  const dustRef = useRef<DustPuff[]>([])
  const popupsRef = useRef<FloatPopup[]>([])
  const runnerYRef = useRef(0)
  const runnerVyRef = useRef(0)
  const flipAngleRef = useRef(0)
  const scrollRef = useRef(0)
  const stumbleRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnDistRef = useRef(0)
  const clockRef = useRef(0)
  const nextCheckpointRef = useRef(500)
  const comboRef = useRef(0)

  const spawnObstacle = useCallback((actions: GameEngineActions, startX: number) => {
    const level = actions.getMetrics().level
    const active = obstaclesRef.current
    const text = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(9, 5 + Math.floor(level / 2)),
      excludeWords: active.map((o) => o.text)
    })
    const kind = KINDS[nextIdRef.current % KINDS.length]
    const height = kind === 'hvac' ? 38 : kind === 'vent' ? 46 : kind === 'gap' ? 0 : 32
    const width = kind === 'gap' ? 78 : kind === 'hvac' ? 44 : kind === 'vent' ? 30 : 36

    obstaclesRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      x: startX,
      cleared: false,
      vaulted: false,
      height,
      width,
      kind
    })
  }, [])

  const emitDust = useCallback((x: number, groundY: number, count: number, color: string) => {
    for (let i = 0; i < count; i += 1) {
      dustRef.current.push({
        x: x + (Math.random() - 0.5) * 18,
        y: groundY - 2,
        vx: -55 - Math.random() * 90,
        vy: -25 - Math.random() * 70,
        life: 0.45 + Math.random() * 0.22,
        size: 2 + Math.random() * 2.5,
        color
      })
    }
  }, [])

  const launchVault = useCallback(
    (runnerX: number, groundY: number, obs: Obstacle, paletteAccent: string) => {
      obs.vaulted = true
      runnerVyRef.current = obs.kind === 'gap' ? 485 : 445
      flipAngleRef.current = 0
      emitDust(runnerX, groundY, 12, paletteAccent)
    },
    [emitDust]
  )

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const groundY = height * 0.72
    const runnerX = width * 0.22
    const t = clockRef.current

    ctx.clearRect(0, 0, width, height)

    // Photorealistic twilight city skyline backdrop with gentle parallax drift
    drawCoverBackdrop(ctx, backdropImgRef.current, width, height, {
      fallbackTop: '#0b1224',
      fallbackBottom: '#1e1b38',
      scrimTop: 0.24,
      scrimBottom: 0.44,
      panX: -((scrollRef.current * 0.04) % 18),
      vignetteStrength: 0.32
    })

    // Subtle twilight stars high in the sky
    for (let i = 0; i < 20; i += 1) {
      const sx = ((i * 53 + 17) % 100) * (width / 100)
      const sy = ((i * 29 + 7) % 36) * (groundY / 100)
      const alpha = 0.2 + 0.38 * (0.5 + 0.5 * Math.sin(t * 2 + i))
      ctx.fillStyle = `rgba(224, 242, 254, ${alpha})`
      ctx.fillRect(sx, sy, 1.6, 1.6)
    }

    // Layer 1: Distant architectural skyscraper silhouettes (deep atmospheric depth)
    ctx.fillStyle = 'rgba(8, 13, 26, 0.58)'
    let fx = -(scrollRef.current * 0.1) % 920
    for (let pass = 0; pass < 3; pass += 1) {
      for (const b of FAR_TOWERS) {
        if (fx + b.w > 0 && fx < width) {
          ctx.fillRect(fx, groundY - b.h * 0.88, b.w - 8, b.h * 0.88)
        }
        fx += b.w
      }
    }

    // Layer 2: Mid-ground glass skyscrapers with warm/cool lit offices & aviation beacons
    let mx = -(scrollRef.current * 0.26) % 880
    for (let pass = 0; pass < 3; pass += 1) {
      for (const b of MID_TOWERS) {
        if (mx + b.w > 0 && mx < width) {
          const top = groundY - b.h * 0.84
          ctx.fillStyle = 'rgba(11, 17, 32, 0.86)'
          ctx.fillRect(mx, top, b.w - 6, b.h * 0.84)
          // Subtle rim highlight along left architectural edge
          ctx.fillStyle = 'rgba(148, 163, 184, 0.14)'
          ctx.fillRect(mx, top, 1.5, b.h * 0.84)

          if (b.hasAntenna) {
            const ax = mx + (b.w - 6) / 2
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'
            ctx.lineWidth = 1.4
            ctx.beginPath()
            ctx.moveTo(ax, top)
            ctx.lineTo(ax, top - 22)
            ctx.stroke()
            if (Math.sin(t * 4 + b.h) > 0.15) {
              ctx.fillStyle = 'rgba(239, 68, 68, 0.35)'
              ctx.beginPath()
              ctx.arc(ax, top - 23, 5, 0, Math.PI * 2)
              ctx.fill()
              ctx.fillStyle = '#f87171'
              ctx.beginPath()
              ctx.arc(ax, top - 23, 2, 0, Math.PI * 2)
              ctx.fill()
            }
          }

          if (b.hasWaterTower) {
            const wx = mx + 10
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'
            ctx.lineWidth = 1.2
            ctx.beginPath()
            ctx.moveTo(wx + 2, top)
            ctx.lineTo(wx + 5, top - 9)
            ctx.moveTo(wx + 14, top)
            ctx.lineTo(wx + 11, top - 9)
            ctx.stroke()
            ctx.fillStyle = '#1e293b'
            ctx.fillRect(wx + 2, top - 20, 12, 11)
            ctx.beginPath()
            ctx.moveTo(wx, top - 20)
            ctx.lineTo(wx + 8, top - 26)
            ctx.lineTo(wx + 16, top - 20)
            ctx.closePath()
            ctx.fill()
          }

          // Realistic varied warm-amber & cool-cyan office window grid
          for (let wy = top + 10; wy < groundY - 16; wy += 14) {
            for (let wx = mx + 7; wx < mx + b.w - 15; wx += 11) {
              const seed = (Math.floor(wx) * 7 + Math.floor(wy) * 13) % 7
              if (seed === 0 || seed === 3) continue
              ctx.fillStyle =
                seed % 2 === 0 ? 'rgba(251, 191, 36, 0.36)' : 'rgba(125, 211, 252, 0.24)'
              ctx.fillRect(wx, wy, 5, 5)
            }
          }
        }
        mx += b.w
      }
    }

    // Subtle high-altitude wind streaks
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const s of WIND_STREAKS) {
      const sx = width - ((t * s.speed + s.offset) % (width + 120))
      const sy = height * s.y
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + s.len, sy)
    }
    ctx.stroke()

    // Layer 3: Foreground weathered concrete & steel rooftop deck
    const gaps = obstaclesRef.current.filter((o) => o.kind === 'gap')
    const deckGrad = ctx.createLinearGradient(0, groundY, 0, height)
    deckGrad.addColorStop(0, '#283244')
    deckGrad.addColorStop(0.14, '#1b2232')
    deckGrad.addColorStop(1, '#0b0f1a')
    ctx.fillStyle = deckGrad
    ctx.fillRect(0, groundY, width, height - groundY)

    // Concrete roof parapet coping band
    ctx.fillStyle = '#334155'
    ctx.fillRect(0, groundY, width, 7)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.22)'
    ctx.fillRect(0, groundY, width, 1.5)

    // Architectural concrete slab seams & recessed facade windows below parapet
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)'
    ctx.lineWidth = 1.2
    for (let gx = -(scrollRef.current % 96); gx < width; gx += 96) {
      ctx.beginPath()
      ctx.moveTo(gx, groundY)
      ctx.lineTo(gx, height)
      ctx.stroke()
      ctx.fillStyle = 'rgba(251, 191, 36, 0.12)'
      ctx.fillRect(gx + 14, groundY + 26, 28, 18)
      ctx.fillStyle = 'rgba(125, 211, 252, 0.1)'
      ctx.fillRect(gx + 52, groundY + 26, 28, 18)
    }

    // Illuminated safety ledge trim
    ctx.fillStyle = palette.accent
    ctx.globalAlpha = 0.72
    ctx.fillRect(0, groundY + 7, width, 2)
    ctx.globalAlpha = 1

    // Carve real deep urban chasm gaps with alley light rising from below
    for (const gap of gaps) {
      const left = gap.x - gap.width / 2
      const chasmGrad = ctx.createLinearGradient(0, groundY, 0, height)
      chasmGrad.addColorStop(0, '#040711')
      chasmGrad.addColorStop(0.65, '#070d1c')
      chasmGrad.addColorStop(1, 'rgba(251, 146, 60, 0.18)')
      ctx.fillStyle = chasmGrad
      ctx.fillRect(left, groundY - 2, gap.width, height - groundY + 4)

      // Structural steel concrete edge pillars flanking the chasm
      ctx.fillStyle = '#475569'
      ctx.fillRect(left - 5, groundY, 5, height - groundY)
      ctx.fillRect(left + gap.width, groundY, 5, height - groundY)
      ctx.fillStyle = gap.cleared ? '#22c55e' : '#ef4444'
      ctx.fillRect(left - 4, groundY, 4, 14)
      ctx.fillRect(left + gap.width, groundY, 4, 14)
    }

    // Dust & sprint puffs
    for (const d of dustRef.current) {
      ctx.fillStyle = d.color
      ctx.globalAlpha = Math.max(0, d.life * 1.5)
      ctx.beginPath()
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Realistic rooftop obstacles & high-contrast word plaques
    const activeTarget = obstaclesRef.current.find((o) => !o.cleared)
    ctx.font = '700 13px "JetBrains Mono Variable", monospace'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'

    for (const obs of obstaclesRef.current) {
      const isCurrent = activeTarget?.id === obs.id
      const left = obs.x - obs.width / 2
      const top = groundY - obs.height

      if (obs.kind !== 'gap') {
        if (obs.kind === 'hvac') {
          // Brushed galvanized steel HVAC condenser unit
          const hvacGrad = ctx.createLinearGradient(left, top, left, groundY)
          hvacGrad.addColorStop(0, obs.cleared ? '#1e3a2f' : '#475569')
          hvacGrad.addColorStop(1, obs.cleared ? '#0f241c' : '#1e293b')
          ctx.fillStyle = hvacGrad
          ctx.strokeStyle = obs.cleared ? '#22c55e' : isCurrent ? '#f97316' : '#64748b'
          ctx.lineWidth = isCurrent ? 2 : 1.2
          ctx.beginPath()
          ctx.roundRect(left, top, obs.width, obs.height, 4)
          ctx.fill()
          ctx.stroke()
          // Top metallic lip & fan grille housing
          ctx.fillStyle = 'rgba(226, 232, 240, 0.22)'
          ctx.fillRect(left + 2, top + 1, obs.width - 4, 3)
          // Recessed dark air intake louvers
          ctx.fillStyle = 'rgba(9, 13, 24, 0.72)'
          for (let ly = top + 9; ly < groundY - 6; ly += 7) {
            ctx.fillRect(left + 6, ly, obs.width - 12, 3.5)
          }
          // Status LED
          ctx.fillStyle = obs.cleared ? '#4ade80' : '#ef4444'
          ctx.beginPath()
          ctx.arc(left + obs.width - 6, top + 6, 2, 0, Math.PI * 2)
          ctx.fill()
        } else if (obs.kind === 'barrier') {
          // Industrial rooftop hazard barricade with warning chevrons & steel legs
          ctx.fillStyle = '#334155'
          ctx.fillRect(left + 4, top + 12, 4, obs.height - 12)
          ctx.fillRect(left + obs.width - 8, top + 12, 4, obs.height - 12)
          ctx.fillStyle = obs.cleared ? '#15803d' : '#f59e0b'
          ctx.strokeStyle = '#0f172a'
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.roundRect(left, top, obs.width, 16, 3)
          ctx.fill()
          ctx.stroke()
          // Diagonal hazard stripes
          ctx.fillStyle = '#0f172a'
          for (let sx = left + 5; sx < left + obs.width - 6; sx += 11) {
            ctx.beginPath()
            ctx.moveTo(sx, top + 1)
            ctx.lineTo(sx + 5, top + 1)
            ctx.lineTo(sx + 1, top + 15)
            ctx.lineTo(sx - 4, top + 15)
            ctx.closePath()
            ctx.fill()
          }
        } else {
          // Sheet-metal rooftop exhaust turbine vent
          const ventGrad = ctx.createLinearGradient(left, top, left + obs.width, top)
          ventGrad.addColorStop(0, '#334155')
          ventGrad.addColorStop(0.5, '#64748b')
          ventGrad.addColorStop(1, '#1e293b')
          ctx.fillStyle = ventGrad
          ctx.strokeStyle = obs.cleared ? '#22c55e' : isCurrent ? '#f97316' : '#94a3b8'
          ctx.lineWidth = isCurrent ? 1.8 : 1.1
          ctx.fillRect(left + 3, top + 8, obs.width - 6, obs.height - 8)
          ctx.beginPath()
          ctx.roundRect(left - 3, top, obs.width + 6, 10, 3)
          ctx.fill()
          ctx.stroke()
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
          ctx.fillRect(left + 6, top + 13, obs.width - 12, 5)
        }
      }

      // High-contrast floating word plaque above obstacle or gap
      const tagY = obs.kind === 'gap' ? groundY - 26 : top - 22
      if (!obs.cleared) {
        const tw = ctx.measureText(obs.text).width
        const pw = tw + 20
        ctx.fillStyle = 'rgba(7, 11, 22, 0.92)'
        ctx.strokeStyle = isCurrent ? '#facc15' : 'rgba(148, 163, 184, 0.45)'
        ctx.lineWidth = isCurrent ? 2 : 1.1
        ctx.beginPath()
        ctx.roundRect(obs.x - pw / 2, tagY - 12, pw, 24, 7)
        ctx.fill()
        ctx.stroke()

        const typedStr = obs.text.slice(0, obs.typed)
        const restStr = obs.text.slice(obs.typed)
        const tx = obs.x - tw / 2
        ctx.fillStyle = '#facc15'
        ctx.fillText(typedStr, tx, tagY + 0.5)
        ctx.fillStyle = isCurrent ? '#f8fafc' : '#cbd5e1'
        ctx.fillText(restStr, tx + ctx.measureText(typedStr).width, tagY + 0.5)
      } else if (!obs.vaulted && obs.x > runnerX + 35) {
        ctx.font = '700 10px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#4ade80'
        ctx.fillText('VAULT READY', obs.x, tagY)
        ctx.textAlign = 'left'
        ctx.font = '700 13px "JetBrains Mono Variable", monospace'
      }
    }

    // Shared TypingZone hero with mid-air flip & high-combo golden double-flip afterimages
    const inAir = runnerYRef.current > 4
    const heroBody = stumbleRef.current > 0 ? palette.error : palette.text
    const superFlip = comboRef.current >= 5

    if (inAir) {
      if (superFlip) {
        drawTypingZoneHero(ctx, {
          x: runnerX - 30,
          groundY,
          altitude: Math.max(0, runnerYRef.current - 11),
          accent: '#f2c14e',
          bodyColor: '#f2c14e',
          clock: t,
          flipAngle: flipAngleRef.current - 0.72,
          alpha: 0.18
        })
      }
      drawTypingZoneHero(ctx, {
        x: runnerX - 16,
        groundY,
        altitude: Math.max(0, runnerYRef.current - 6),
        accent: superFlip ? '#f2c14e' : palette.accent,
        bodyColor: heroBody,
        clock: t,
        flipAngle: flipAngleRef.current - 0.38,
        alpha: 0.28
      })
    }
    drawTypingZoneHero(ctx, {
      x: runnerX,
      groundY,
      altitude: runnerYRef.current,
      accent: superFlip ? '#f2c14e' : palette.accent,
      bodyColor: heroBody,
      clock: t,
      flipAngle: inAir ? flipAngleRef.current : 0
    })

    // Top-left Rooftop Odometer & Next Checkpoint readout
    const meters = Math.floor(scrollRef.current / 14)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 18px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.text
    ctx.fillText(`${meters}M`, 20, 16)
    ctx.font = '600 10px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = superFlip ? '#f2c14e' : palette.sub
    ctx.fillText(
      superFlip
        ? `FLOW DOUBLE-FLIP · NEXT CP ${nextCheckpointRef.current}M`
        : `CHECKPOINT ${nextCheckpointRef.current}M (+1 SHIELD)`,
      20,
      38
    )

    // Floating "+points" popups
    ctx.font = '700 13px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const p of popupsRef.current) {
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = Math.max(0, p.life * 1.4)
      ctx.fillText(p.text, p.x, p.y)
    }
    ctx.globalAlpha = 1

    // Steady bottom-center prompt dock
    if (activeTarget) {
      ctx.textAlign = 'left'
      ctx.font = '600 20px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(activeTarget.text).width
      const boxW = Math.max(210, tw + 58)
      const bx = width / 2 - boxW / 2
      const by = height - 68

      ctx.fillStyle = palette.surface
      ctx.strokeStyle = palette.accent
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.roundRect(bx, by, boxW, 46, 12)
      ctx.fill()
      ctx.stroke()

      const typedStr = activeTarget.text.slice(0, activeTarget.typed)
      const currentChar = activeTarget.text[activeTarget.typed] ?? ''
      const restStr = activeTarget.text.slice(activeTarget.typed + 1)
      const sx = width / 2 - tw / 2
      const ty = by + 23

      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, sx, ty)
      const cx = sx + ctx.measureText(typedStr).width
      ctx.fillStyle = palette.text
      ctx.fillText(currentChar, cx, ty)
      if (currentChar) {
        ctx.fillStyle = palette.accent
        ctx.fillRect(cx, ty + 11, Math.max(8, ctx.measureText(currentChar).width), 2)
      }
      ctx.fillStyle = palette.sub
      ctx.fillText(restStr, cx + ctx.measureText(currentChar).width, ty)
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'rooftop-runner',
    initialLives: 3,
    onReset: () => {
      obstaclesRef.current = []
      dustRef.current = []
      popupsRef.current = []
      runnerYRef.current = 0
      runnerVyRef.current = 0
      flipAngleRef.current = 0
      scrollRef.current = 0
      stumbleRef.current = 0
      spawnDistRef.current = 0
      clockRef.current = 0
      nextCheckpointRef.current = 500
      comboRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      const width = canvasRef.current?.getBoundingClientRect().width ?? 900
      spawnObstacle(actions, width * 0.78)
      spawnDistRef.current = 340
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 900
      const groundY = (rect?.height ?? 500) * 0.72
      const runnerX = width * 0.22
      const metrics = actions.getMetrics()
      const level = metrics.level
      comboRef.current = metrics.combo
      const palette = readCanvasPalette()
      const runSpeed = 148 + (level - 1) * 14

      scrollRef.current += runSpeed * dt
      stumbleRef.current = Math.max(0, stumbleRef.current - dt)

      // 500m Rooftop Checkpoint milestone restores +1 Shield
      const meters = Math.floor(scrollRef.current / 14)
      if (meters >= nextCheckpointRef.current) {
        const cp = nextCheckpointRef.current
        nextCheckpointRef.current += 500
        actions.gainLife(1, `${cp}m Rooftop Checkpoint · +1 Shield`)
        popupsRef.current.push({
          x: runnerX + 40,
          y: groundY - 96,
          text: `${cp}M CHECKPOINT!`,
          life: 1.2
        })
      }

      const wasInAir = runnerYRef.current > 0
      if (runnerYRef.current > 0 || runnerVyRef.current > 0) {
        runnerYRef.current += runnerVyRef.current * dt
        runnerVyRef.current -= 1300 * dt
        flipAngleRef.current += dt * (comboRef.current >= 5 ? 15.2 : 9.8)
        if (runnerYRef.current <= 0) {
          runnerYRef.current = 0
          runnerVyRef.current = 0
          flipAngleRef.current = 0
          if (wasInAir)
            emitDust(runnerX, groundY, 10, comboRef.current >= 5 ? '#f2c14e' : palette.accent)
        }
      }

      spawnDistRef.current -= runSpeed * dt
      if (spawnDistRef.current <= 0) {
        spawnObstacle(actions, width + 80)
        spawnDistRef.current = Math.max(270, 380 - (level - 1) * 10)
      }

      let collisions = 0
      const kept: Obstacle[] = []
      for (const obs of obstaclesRef.current) {
        obs.x -= runSpeed * dt

        // Physically timed takeoff: if already cleared early, vault right at athletic takeoff range!
        const dist = obs.x - runnerX
        if (obs.cleared && !obs.vaulted && dist <= obs.width * 0.5 + 78 && dist >= -10) {
          launchVault(runnerX, groundY, obs, palette.accent)
        }

        if (!obs.cleared && obs.x <= runnerX + obs.width * 0.45) {
          collisions += 1
          stumbleRef.current = 0.45
          obs.cleared = true
          obs.vaulted = true
          emitDust(runnerX, groundY, 12, palette.error)
        }
        if (obs.x > -90) kept.push(obs)
      }
      obstaclesRef.current = kept

      dustRef.current = dustRef.current
        .map((d) => ({ ...d, x: d.x + d.vx * dt, y: d.y + d.vy * dt, life: d.life - dt }))
        .filter((d) => d.life > 0)

      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 48 * dt, life: p.life - dt }))
        .filter((p) => p.life > 0)

      if (collisions > 0) actions.loseLife(collisions)
      drawFrame()
    },
    onKey: (char, actions) => {
      const target = obstaclesRef.current.find((o) => !o.cleared)
      if (!target) return

      if (char !== target.text[target.typed]) {
        actions.registerMiss()
        drawFrame()
        return
      }

      actions.registerHit()
      target.typed += 1

      if (target.typed >= target.text.length) {
        target.cleared = true
        const rect = canvasRef.current?.getBoundingClientRect()
        const groundY = (rect?.height ?? 500) * 0.72
        const runnerX = (rect?.width ?? 900) * 0.22
        const palette = readCanvasPalette()

        // Vault immediately if within range; otherwise arm vault for crisp athletic takeoff
        if (target.x - runnerX <= target.width * 0.5 + 140) {
          launchVault(runnerX, groundY, target, palette.accent)
        } else {
          emitDust(runnerX, groundY, 6, palette.accent)
        }

        const gained = actions.completeWord(target.text, 18)
        popupsRef.current.push({
          x: runnerX + 16,
          y: groundY - 76,
          text: `+${gained}`,
          life: 0.75
        })
      }
      drawFrame()
    },
    onSpecialKey: (key) => {
      if (key === 'ArrowDown' && runnerYRef.current > 4) {
        runnerVyRef.current = -1150
      }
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
      footerHint="Clear rooftop hazards to time vaults · 5× combo unlocks Double-Flip · every 500m restores +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
