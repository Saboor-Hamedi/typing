/**
 * Skyscraper — Animated Canvas 2D crane & tower construction game.
 * Features drifting sky clouds, an industrial lattice crane boom with trolley &
 * steel hook suspending each blueprint floor, glowing lit architectural windows,
 * and welding spark showers as your skyscraper climbs higher.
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
}

interface WeldSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
}

const BLOCK_H = 30
const CLOUDS = [
  { x: 0.14, y: 0.24, w: 84, spd: 8 },
  { x: 0.72, y: 0.18, w: 96, spd: 6 },
  { x: 0.85, y: 0.44, w: 72, spd: 11 }
]

export default function SkyTowerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('sky-tower')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wordRef = useRef('')
  const typedRef = useRef(0)
  const craneTimerRef = useRef(5)
  const craneMaxRef = useRef(5)
  const blocksRef = useRef<TowerBlock[]>([])
  const sparksRef = useRef<WeldSpark[]>([])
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
    const baseY = height - 34
    const centerX = width / 2

    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = palette.bg
    ctx.fillRect(0, 0, width, height)

    // Drifting ambient sky clouds
    ctx.fillStyle = `${palette.elevated}88`
    for (const c of CLOUDS) {
      const cx = ((c.x * width + t * c.spd) % (width + 140)) - 70
      const cy = c.y * height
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

    // Altitude indicator on left
    const floors = blocksRef.current.length
    ctx.font = '700 20px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = palette.accent
    ctx.textAlign = 'left'
    ctx.fillText(`F${floors}`, 24, 48)
    ctx.font = '600 10px "Inter Variable", sans-serif'
    ctx.fillStyle = palette.sub
    ctx.fillText(`${floors * 4}M HEIGHT`, 24, 64)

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
      floorGrad.addColorStop(0, palette.elevated)
      floorGrad.addColorStop(0.5, palette.surface)
      floorGrad.addColorStop(1, palette.elevated)
      ctx.fillStyle = floorGrad
      ctx.strokeStyle = isTop ? palette.accent : palette.line
      ctx.lineWidth = isTop ? 1.8 : 1.2
      ctx.beginPath()
      ctx.roundRect(x, y, blk.width, BLOCK_H, 5)
      ctx.fill()
      ctx.stroke()

      // Lit glass window grid
      for (let wx = x + 10; wx < x + blk.width - 14; wx += 18) {
        ctx.fillStyle = (wx + blk.floor * 7) % 3 === 0 ? `${palette.accent}55` : `${palette.accent}24`
        ctx.fillRect(wx, y + 5, 9, 6)
      }

      ctx.fillStyle = isTop ? palette.text : palette.sub
      ctx.fillText(blk.label, centerX + blk.offsetX, y + 21)
    })

    // Swaying crane trolley, twin cables, steel hook & suspended blueprint floor
    const word = wordRef.current
    if (word) {
      const sway = Math.sin(t * 2.4) * 32
      const craneX = centerX + sway
      const blockY = 98

      // Moving crane trolley on top beam
      ctx.fillStyle = palette.accent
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
      ctx.strokeStyle = ratio < 0.3 ? palette.error : palette.accent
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
    ctx.fillStyle = palette.accent
    for (const s of sparksRef.current) {
      ctx.globalAlpha = Math.max(0, s.life * 2)
      ctx.beginPath()
      ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }, [])

  const engine = useGameEngine({
    gameId: 'sky-tower',
    initialLives: 3,
    onReset: () => {
      blocksRef.current = []
      sparksRef.current = []
      wordRef.current = ''
      typedRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => loadBlueprint(actions),
    onTick: (dt, actions) => {
      clockRef.current += dt

      sparksRef.current = sparksRef.current
        .map((s) => ({
          ...s,
          x: s.x + s.vx * dt,
          y: s.y + s.vy * dt,
          vy: s.vy + 260 * dt,
          life: s.life - dt
        }))
        .filter((s) => s.life > 0)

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
        const sway = Math.sin(clockRef.current * 2.4) * 10
        const floorNum = blocksRef.current.length + 1
        blocksRef.current.push({
          floor: floorNum,
          width: Math.max(116, 176 - Math.min(48, floorNum * 1.5)),
          offsetX: sway,
          label: current
        })

        const rect = canvasRef.current?.getBoundingClientRect()
        if (rect) {
          const visibleCount = Math.min(8, blocksRef.current.length)
          const weldY = rect.height - 34 - visibleCount * (BLOCK_H + 3)
          for (let i = 0; i < 16; i += 1) {
            sparksRef.current.push({
              x: rect.width / 2 + (Math.random() - 0.5) * 90,
              y: weldY,
              vx: (Math.random() - 0.5) * 155,
              vy: -65 - Math.random() * 95,
              life: 0.48
            })
          }
        }

        const bonus = Math.round((craneTimerRef.current / Math.max(0.1, craneMaxRef.current)) * 22)
        actions.completeWord(current, bonus)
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
      footerHint="Type each suspended blueprint word to weld the next floor onto your skyscraper"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
