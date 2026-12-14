/**
 * Skyscraper — Realistic Canvas 2D Architectural Crane Builder.
 * Features dynamic altitude sky transitions (dusk → twilight → starry stratosphere),
 * physically animated girder drops with tower compression bounce, precision
 * center-alignment bonuses, and illuminated Sky-Lobby milestone floors every
 * 10 stories that restore a lost shield.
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

interface TowerBlock {
  floor: number
  width: number
  offsetX: number
  label: string
  isLobby: boolean
}

interface DroppingBlock {
  xOffset: number
  y: number
  vy: number
  targetY: number
  width: number
  label: string
  floor: number
  isLobby: boolean
  isPerfect: boolean
}

interface WeldSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
}

interface FloatPopup {
  x: number
  y: number
  text: string
  life: number
  color: string
}

const BLOCK_H = 30
const CLOUDS = [
  { x: 0.14, y: 0.24, w: 88, spd: 8 },
  { x: 0.72, y: 0.18, w: 102, spd: 6 },
  { x: 0.85, y: 0.44, w: 74, spd: 11 }
]

const STARS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 43 + 9) % 100,
  y: (i * 27 + 5) % 62,
  r: 0.8 + (i % 3) * 0.45
}))

export default function SkyTowerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('sky-tower')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wordRef = useRef('')
  const typedRef = useRef(0)
  const craneTimerRef = useRef(5)
  const craneMaxRef = useRef(5)
  const blocksRef = useRef<TowerBlock[]>([])
  const droppingRef = useRef<DroppingBlock | null>(null)
  const bounceRef = useRef(0)
  const sparksRef = useRef<WeldSpark[]>([])
  const popupsRef = useRef<FloatPopup[]>([])
  const clockRef = useRef(0)

  const loadBlueprint = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = Math.max(2.4, 5.2 - (level - 1) * 0.22) + Math.max(0, next.length - 4) * 0.22
    wordRef.current = next
    typedRef.current = 0
    craneTimerRef.current = duration
    craneMaxRef.current = duration
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const t = clockRef.current
    const floors = blocksRef.current.length
    const altitudeFactor = Math.min(1, floors / 24)
    const bounceOffset = Math.sin(bounceRef.current * Math.PI) * 5
    const baseY = height - 34 + bounceOffset
    const centerX = width / 2

    ctx.clearRect(0, 0, width, height)

    // Painted dynamic altitude sky backdrop (golden-hour skyline → cobalt twilight → deep stratosphere)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height)
    if (altitudeFactor < 0.45) {
      skyGrad.addColorStop(0, '#0c1c3a')
      skyGrad.addColorStop(0.58, '#1e3a6d')
      skyGrad.addColorStop(0.86, '#7c3a58')
      skyGrad.addColorStop(1, '#c26d3a')
    } else if (altitudeFactor < 0.8) {
      skyGrad.addColorStop(0, '#060c20')
      skyGrad.addColorStop(0.55, '#132752')
      skyGrad.addColorStop(1, '#29487d')
    } else {
      skyGrad.addColorStop(0, '#02040d')
      skyGrad.addColorStop(0.6, '#091332')
      skyGrad.addColorStop(1, '#172554')
    }
    ctx.fillStyle = skyGrad
    ctx.fillRect(0, 0, width, height)

    // High-altitude stars fade in as your tower climbs into the stratosphere
    if (altitudeFactor > 0.12) {
      const starAlpha = Math.min(1, (altitudeFactor - 0.12) / 0.72)
      ctx.fillStyle = '#e0f2fe'
      for (const s of STARS) {
        ctx.globalAlpha = starAlpha * (0.35 + 0.5 * Math.sin(t * 2 + s.x))
        ctx.beginPath()
        ctx.arc((s.x / 100) * width, (s.y / 100) * height, s.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    // Soft sunlit drifting sky clouds
    ctx.fillStyle = altitudeFactor > 0.6 ? 'rgba(148, 163, 184, 0.22)' : 'rgba(254, 215, 170, 0.22)'
    for (const c of CLOUDS) {
      const cx = ((c.x * width + t * c.spd) % (width + 140)) - 70
      const cy = c.y * height + altitudeFactor * 60
      ctx.beginPath()
      ctx.roundRect(cx, cy, c.w, 16, 8)
      ctx.roundRect(cx + 16, cy - 10, c.w * 0.56, 16, 8)
      ctx.fill()
    }

    // Overhead crane lattice girder
    ctx.fillStyle = palette.elevated
    ctx.fillRect(0, 0, width, 16)
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 1.2
    for (let x = 0; x < width; x += 28) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + 14, 16)
      ctx.lineTo(x + 28, 0)
      ctx.stroke()
    }

    // Center plumb-line alignment guide
    ctx.save()
    ctx.setLineDash([4, 6])
    ctx.strokeStyle = `${palette.accent}24`
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(centerX, 20)
    ctx.lineTo(centerX, baseY)
    ctx.stroke()
    ctx.restore()

    // Altitude & Zone telemetry on top-left
    const zone =
      floors >= 24 ? 'STRATOSPHERE' : floors >= 12 ? 'CLOUD LAYER' : floors >= 5 ? 'MID-RISE' : 'SKYLINE BASE'
    ctx.font = '700 20px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.accent
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(`F${floors}`, 24, 48)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText(`${floors * 4}M · ${zone}`, 24, 64)

    // Concrete foundation pedestal
    ctx.fillStyle = palette.elevated
    ctx.strokeStyle = palette.line
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(centerX - 118, baseY, 236, 18, 4)
    ctx.fill()
    ctx.stroke()

    // Stacked architectural skyscraper floors
    const visible = blocksRef.current.slice(-8)
    ctx.font = '600 11px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    visible.forEach((blk, idx) => {
      const y = baseY - (idx + 1) * (BLOCK_H + 3)
      const x = centerX + blk.offsetX - blk.width / 2
      const isTop = idx === visible.length - 1

      const floorGrad = ctx.createLinearGradient(x, y, x + blk.width, y)
      floorGrad.addColorStop(0, blk.isLobby ? `${palette.accent}35` : palette.elevated)
      floorGrad.addColorStop(0.5, palette.surface)
      floorGrad.addColorStop(1, blk.isLobby ? `${palette.accent}35` : palette.elevated)
      ctx.fillStyle = floorGrad
      ctx.strokeStyle = blk.isLobby ? '#facc15' : isTop ? palette.accent : palette.line
      ctx.lineWidth = blk.isLobby || isTop ? 1.8 : 1.2
      ctx.beginPath()
      ctx.roundRect(x, y, blk.width, BLOCK_H, 5)
      ctx.fill()
      ctx.stroke()

      // Illuminated glass curtain wall windows
      for (let wx = x + 10; wx < x + blk.width - 14; wx += 18) {
        ctx.fillStyle = blk.isLobby
          ? '#facc1570'
          : (wx + blk.floor * 7) % 3 === 0
            ? `${palette.accent}55`
            : `${palette.accent}24`
        ctx.fillRect(wx, y + 5, 9, 6)
      }

      ctx.fillStyle = blk.isLobby ? '#facc15' : isTop ? palette.text : palette.sub
      ctx.fillText(blk.isLobby ? `★ ${blk.label}` : blk.label, centerX + blk.offsetX, y + 21)
    })

    // Physically falling steel girder currently dropping onto stack
    const drop = droppingRef.current
    if (drop) {
      const dx = centerX + drop.xOffset - drop.width / 2
      ctx.fillStyle = `${palette.surface}f2`
      ctx.strokeStyle = drop.isPerfect ? '#facc15' : palette.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(dx, drop.y, drop.width, BLOCK_H, 5)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = palette.accent
      ctx.fillText(drop.label, centerX + drop.xOffset, drop.y + BLOCK_H / 2)
    }

    // Swaying crane trolley, twin cables, steel hook & suspended blueprint floor
    const word = wordRef.current
    if (word) {
      const sway = Math.sin(t * 2.35) * 34
      const nearCenter = Math.abs(sway) <= 10
      const craneX = centerX + sway
      const blockY = 98

      // Moving crane trolley on top beam
      ctx.fillStyle = nearCenter ? '#facc15' : palette.accent
      ctx.beginPath()
      ctx.roundRect(craneX - 16, 10, 32, 10, 3)
      ctx.fill()

      // Twin steel cables
      ctx.strokeStyle = palette.sub
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(craneX - 8, 20)
      ctx.lineTo(craneX - 24, blockY - 22)
      ctx.moveTo(craneX + 8, 20)
      ctx.lineTo(craneX + 24, blockY - 22)
      ctx.stroke()

      ctx.font = '600 19px "JetBrains Mono Variable", monospace'
      const tw = ctx.measureText(word).width
      const bw = Math.max(156, tw + 42)
      const bx = craneX - bw / 2
      const ratio = Math.max(0, craneTimerRef.current / Math.max(0.1, craneMaxRef.current))

      ctx.fillStyle = `${palette.surface}f5`
      ctx.strokeStyle = ratio < 0.3 ? palette.error : nearCenter ? '#facc15' : palette.accent
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(bx, blockY - 22, bw, 46, 8)
      ctx.fill()
      ctx.stroke()

      ctx.textAlign = 'left'
      const typedStr = word.slice(0, typedRef.current)
      const restStr = word.slice(typedRef.current)
      const sx = craneX - tw / 2
      ctx.fillStyle = palette.accent
      ctx.fillText(typedStr, sx, blockY - 2)
      ctx.fillStyle = palette.text
      ctx.fillText(restStr, sx + ctx.measureText(typedStr).width, blockY - 2)

      // Crane drop fuse bar
      ctx.fillStyle = palette.elevated
      ctx.fillRect(bx + 12, blockY + 14, bw - 24, 4)
      ctx.fillStyle = ratio < 0.3 ? palette.error : palette.accent
      ctx.fillRect(bx + 12, blockY + 14, (bw - 24) * ratio, 4)
    }

    // Welding sparks
    for (const s of sparksRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life * 2)
      ctx.beginPath()
      ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Floating alignment & floor popups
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
    gameId: 'sky-tower',
    initialLives: 3,
    onReset: () => {
      blocksRef.current = []
      droppingRef.current = null
      bounceRef.current = 0
      sparksRef.current = []
      popupsRef.current = []
      wordRef.current = ''
      typedRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => loadBlueprint(actions),
    onTick: (dt, actions) => {
      clockRef.current += dt
      bounceRef.current = Math.max(0, bounceRef.current - dt * 4.5)

      // Animate falling girder until it welds onto tower top
      const drop = droppingRef.current
      if (drop) {
        drop.vy += 1550 * dt
        drop.y += drop.vy * dt
        if (drop.y >= drop.targetY) {
          blocksRef.current.push({
            floor: drop.floor,
            width: drop.width,
            offsetX: drop.xOffset,
            label: drop.label,
            isLobby: drop.isLobby
          })
          bounceRef.current = 1
          const rect = canvasRef.current?.getBoundingClientRect()
          const palette = readCanvasPalette()
          if (rect) {
            const weldX = rect.width / 2 + drop.xOffset
            const sparkColor = drop.isPerfect || drop.isLobby ? '#facc15' : palette.accent
            for (let i = 0; i < 18; i += 1) {
              sparksRef.current.push({
                x: weldX + (Math.random() - 0.5) * (drop.width * 0.7),
                y: drop.targetY + BLOCK_H,
                vx: (Math.random() - 0.5) * 165,
                vy: -65 - Math.random() * 100,
                life: 0.52,
                color: sparkColor
              })
            }
          }
          droppingRef.current = null
        }
      }

      sparksRef.current = sparksRef.current
        .map((s) => ({
          ...s,
          x: s.x + s.vx * dt,
          y: s.y + s.vy * dt,
          vy: s.vy + 260 * dt,
          life: s.life - dt
        }))
        .filter((s) => s.life > 0)

      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 44 * dt, life: p.life - dt }))
        .filter((p) => p.life > 0)

      if (wordRef.current) {
        craneTimerRef.current = Math.max(0, craneTimerRef.current - dt)
        if (craneTimerRef.current <= 0) {
          const ended = actions.loseLife(1)
          if (!ended) loadBlueprint(actions)
        }
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        drawFrame()
        return
      }

      actions.registerHit()
      typedRef.current += 1

      if (typedRef.current >= current.length) {
        // If previous girder was still mid-drop, snap it onto the stack cleanly first
        if (droppingRef.current) {
          const prev = droppingRef.current
          blocksRef.current.push({
            floor: prev.floor,
            width: prev.width,
            offsetX: prev.xOffset,
            label: prev.label,
            isLobby: prev.isLobby
          })
          droppingRef.current = null
        }

        const rawSway = Math.sin(clockRef.current * 2.35) * 34
        const isPerfect = Math.abs(rawSway) <= 10
        const floorNum = blocksRef.current.length + 1
        const isLobby = floorNum % 10 === 0
        const widthPx = Math.max(118, 178 - Math.min(46, floorNum * 1.4))
        const clampedOffset = isPerfect ? 0 : rawSway * 0.35

        const rect = canvasRef.current?.getBoundingClientRect()
        const height = rect?.height ?? 480
        const visibleNext = Math.min(8, blocksRef.current.length + 1)
        const targetY = height - 34 - visibleNext * (BLOCK_H + 3)

        droppingRef.current = {
          xOffset: clampedOffset,
          y: 98,
          vy: 140,
          targetY,
          width: widthPx,
          label: current,
          floor: floorNum,
          isLobby,
          isPerfect
        }

        const speedBonus = Math.round((craneTimerRef.current / Math.max(0.1, craneMaxRef.current)) * 20)
        const alignBonus = isPerfect ? 25 : 0
        const gained = actions.completeWord(current, speedBonus + alignBonus)

        if (rect) {
          const palette = readCanvasPalette()
          popupsRef.current.push({
            x: rect.width / 2 + clampedOffset,
            y: Math.max(130, targetY - 12),
            text: isLobby
              ? `FLOOR ${floorNum} SKY LOBBY · +1 SHIELD!`
              : isPerfect
                ? `PERFECT ALIGN +${gained}!`
                : `+${gained}`,
            life: 0.95,
            color: isPerfect || isLobby ? '#facc15' : palette.accent
          })
        }

        if (isLobby) {
          actions.gainLife(1, `Floor ${floorNum} Sky Lobby · +1 Shield`)
        }
        loadBlueprint(actions)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Weld each blueprint floor onto your tower · finish near center for +25 Perfect Align · every 10th floor restores a shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
