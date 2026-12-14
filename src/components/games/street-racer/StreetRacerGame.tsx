/**
 * Turbo Racer — Realistic overhead highway racer powered by fluid typing.
 * Features FIA-style track curbs, headlight illumination cones, rival drafting
 * and overtakes, a live 6-gear RPM tachometer, nitro exhaust flames & speed
 * lines on clean phrase clears, and educational Training Pack integration.
 */

import { useCallback, useEffect, useRef } from 'react'
import {
  fitCanvasToContainer,
  getActiveTrainingPack,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface RivalCar {
  id: number
  name: string
  lane: 0 | 1 | 2
  z: number
  speed: number
  color: string
  passed: boolean
}

interface FloatingBanner {
  text: string
  x: number
  y: number
  life: number
  maxLife: number
  color: string
}

const RIVAL_PRESETS = [
  { id: 1, name: 'APEX', lane: 0 as const, color: '#ef4444', lead: 95, baseSpeed: 132 },
  { id: 2, name: 'VOLT', lane: 2 as const, color: '#3b82f6', lead: 195, baseSpeed: 138 },
  { id: 3, name: 'NOVA', lane: 1 as const, color: '#f59e0b', lead: 305, baseSpeed: 145 }
]

const RACING_LINES = [
  'hold the clean line',
  'steady hands win laps',
  'smooth pace beats rush',
  'eyes ahead on apex',
  'shift clean into gear',
  'keep your rhythm calm',
  'glide past the pack',
  'focus through the bend',
  'light touch on throttle',
  'stay cool under speed',
  'flow down the straight',
  'carve the open lane',
  'draft behind the leader',
  'clean exit out wide',
  'build momentum each lap',
  'track stays clear ahead'
]

function ordinal(pos: number): string {
  if (pos === 1) return '1ST'
  if (pos === 2) return '2ND'
  if (pos === 3) return '3RD'
  return `${pos}TH`
}

export default function StreetRacerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('street-racer')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const lineRef = useRef('')
  const typedRef = useRef(0)
  const speedRef = useRef(135)
  const roadOffsetRef = useRef(0)
  const playerLaneRef = useRef<0 | 1 | 2>(1)
  const playerXRef = useRef(0.5)
  const steerTiltRef = useRef(0)
  const playerZRef = useRef(0)
  const paceTimerRef = useRef(8)
  const paceMaxRef = useRef(8)
  const nitroRef = useRef(0)
  const shakeRef = useRef(0)
  const rivalsRef = useRef<RivalCar[]>([])
  const bannersRef = useRef<FloatingBanner[]>([])
  const lineCursorRef = useRef(0)
  const lapRef = useRef(1)
  const draftingRef = useRef<string | null>(null)

  const spawnRivals = useCallback(() => {
    rivalsRef.current = RIVAL_PRESETS.map((r) => ({
      id: r.id,
      name: r.name,
      lane: r.lane,
      z: r.lead,
      speed: r.baseSpeed,
      color: r.color,
      passed: false
    }))
  }, [])

  const loadLine = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const activePack = getActiveTrainingPack()
    let nextLine: string

    if (activePack === 'standard' && lineCursorRef.current < RACING_LINES.length) {
      nextLine = RACING_LINES[lineCursorRef.current]
      lineCursorRef.current += 1
    } else {
      const w1 = actions.nextWord({ minLength: 3, maxLength: 7 })
      const w2 = actions.nextWord({ minLength: 3, maxLength: 7, excludeWords: [w1] })
      const w3 = actions.nextWord({ minLength: 3, maxLength: 8, excludeWords: [w1, w2] })
      nextLine = `${w1} ${w2} ${w3}`
    }

    const duration =
      Math.max(4.8, 9.2 - (level - 1) * 0.3) + Math.max(0, nextLine.length - 18) * 0.16
    lineRef.current = nextLine
    typedRef.current = 0
    paceTimerRef.current = duration
    paceMaxRef.current = duration
  }, [])

  const drawSportsCar = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    bodyColor: string,
    isPlayer: boolean,
    tilt: number,
    nitroPower: number,
    tag?: string
  ) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt)

    // Forward headlight illumination cones
    const beamGrad = ctx.createLinearGradient(0, -26, 0, -110)
    beamGrad.addColorStop(0, isPlayer ? 'rgba(255,250,235,0.22)' : 'rgba(255,255,255,0.12)')
    beamGrad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = beamGrad
    ctx.beginPath()
    ctx.moveTo(-11, -26)
    ctx.lineTo(-26, -110)
    ctx.lineTo(26, -110)
    ctx.lineTo(11, -26)
    ctx.closePath()
    ctx.fill()

    // Twin nitro exhaust flames when surging
    if (isPlayer && nitroPower > 0.05) {
      const flicker = 16 + nitroPower * 24 + Math.sin(performance.now() * 0.06) * 5
      for (const ox of [-6, 6]) {
        const flameGrad = ctx.createLinearGradient(ox, 25, ox, 25 + flicker)
        flameGrad.addColorStop(0, '#ffffff')
        flameGrad.addColorStop(0.35, '#38bdf8')
        flameGrad.addColorStop(0.75, '#f59e0b')
        flameGrad.addColorStop(1, 'rgba(245,158,11,0)')
        ctx.fillStyle = flameGrad
        ctx.beginPath()
        ctx.moveTo(ox - 3.2, 25)
        ctx.lineTo(ox, 25 + flicker)
        ctx.lineTo(ox + 3.2, 25)
        ctx.closePath()
        ctx.fill()
      }
    }

    // Subtle red taillight streak
    const tailGrad = ctx.createLinearGradient(0, 26, 0, 52)
    tailGrad.addColorStop(0, 'rgba(239,68,68,0.34)')
    tailGrad.addColorStop(1, 'rgba(239,68,68,0)')
    ctx.fillStyle = tailGrad
    ctx.fillRect(-11, 26, 5, 24)
    ctx.fillRect(6, 26, 5, 24)

    // Ground ambient shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)'
    ctx.beginPath()
    ctx.roundRect(-18, -23, 36, 55, 11)
    ctx.fill()

    // Wide performance tires with tread highlight
    ctx.fillStyle = '#0d0f14'
    ctx.fillRect(-20, -19, 5.5, 14)
    ctx.fillRect(14.5, -19, 5.5, 14)
    ctx.fillRect(-20, 7, 5.5, 14)
    ctx.fillRect(14.5, 7, 5.5, 14)

    // Sculpted modern GT supercar silhouette (tapered nose splitter + wide rear haunches)
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.moveTo(-11, -30)
    ctx.quadraticCurveTo(0, -35.5, 11, -30)
    ctx.bezierCurveTo(16.5, -24, 17.5, -12, 16.5, -2)
    ctx.bezierCurveTo(18, 8, 18.5, 19, 14.5, 27)
    ctx.quadraticCurveTo(0, 30.5, -14.5, 27)
    ctx.bezierCurveTo(-18.5, 19, -18, 8, -16.5, -2)
    ctx.bezierCurveTo(-17.5, -12, -16.5, -24, -11, -30)
    ctx.closePath()
    ctx.fill()

    // Front carbon splitter lip
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.moveTo(-11.5, -29.5)
    ctx.quadraticCurveTo(0, -34.5, 11.5, -29.5)
    ctx.lineTo(10, -27.5)
    ctx.quadraticCurveTo(0, -31.8, -10, -27.5)
    ctx.closePath()
    ctx.fill()

    // Specular metallic clear-coat bodywork highlight
    const sheen = ctx.createLinearGradient(-17, -30, 17, 26)
    sheen.addColorStop(0, 'rgba(255,255,255,0.34)')
    sheen.addColorStop(0.38, 'rgba(255,255,255,0.06)')
    sheen.addColorStop(0.65, 'rgba(0,0,0,0.08)')
    sheen.addColorStop(1, 'rgba(0,0,0,0.32)')
    ctx.fillStyle = sheen
    ctx.fill()

    // Sculpted hood air intakes
    ctx.fillStyle = 'rgba(15, 23, 42, 0.52)'
    ctx.beginPath()
    ctx.roundRect(-9, -22, 4.5, 6.5, 1.5)
    ctx.roundRect(4.5, -22, 4.5, 6.5, 1.5)
    ctx.fill()

    // Subtle twin center racing pinstripes
    ctx.fillStyle = isPlayer ? 'rgba(255, 255, 255, 0.36)' : 'rgba(0, 0, 0, 0.2)'
    ctx.fillRect(-2.6, -31, 1.8, 58)
    ctx.fillRect(0.8, -31, 1.8, 58)

    // Curved panoramic tinted glass windshield & cabin roof
    ctx.fillStyle = '#090e1a'
    ctx.beginPath()
    ctx.moveTo(-10.5, -11)
    ctx.quadraticCurveTo(0, -16, 10.5, -11)
    ctx.lineTo(12, 6)
    ctx.quadraticCurveTo(0, 11.5, -12, 6)
    ctx.closePath()
    ctx.fill()

    // Body-colored painted roof panel inside the glass greenhouse
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.roundRect(-7.5, -4, 15, 10, 4)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'
    ctx.beginPath()
    ctx.roundRect(-6, -3, 12, 3.5, 2)
    ctx.fill()

    // Diagonal glass sky reflection across curved windshield
    ctx.fillStyle = 'rgba(186, 230, 253, 0.34)'
    ctx.beginPath()
    ctx.moveTo(-8.5, -10.5)
    ctx.quadraticCurveTo(0, -14.2, 8.5, -10.5)
    ctx.lineTo(6.5, -6.5)
    ctx.quadraticCurveTo(0, -9.2, -6.5, -6.5)
    ctx.closePath()
    ctx.fill()

    // Mid-engine rear bay louver slats
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
    for (let ly = 11; ly <= 18; ly += 3.2) {
      ctx.fillRect(-7.5, ly, 15, 1.6)
    }

    // Sculpted aero side mirrors
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.roundRect(-20, -9, 4.5, 3.2, 1.4)
    ctx.roundRect(15.5, -9, 4.5, 3.2, 1.4)
    ctx.fill()

    // Carbon GT rear wing with sculpted endplates
    ctx.fillStyle = '#111318'
    ctx.fillRect(-17.5, 22, 35, 4.2)
    ctx.fillStyle = '#27272a'
    ctx.fillRect(-18.5, 20.5, 2.2, 7.2)
    ctx.fillRect(16.3, 20.5, 2.2, 7.2)
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.fillRect(-16.5, 22.3, 33, 1)

    // Sharp twin-bar xenon LED headlights & full-width crimson LED taillight bar
    ctx.fillStyle = '#f8fafc'
    ctx.beginPath()
    ctx.moveTo(-12, -28.5)
    ctx.lineTo(-5.5, -30.2)
    ctx.lineTo(-5.5, -28.2)
    ctx.lineTo(-11.5, -26.5)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(12, -28.5)
    ctx.lineTo(5.5, -30.2)
    ctx.lineTo(5.5, -28.2)
    ctx.lineTo(11.5, -26.5)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#ef4444'
    ctx.fillRect(-13, 26.8, 26, 2)
    ctx.fillStyle = '#fca5a5'
    ctx.fillRect(-11, 27.2, 7, 1)
    ctx.fillRect(4, 27.2, 7, 1)

    ctx.restore()

    if (tag) {
      ctx.font = '700 9px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = bodyColor
      ctx.fillText(tag, x, y - 37)
    }
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    ctx.clearRect(0, 0, width, height)

    ctx.save()
    if (shakeRef.current > 0.02) {
      const mag = shakeRef.current * 4
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag)
    }

    const roadW = Math.min(420, width * 0.52)
    const roadLeft = (width - roadW) / 2
    const laneW = roadW / 3
    const playerY = height * 0.65

    // Textured twilight race-circuit turf embankments
    const turfGrad = ctx.createLinearGradient(0, 0, width, 0)
    turfGrad.addColorStop(0, '#071710')
    turfGrad.addColorStop(0.24, '#0c2419')
    turfGrad.addColorStop(0.5, '#091a13')
    turfGrad.addColorStop(0.76, '#0c2419')
    turfGrad.addColorStop(1, '#071710')
    ctx.fillStyle = turfGrad
    ctx.fillRect(0, 0, width, height)

    // Scrolling roadside pine trees & track floodlight poles along both embankments
    const propSpacing = 128
    const propShift = roadOffsetRef.current % propSpacing
    for (let py = -propSpacing + propShift; py < height + propSpacing; py += propSpacing) {
      const idx = Math.floor((py - propShift) / propSpacing)
      for (const side of [-1, 1]) {
        const edgeX = side < 0 ? roadLeft - 38 : roadLeft + roadW + 38
        if (edgeX > 16 && edgeX < width - 16) {
          // Trackside pine canopy
          const treeX = edgeX + side * (22 + (Math.abs(idx * 17) % 34))
          if (treeX > 12 && treeX < width - 12) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'
            ctx.beginPath()
            ctx.arc(treeX + 4, py + 4, 17, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#14532d'
            ctx.beginPath()
            ctx.arc(treeX, py, 16, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = '#166534'
            ctx.beginPath()
            ctx.arc(treeX - 3, py - 3, 10, 0, Math.PI * 2)
            ctx.fill()
          }
          // Stadium light pole with warm glow spilling toward track (zero-allocation layered halos)
          const lampY = py + propSpacing * 0.5
          ctx.fillStyle = 'rgba(254, 240, 138, 0.08)'
          ctx.beginPath()
          ctx.arc(edgeX, lampY, 42, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = 'rgba(254, 240, 138, 0.18)'
          ctx.beginPath()
          ctx.arc(edgeX, lampY, 18, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = '#fef08a'
          ctx.beginPath()
          ctx.arc(edgeX, lampY, 3.2, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    // Peripheral motion speed lines during high speed / nitro
    const speedRatio = Math.max(0, (speedRef.current - 140) / 140) + nitroRef.current * 0.8
    if (speedRatio > 0.08) {
      ctx.strokeStyle = palette.accent
      ctx.globalAlpha = Math.min(0.28, speedRatio * 0.18)
      ctx.lineWidth = 1.25
      for (let i = 0; i < 14; i += 1) {
        const side = i % 2 === 0 ? 1 : -1
        const offset = 28 + ((i * 37) % Math.max(40, Math.floor(roadLeft - 36)))
        const sx = side < 0 ? roadLeft - offset : roadLeft + roadW + offset
        const sy = ((roadOffsetRef.current * 1.45 + i * 97) % (height + 120)) - 60
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(sx, sy + 26 + speedRatio * 28)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    // Asphalt highway with subtle center depth shading & worn rubber lane tracks
    const roadGrad = ctx.createLinearGradient(roadLeft, 0, roadLeft + roadW, 0)
    roadGrad.addColorStop(0, palette.elevated)
    roadGrad.addColorStop(0.5, palette.surface)
    roadGrad.addColorStop(1, palette.elevated)
    ctx.fillStyle = roadGrad
    ctx.fillRect(roadLeft, 0, roadW, height)

    // Subtle worn tire groove tracks per lane
    ctx.fillStyle = 'rgba(0,0,0,0.08)'
    for (let lane = 0; lane < 3; lane += 1) {
      const cx = roadLeft + laneW * (lane + 0.5)
      ctx.fillRect(cx - 17, 0, 7, height)
      ctx.fillRect(cx + 10, 0, 7, height)
    }

    // FIA-style alternating red/white shoulder rumble curbs
    const curbSeg = 32
    const curbShift = roadOffsetRef.current % (curbSeg * 2)
    for (let y = -curbSeg * 2 + curbShift; y < height + curbSeg; y += curbSeg) {
      const idx = Math.floor((y - curbShift) / curbSeg)
      const isAccent = Math.abs(idx) % 2 === 0
      ctx.fillStyle = isAccent ? '#dc2626' : 'rgba(255,255,255,0.78)'
      ctx.fillRect(roadLeft - 8, y, 8, curbSeg)
      ctx.fillRect(roadLeft + roadW, y, 8, curbSeg)
    }

    // Smooth dashed lane dividers
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 2.2
    ctx.setLineDash([24, 28])
    ctx.lineDashOffset = -roadOffsetRef.current
    for (let i = 1; i < 3; i += 1) {
      const lx = roadLeft + laneW * i
      ctx.beginPath()
      ctx.moveTo(lx, 0)
      ctx.lineTo(lx, height)
      ctx.stroke()
    }
    ctx.setLineDash([])

    // Checkered 1.00 KM Lap Checkpoint strip scrolling across the asphalt
    const pxPerMeter = 2.45
    const nextLapZ = Math.ceil(Math.max(1, playerZRef.current) / 1000) * 1000
    for (const markerZ of [nextLapZ - 1000, nextLapZ]) {
      if (markerZ <= 0) continue
      const my = playerY - (markerZ - playerZRef.current) * pxPerMeter
      if (my > -40 && my < height + 40) {
        const sq = 12
        const cols = Math.ceil(roadW / sq)
        for (let r = 0; r < 2; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(15,23,42,0.85)'
            ctx.fillRect(
              roadLeft + c * sq,
              my - sq + r * sq,
              Math.min(sq, roadLeft + roadW - (roadLeft + c * sq)),
              sq
            )
          }
        }
        ctx.font = '700 9px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#f2c14e'
        ctx.fillText(`LAP ${Math.round(markerZ / 1000)} CHECKPOINT`, roadLeft + roadW / 2, my - 17)
      }
    }

    // Draw rivals + aerodynamic slipstream lines when player drafts behind a rival
    const px = roadLeft + playerXRef.current * roadW
    for (const rival of rivalsRef.current) {
      const rx = roadLeft + laneW * (rival.lane + 0.5)
      const ry = playerY - (rival.z - playerZRef.current) * pxPerMeter
      if (ry > -75 && ry < height + 75) {
        const gap = rival.z - playerZRef.current
        if (rival.lane === playerLaneRef.current && gap > 10 && gap < 62) {
          ctx.save()
          const streamGrad = ctx.createLinearGradient(rx, ry + 26, px, playerY - 28)
          streamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.55)')
          streamGrad.addColorStop(1, 'rgba(56, 189, 248, 0.05)')
          ctx.strokeStyle = streamGrad
          ctx.lineWidth = 2
          ctx.setLineDash([10, 8])
          ctx.lineDashOffset = -roadOffsetRef.current * 1.6
          for (const off of [-10, 0, 10]) {
            ctx.beginPath()
            ctx.moveTo(rx + off, ry + 28)
            ctx.lineTo(px + off * 0.8, playerY - 28)
            ctx.stroke()
          }
          ctx.setLineDash([])
          ctx.restore()
        }
        drawSportsCar(ctx, rx, ry, rival.color, false, 0, 0, rival.name)
      }
    }

    // Draw player GT sports car
    drawSportsCar(
      ctx,
      px,
      playerY,
      palette.accent,
      true,
      steerTiltRef.current,
      nitroRef.current,
      'YOU'
    )

    // Floating overtake / nitro banners
    for (const banner of bannersRef.current) {
      const alpha = Math.max(0, banner.life / banner.maxLife)
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.font = '700 11px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = banner.color
      ctx.fillText(banner.text, banner.x, banner.y)
      ctx.restore()
    }

    ctx.restore()

    // Compute live race standings (1st - 4th)
    const standings = [
      { name: 'YOU', z: playerZRef.current, isPlayer: true, color: palette.accent },
      ...rivalsRef.current.map((r) => ({ name: r.name, z: r.z, isPlayer: false, color: r.color }))
    ].sort((a, b) => b.z - a.z)
    const rank = standings.findIndex((s) => s.isPlayer) + 1
    const gear = Math.min(6, Math.max(1, Math.floor((speedRef.current - 95) / 28) + 1))

    // Left HUD: Position + Speed + Analog RPM Tachometer Arc
    ctx.textAlign = 'left'
    ctx.font = '700 28px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = rank === 1 ? palette.accent : palette.text
    ctx.fillText(ordinal(rank), 24, 42)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText(`POSITION (${rank} OF 4)`, 24, 58)

    // Compact RPM Tachometer
    const tachX = 56
    const tachY = 112
    const tachR = 30
    const rpmNorm = Math.min(
      1,
      (((speedRef.current - 100) % 45) / 45) * 0.65 + (nitroRef.current > 0 ? 0.32 : 0.18)
    )
    ctx.beginPath()
    ctx.arc(tachX, tachY, tachR, Math.PI * 0.75, Math.PI * 2.25)
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(tachX, tachY, tachR, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * rpmNorm))
    ctx.strokeStyle =
      nitroRef.current > 0.1 ? '#38bdf8' : rpmNorm > 0.82 ? '#ef4444' : palette.accent
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.stroke()

    ctx.textAlign = 'center'
    ctx.font = '700 14px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.text
    ctx.fillText(`G${gear}`, tachX, tachY + 4)
    ctx.font = '600 9px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = nitroRef.current > 0.1 ? '#38bdf8' : palette.accent
    ctx.fillText(`${Math.round(speedRef.current)}`, tachX, tachY + 20)
    ctx.font = '500 8px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText('KM/H', tachX, tachY + 30)

    // Right HUD: Live Standings Board
    ctx.textAlign = 'right'
    ctx.font = '700 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText('LIVE TELEMETRY', width - 24, 30)
    standings.forEach((entry, idx) => {
      const sy = 50 + idx * 20
      const gap = Math.round(entry.z - playerZRef.current)
      const gapText = entry.isPlayer ? '—' : gap >= 0 ? `+${gap}m` : `${gap}m`
      ctx.font = entry.isPlayer
        ? '700 11px "JetBrains Mono Variable", monospace'
        : '500 11px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = entry.isPlayer ? palette.accent : palette.sub
      ctx.fillText(`${idx + 1}. ${entry.name}  ${gapText}`, width - 24, sy)
    })

    ctx.font = '600 10px "JetBrains Mono Variable", monospace'
    ctx.fillStyle =
      nitroRef.current > 0.1 ? '#38bdf8' : draftingRef.current ? '#f2c14e' : palette.sub
    ctx.fillText(
      nitroRef.current > 0.1
        ? 'NITRO ACTIVE'
        : draftingRef.current
          ? `DRAFTING ${draftingRef.current}`
          : `LAP ${lapRef.current} · ${(playerZRef.current / 1000).toFixed(2)} KM`,
      width - 24,
      142
    )

    // Bottom short-line typing prompt
    const line = lineRef.current
    if (line) {
      ctx.textAlign = 'left'
      ctx.font = '500 20px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(line).width
      const boxW = Math.min(width - 40, Math.max(330, tw + 56))
      const bx = width / 2 - boxW / 2
      const by = height - 80

      ctx.fillStyle = palette.surface
      ctx.strokeStyle = nitroRef.current > 0.1 ? '#38bdf8' : palette.line
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.roundRect(bx, by, boxW, 58, 14)
      ctx.fill()
      ctx.stroke()

      const typedStr = line.slice(0, typedRef.current)
      const currentChar = line[typedRef.current] ?? ''
      const restStr = line.slice(typedRef.current + 1)
      const startX = width / 2 - tw / 2
      const textY = by + 24

      ctx.textBaseline = 'middle'
      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, startX, textY)

      const curX = startX + ctx.measureText(typedStr).width
      ctx.fillStyle = palette.text
      ctx.fillText(currentChar, curX, textY)
      if (currentChar) {
        ctx.fillStyle = palette.accent
        ctx.fillRect(curX, textY + 12, Math.max(8, ctx.measureText(currentChar).width), 2)
      }
      ctx.fillStyle = palette.sub
      ctx.fillText(restStr, curX + ctx.measureText(currentChar).width, textY)

      const ratio = Math.max(0, paceTimerRef.current / Math.max(0.1, paceMaxRef.current))
      ctx.fillStyle = palette.elevated
      ctx.fillRect(bx + 18, by + 46, boxW - 36, 3.5)
      ctx.fillStyle =
        ratio < 0.25 ? palette.error : nitroRef.current > 0.1 ? '#38bdf8' : palette.accent
      ctx.fillRect(bx + 18, by + 46, (boxW - 36) * ratio, 3.5)
    }
  }, [])

  const engine = useGameEngine({
    gameId: 'street-racer',
    initialLives: 3,
    onReset: () => {
      lineRef.current = ''
      typedRef.current = 0
      speedRef.current = 135
      roadOffsetRef.current = 0
      playerZRef.current = 0
      playerLaneRef.current = 1
      playerXRef.current = 0.5
      steerTiltRef.current = 0
      nitroRef.current = 0
      shakeRef.current = 0
      bannersRef.current = []
      lineCursorRef.current = 0
      lapRef.current = 1
      draftingRef.current = null
      spawnRivals()
      drawFrame()
    },
    onStart: (actions) => {
      spawnRivals()
      loadLine(actions)
    },
    onTick: (dt, actions) => {
      const level = actions.getMetrics().level
      const liveWpm = actions.getMetrics().wpm
      nitroRef.current = Math.max(0, nitroRef.current - dt * 0.72)
      shakeRef.current = Math.max(0, shakeRef.current - dt * 4.5)

      // Check aerodynamic slipstream drafting behind any rival in the same lane
      const draftTarget = rivalsRef.current.find((r) => {
        const gap = r.z - playerZRef.current
        return r.lane === playerLaneRef.current && gap > 10 && gap < 62
      })
      draftingRef.current = draftTarget ? draftTarget.name : null

      const nitroBoost = nitroRef.current > 0 ? 52 * nitroRef.current : 0
      const draftBoost = draftTarget ? 18 : 0
      const desired = Math.min(
        298,
        130 + (level - 1) * 7 + Math.min(76, liveWpm * 0.68) + nitroBoost + draftBoost
      )
      speedRef.current += (desired - speedRef.current) * Math.min(1, dt * 2.4)

      const metersPerSec = speedRef.current * 0.29
      playerZRef.current += metersPerSec * dt
      roadOffsetRef.current += speedRef.current * dt * 2.1

      const rect = canvasRef.current?.getBoundingClientRect()
      const cx = (rect?.width ?? 800) / 2
      const py = (rect?.height ?? 500) * 0.65

      // Lap checkpoint every 1.00 KM — restores +1 Shield
      const currentLap = Math.floor(playerZRef.current / 1000) + 1
      if (currentLap > lapRef.current) {
        const finishedLap = lapRef.current
        lapRef.current = currentLap
        actions.gainLife(1, `Lap ${finishedLap} Complete · +1 Shield`)
        bannersRef.current.push({
          text: `LAP ${finishedLap} COMPLETE · +1 SHIELD`,
          x: cx,
          y: py - 74,
          life: 1.35,
          maxLife: 1.35,
          color: '#f2c14e'
        })
      }

      // Update rivals and trigger overtake banners cleanly
      for (const rival of rivalsRef.current) {
        const rivalBase = 124 + (level - 1) * 6 + rival.id * 5
        const gap = rival.z - playerZRef.current
        const adjust = gap < -95 ? 20 : gap > 225 ? -10 : 0
        rival.speed = rivalBase + adjust
        rival.z += rival.speed * 0.29 * dt

        if (!rival.passed && playerZRef.current > rival.z + 8) {
          rival.passed = true
          actions.playSfx('powerup')
          bannersRef.current.push({
            text: `OVERTAKE ${rival.name}!`,
            x: cx,
            y: py - 56,
            life: 1.1,
            maxLife: 1.1,
            color: '#38bdf8'
          })
        } else if (rival.passed && playerZRef.current < rival.z - 22) {
          rival.passed = false
        }
      }

      // Advance floating banners
      bannersRef.current = bannersRef.current
        .map((b) => ({ ...b, y: b.y - dt * 28, life: b.life - dt }))
        .filter((b) => b.life > 0)

      // Strict non-overlapping lane selection
      const isLaneSafe = (lane: 0 | 1 | 2) =>
        rivalsRef.current.every((r) => r.lane !== lane || Math.abs(r.z - playerZRef.current) > 48)

      if (!isLaneSafe(playerLaneRef.current)) {
        const safeLanes = ([0, 1, 2] as const).filter(isLaneSafe)
        if (safeLanes.length > 0) {
          safeLanes.sort(
            (a, b) => Math.abs(a - playerLaneRef.current) - Math.abs(b - playerLaneRef.current)
          )
          playerLaneRef.current = safeLanes[0]
        } else {
          const blocker = rivalsRef.current.find(
            (r) => r.lane === playerLaneRef.current && Math.abs(r.z - playerZRef.current) <= 48
          )
          if (blocker) {
            const alt = ([0, 1, 2] as const).find((l) => l !== playerLaneRef.current)
            if (alt !== undefined) blocker.lane = alt
          }
        }
      }

      const targetX = (playerLaneRef.current + 0.5) / 3
      const dx = targetX - playerXRef.current
      playerXRef.current += dx * Math.min(1, dt * 7.5)
      steerTiltRef.current = Math.max(-0.24, Math.min(0.24, dx * 1.7))

      if (lineRef.current) {
        paceTimerRef.current = Math.max(0, paceTimerRef.current - dt)
        if (paceTimerRef.current <= 0) {
          shakeRef.current = 0.8
          const ended = actions.loseLife(1)
          if (!ended) loadLine(actions)
        }
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const current = lineRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        shakeRef.current = 0.25
        drawFrame()
        return
      }

      actions.registerHit()
      typedRef.current += 1

      if (typedRef.current >= current.length) {
        const ratio = paceTimerRef.current / Math.max(0.1, paceMaxRef.current)
        const draftBonus = draftingRef.current ? 12 : 0
        const bonus = Math.round(ratio * 32) + draftBonus
        actions.completeWord(current, bonus)
        actions.playSfx('powerup')
        nitroRef.current = Math.min(1.25, nitroRef.current + 0.85)
        const rect = canvasRef.current?.getBoundingClientRect()
        bannersRef.current.push({
          text: draftBonus > 0 ? `SLIPSTREAM NITRO +${bonus}` : `NITRO BOOST +${bonus}`,
          x: (rect?.width ?? 800) / 2,
          y: (rect?.height ?? 500) * 0.56,
          life: 0.95,
          maxLife: 0.95,
          color: '#f2c14e'
        })
        loadLine(actions)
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
      footerHint="Draft behind rivals for extra speed · complete lines for Nitro Boost · every 1 KM lap restores +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
