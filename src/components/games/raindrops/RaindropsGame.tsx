/**
 * Raindrop Typing — Monsoon Flood Defense (Canvas 2D).
 * Storm clouds sweep overhead while volumetric glass raindrops descend toward
 * a rising flood basin. Typing evaporates drops into mist; missed drops splash
 * crowns into the water and visibly raise the flood level.
 */

import { useCallback, useEffect, useRef } from 'react'
import raindropBgUrl from '../../../assets/images/raindrop_basin_bg_1797214364107.jpg'
import {
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Raindrop {
  id: number
  text: string
  typed: number
  xRatio: number
  y: number
  speed: number
  swayOffset: number
  isSunbeam?: boolean
}

interface SplashParticle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  vapor?: boolean
}

interface Ripple {
  x: number
  y: number
  radius: number
  life: number
  danger: boolean
}

interface FloatPopup {
  x: number
  y: number
  text: string
  life: number
  color: string
}

const AMBIENT_DROPS = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  y: (i * 53 + 7) % 100,
  len: 12 + (i % 4) * 5,
  speed: 240 + (i % 5) * 48
}))

const CLOUD_PUFFS = Array.from({ length: 11 }, (_, i) => ({
  xRatio: (i - 0.5) / 9.5,
  r: 44 + (i % 3) * 16,
  yOffset: (i % 2) * 8
}))

export default function RaindropsGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('raindrops')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(raindropBgUrl)
  const dropsRef = useRef<Raindrop[]>([])
  const particlesRef = useRef<SplashParticle[]>([])
  const ripplesRef = useRef<Ripple[]>([])
  const popupsRef = useRef<FloatPopup[]>([])
  const lockedRef = useRef<number | null>(null)
  const nextIdRef = useRef(1)
  const spawnCountRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)
  const floodDisplayRef = useRef(0)
  const lightningRef = useRef(0)
  const sunburstRef = useRef(0)

  const spawnDrop = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const active = dropsRef.current
    if (active.length >= Math.min(7, 3 + Math.floor(level / 2))) return

    const text = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeFirstLetters: active.map((d) => d.text[0] ?? ''),
      excludeWords: active.map((d) => d.text)
    })

    const slots = [0.14, 0.28, 0.42, 0.56, 0.7, 0.86]
    const topBusy = active.filter((d) => d.y < 120)
    const open = slots.filter((s) => topBusy.every((d) => Math.abs(d.xRatio - s) > 0.12))
    const pool = open.length ? open : slots
    const xRatio = pool[Math.floor(Math.random() * pool.length)]
    const speed = 44 + (level - 1) * 8.5 + Math.random() * 14
    spawnCountRef.current += 1
    const isSunbeam = spawnCountRef.current % 8 === 0 && !active.some((d) => d.isSunbeam)

    dropsRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      xRatio,
      y: 38,
      speed: isSunbeam ? speed * 0.92 : speed,
      swayOffset: Math.random() * Math.PI * 2,
      isSunbeam
    })
  }, [])

  const burstSplash = useCallback(
    (x: number, y: number, color: string, count = 14, vapor = false) => {
      for (let i = 0; i < count; i += 1) {
        const angle = vapor
          ? (Math.PI * 2 * i) / count + Math.random() * 0.35
          : -Math.PI * (0.15 + Math.random() * 0.7)
        const mag = vapor ? 35 + Math.random() * 75 : 70 + Math.random() * 135
        const life = vapor ? 0.5 + Math.random() * 0.28 : 0.48 + Math.random() * 0.26
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: vapor ? Math.sin(angle) * mag - 24 : Math.sin(angle) * mag,
          life,
          maxLife: life,
          size: vapor ? 2.4 + Math.random() * 2.4 : 2 + Math.random() * 2.2,
          color,
          vapor
        })
      }
    },
    []
  )

  const getWaterY = (height: number, floodRatio: number) => {
    // Water rises smoothly from 46px at bottom up to 146px as lives drop
    const depth = 46 + floodRatio * 96
    return height - depth
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const t = clockRef.current
    const waterY = getWaterY(height, floodDisplayRef.current)

    ctx.clearRect(0, 0, width, height)

    // Painted monsoon twilight harbor & misty mountain basin backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#070d1f',
      fallbackBottom: '#0e223d',
      scrimTop: 0.28,
      scrimBottom: 0.44
    })

    // Subtle shimmering distant harbor reflections above the waterline
    const horizonY = Math.min(waterY - 6, height - 64)
    ctx.save()
    for (let i = 0; i < 12; i += 1) {
      const lx = ((i * 73 + 22) % 92) * (width / 100)
      const ly = horizonY - (i % 3) * 3
      const flicker = 0.32 + 0.3 * Math.sin(t * 2.4 + i * 1.1)
      ctx.fillStyle =
        i % 3 === 0 ? `rgba(251, 191, 36, ${flicker})` : `rgba(125, 211, 252, ${flicker})`
      ctx.beginPath()
      ctx.arc(lx, ly, 1.8, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // Dramatic forked lightning bolt + sheet lightning illumination
    if (lightningRef.current > 0) {
      ctx.fillStyle = '#7dd3fc'
      ctx.globalAlpha = lightningRef.current * 0.16
      ctx.fillRect(0, 0, width, waterY)
      ctx.globalAlpha = Math.min(1, lightningRef.current * 1.15)
      const boltX = width * (0.25 + ((Math.floor(t) * 37) % 50) / 100)
      ctx.strokeStyle = '#e0f2fe'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(boltX, 18)
      ctx.lineTo(boltX - 18, waterY * 0.34)
      ctx.lineTo(boltX + 10, waterY * 0.52)
      ctx.lineTo(boltX - 14, waterY * 0.85)
      ctx.stroke()
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(boltX - 18, waterY * 0.34)
      ctx.lineTo(boltX - 42, waterY * 0.56)
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    // Golden Sunburst flood-drain flash
    if (sunburstRef.current > 0) {
      const sunGrad = ctx.createRadialGradient(width / 2, 0, 20, width / 2, 0, height * 0.9)
      sunGrad.addColorStop(0, `rgba(250, 204, 21, ${sunburstRef.current * 0.26})`)
      sunGrad.addColorStop(1, 'rgba(250, 204, 21, 0)')
      ctx.fillStyle = sunGrad
      ctx.fillRect(0, 0, width, height)
    }

    // Wind-slanted ambient rain streaks (crisp cool silver-blue rain)
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.32)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (const streak of AMBIENT_DROPS) {
      const sx = (streak.x / 100) * width
      const sy = ((streak.y / 100) * waterY + t * streak.speed) % Math.max(80, waterY)
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx - 4, sy + streak.len)
    }
    ctx.stroke()

    // Realistic moody storm cloud canopy at top (layered dark indigo-slate clouds)
    ctx.save()
    for (const c of CLOUD_PUFFS) {
      const cx = c.xRatio * width + Math.sin(t * 0.35 + c.r) * 14
      const cy = 6 + c.yOffset
      ctx.fillStyle = 'rgba(12, 21, 38, 0.65)'
      ctx.beginPath()
      ctx.ellipse(cx, cy, c.r * 1.35, c.r * 0.68, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(30, 48, 76, 0.45)'
      ctx.beginPath()
      ctx.ellipse(cx - c.r * 0.12, cy - 5, c.r * 0.85, c.r * 0.42, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // Flood danger threshold marker line (where 0 lives would flood)
    const maxFloodY = getWaterY(height, 1)
    ctx.save()
    ctx.setLineDash([5, 6])
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.42)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(12, maxFloodY)
    ctx.lineTo(width - 12, maxFloodY)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.font = '600 9px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = 'rgba(252, 165, 165, 0.78)'
    ctx.textAlign = 'right'
    ctx.fillText('FLOOD LINE', width - 14, maxFloodY - 6)
    ctx.restore()

    // Rising realistic sapphire-teal water basin with dual-wave surface & light caustics
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let x = 0; x <= width; x += 14) {
      const wy = waterY + Math.sin(x * 0.025 + t * 3.2) * 3 + Math.cos(x * 0.055 - t * 2.1) * 1.4
      ctx.lineTo(x, wy)
    }
    ctx.lineTo(width, height)
    ctx.closePath()
    const poolGrad = ctx.createLinearGradient(0, waterY, 0, height)
    poolGrad.addColorStop(0, 'rgba(14, 116, 144, 0.72)')
    poolGrad.addColorStop(0.35, 'rgba(12, 74, 110, 0.82)')
    poolGrad.addColorStop(1, 'rgba(4, 14, 28, 0.96)')
    ctx.fillStyle = poolGrad
    ctx.fill()

    // Subtle shimmering surface light bands below crest
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    for (let x = 0; x <= width; x += 16) {
      const wy = waterY + 9 + Math.sin(x * 0.03 - t * 2.4) * 2
      if (x === 0) ctx.moveTo(x, wy)
      else ctx.lineTo(x, wy)
    }
    ctx.stroke()

    // Crisp specular water crest
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.82)'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    for (let x = 0; x <= width; x += 14) {
      const wy = waterY + Math.sin(x * 0.025 + t * 3.2) * 3 + Math.cos(x * 0.055 - t * 2.1) * 1.4
      if (x === 0) ctx.moveTo(x, wy)
      else ctx.lineTo(x, wy)
    }
    ctx.stroke()
    ctx.restore()

    // Expanding surface water ripples (double concentric rings)
    for (const r of ripplesRef.current) {
      const alpha = Math.max(0, r.life)
      ctx.strokeStyle = r.danger ? `rgba(248, 113, 113, ${alpha})` : `rgba(186, 230, 253, ${alpha})`
      ctx.lineWidth = r.danger ? 2 : 1.5
      ctx.beginPath()
      ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.26, 0, 0, Math.PI * 2)
      ctx.stroke()
      if (r.radius > 10) {
        ctx.strokeStyle = r.danger
          ? `rgba(248, 113, 113, ${alpha * 0.45})`
          : `rgba(125, 211, 252, ${alpha * 0.45})`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.ellipse(r.x, r.y, r.radius * 0.62, r.radius * 0.16, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }

    // Active photorealistic refractive glass raindrops
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'

    for (const drop of dropsRef.current) {
      const x = drop.xRatio * width + Math.sin(t * 1.8 + drop.swayOffset) * 3.5
      const y = drop.y
      const isLocked = drop.id === lockedRef.current
      const isDanger = y > waterY - 88
      const sunColor = '#fbbf24'

      // Delicate vertical falling moisture wake
      const wakeGrad = ctx.createLinearGradient(x, y - 62, x, y - 24)
      wakeGrad.addColorStop(0, 'rgba(186, 230, 253, 0)')
      wakeGrad.addColorStop(
        1,
        drop.isSunbeam
          ? 'rgba(251, 191, 36, 0.55)'
          : isDanger
            ? 'rgba(248, 113, 113, 0.48)'
            : 'rgba(186, 230, 253, 0.45)'
      )
      ctx.strokeStyle = wakeGrad
      ctx.lineWidth = drop.isSunbeam ? 2.2 : 1.6
      ctx.beginPath()
      ctx.moveTo(x, y - 62)
      ctx.lineTo(x, y - 26)
      ctx.stroke()

      // Optical 3D teardrop silhouette (unobstructed — word plaque sits cleanly below)
      const radius = 20
      ctx.save()
      if (drop.isSunbeam || isLocked) {
        const halo = ctx.createRadialGradient(x, y, 4, x, y, radius * 1.9)
        halo.addColorStop(
          0,
          drop.isSunbeam ? 'rgba(251, 191, 36, 0.38)' : 'rgba(56, 189, 248, 0.28)'
        )
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = halo
        ctx.beginPath()
        ctx.arc(x, y, radius * 1.9, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.beginPath()
      ctx.moveTo(x, y - radius * 1.52)
      ctx.bezierCurveTo(
        x + radius * 1.02,
        y - radius * 0.22,
        x + radius * 0.96,
        y + radius,
        x,
        y + radius
      )
      ctx.bezierCurveTo(
        x - radius * 0.96,
        y + radius,
        x - radius * 1.02,
        y - radius * 0.22,
        x,
        y - radius * 1.52
      )
      ctx.closePath()

      // Translucent refractive water body gradient
      const dropGrad = ctx.createRadialGradient(x - 6, y - 5, 2, x + 2, y + 6, radius * 1.42)
      if (drop.isSunbeam) {
        dropGrad.addColorStop(0, 'rgba(254, 249, 195, 0.88)')
        dropGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.62)')
        dropGrad.addColorStop(1, 'rgba(180, 83, 9, 0.78)')
      } else if (isDanger) {
        dropGrad.addColorStop(0, 'rgba(254, 202, 202, 0.78)')
        dropGrad.addColorStop(0.48, 'rgba(239, 68, 68, 0.52)')
        dropGrad.addColorStop(1, 'rgba(127, 29, 29, 0.76)')
      } else {
        dropGrad.addColorStop(0, 'rgba(224, 242, 254, 0.72)')
        dropGrad.addColorStop(0.42, 'rgba(56, 189, 248, 0.38)')
        dropGrad.addColorStop(0.82, 'rgba(14, 116, 144, 0.56)')
        dropGrad.addColorStop(1, 'rgba(7, 50, 84, 0.78)')
      }
      ctx.fillStyle = dropGrad
      ctx.fill()

      // Glass edge rim
      ctx.lineWidth = isLocked || drop.isSunbeam ? 1.8 : 1.15
      ctx.strokeStyle = drop.isSunbeam
        ? 'rgba(253, 224, 71, 0.92)'
        : isLocked
          ? '#7dd3fc'
          : isDanger
            ? 'rgba(252, 165, 165, 0.85)'
            : 'rgba(186, 230, 253, 0.65)'
      ctx.stroke()

      // Primary curved upper-left optical specular glint + pinpoint dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)'
      ctx.beginPath()
      ctx.ellipse(x - 6.5, y - 4, 2.6, 6.2, -0.32, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
      ctx.beginPath()
      ctx.arc(x - 3.2, y - 12.5, 1.4, 0, Math.PI * 2)
      ctx.fill()

      // Bottom internal refracted caustic crescent (key realism cue)
      ctx.strokeStyle = drop.isSunbeam
        ? 'rgba(254, 240, 138, 0.82)'
        : isDanger
          ? 'rgba(254, 202, 202, 0.7)'
          : 'rgba(224, 242, 254, 0.78)'
      ctx.lineWidth = 2.1
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(x + 1, y + 3, radius * 0.68, 0.42, Math.PI - 0.52)
      ctx.stroke()

      if (drop.isSunbeam) {
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#fde047'
        ctx.fillText('SUN', x, y - radius * 1.65 - 5)
      }
      ctx.restore()

      // Crisp frosted word plaque anchored cleanly below the droplet
      const pillY = y + radius + 13
      ctx.font = '700 13.5px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'left'
      const totalW = ctx.measureText(drop.text).width
      const pillW = totalW + 20
      ctx.fillStyle = 'rgba(7, 13, 24, 0.88)'
      ctx.strokeStyle = drop.isSunbeam
        ? sunColor
        : isLocked
          ? '#38bdf8'
          : isDanger
            ? palette.error
            : 'rgba(148, 163, 184, 0.42)'
      ctx.lineWidth = isLocked || drop.isSunbeam ? 1.8 : 1.1
      ctx.beginPath()
      ctx.roundRect(x - pillW / 2, pillY - 11.5, pillW, 23, 7)
      ctx.fill()
      ctx.stroke()

      const typedStr = drop.text.slice(0, drop.typed)
      const nextChar = drop.text[drop.typed] ?? ''
      const restStr = drop.text.slice(drop.typed + 1)
      const startX = x - totalW / 2

      ctx.fillStyle = drop.isSunbeam ? '#fde047' : '#38bdf8'
      ctx.fillText(typedStr, startX, pillY + 0.5)
      const nextX = startX + ctx.measureText(typedStr).width
      ctx.fillStyle = isDanger ? '#fda4af' : '#ffffff'
      ctx.fillText(nextChar, nextX, pillY + 0.5)
      ctx.fillStyle = isLocked ? '#e2e8f0' : isDanger ? '#fca5a5' : '#94a3b8'
      ctx.fillText(restStr, nextX + ctx.measureText(nextChar).width, pillY + 0.5)
    }

    // Splash & vapor particles
    for (const p of particlesRef.current) {
      const alpha = Math.max(0, p.life / p.maxLife)
      ctx.fillStyle = p.color
      ctx.globalAlpha = p.vapor ? alpha * 0.65 : alpha
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.vapor ? p.size * (1.5 - alpha * 0.5) : p.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Floating score popups
    ctx.font = '700 13px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    for (const pop of popupsRef.current) {
      ctx.fillStyle = pop.color
      ctx.globalAlpha = Math.max(0, pop.life * 1.4)
      ctx.fillText(pop.text, pop.x, pop.y)
    }
    ctx.globalAlpha = 1
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'raindrops',
    initialLives: 4,
    onReset: () => {
      dropsRef.current = []
      particlesRef.current = []
      ripplesRef.current = []
      popupsRef.current = []
      lockedRef.current = null
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      floodDisplayRef.current = 0
      lightningRef.current = 0
      sunburstRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      spawnDrop(actions)
      spawnTimerRef.current = 0.9
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      const canvas = canvasRef.current
      const width = canvas ? canvas.getBoundingClientRect().width : 800
      const height = canvas ? canvas.getBoundingClientRect().height : 460

      const metrics = actions.getMetrics()
      const maxLives = 4
      const targetFlood = Math.min(
        1,
        Math.max(0, (maxLives - Math.min(maxLives, metrics.lives)) / maxLives)
      )
      floodDisplayRef.current += (targetFlood - floodDisplayRef.current) * Math.min(1, dt * 4.5)
      sunburstRef.current = Math.max(0, sunburstRef.current - dt * 1.4)

      if (lightningRef.current > 0) {
        lightningRef.current = Math.max(0, lightningRef.current - dt * 2.8)
      } else if (Math.random() < dt * 0.12) {
        lightningRef.current = 0.85
      }

      const waterY = getWaterY(height, floodDisplayRef.current)

      spawnTimerRef.current -= dt
      if (spawnTimerRef.current <= 0 || dropsRef.current.length === 0) {
        spawnDrop(actions)
        spawnTimerRef.current = Math.max(0.85, 2.2 - (metrics.level - 1) * 0.14)
      }

      const palette = readCanvasPalette()
      const survivors: Raindrop[] = []
      let missed = 0

      for (const drop of dropsRef.current) {
        drop.y += drop.speed * dt
        if (drop.y >= waterY - 8) {
          missed += 1
          const x = drop.xRatio * width
          ripplesRef.current.push({ x, y: waterY + 5, radius: 12, life: 1, danger: true })
          burstSplash(x, waterY, palette.error, 14, false)
          if (lockedRef.current === drop.id) lockedRef.current = null
        } else {
          survivors.push(drop)
        }
      }
      dropsRef.current = survivors

      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vy: p.vapor ? p.vy - 35 * dt : p.vy + 310 * dt,
          life: p.life - dt
        }))
        .filter((p) => p.life > 0)

      ripplesRef.current = ripplesRef.current
        .map((r) => ({ ...r, radius: r.radius + 95 * dt, life: r.life - dt * 1.35 }))
        .filter((r) => r.life > 0)

      popupsRef.current = popupsRef.current
        .map((pop) => ({ ...pop, y: pop.y - 44 * dt, life: pop.life - dt }))
        .filter((pop) => pop.life > 0)

      if (missed > 0) actions.loseLife(missed)
      drawFrame()
    },
    onKey: (char, actions) => {
      const active = dropsRef.current
      let target =
        lockedRef.current !== null ? active.find((d) => d.id === lockedRef.current) : undefined

      if (!target) {
        target = active.filter((d) => d.text[0] === char).sort((a, b) => b.y - a.y)[0]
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

      const canvas = canvasRef.current
      const width = canvas ? canvas.getBoundingClientRect().width : 800
      const palette = readCanvasPalette()
      const x = target.xRatio * width

      // Subtle mist puff on each correct keystroke
      burstSplash(x, target.y, target.isSunbeam ? '#fbbf24' : palette.accent, 3, true)

      if (target.typed >= target.text.length) {
        const burstColor = target.isSunbeam ? '#fbbf24' : palette.accent
        burstSplash(x, target.y, burstColor, target.isSunbeam ? 28 : 18, true)
        ripplesRef.current.push({ x, y: target.y, radius: 10, life: 0.9, danger: false })
        const heightBonus = target.y < 180 ? 20 : 12
        const sunBonus = target.isSunbeam ? 30 : 0
        const gained = actions.completeWord(target.text, heightBonus + sunBonus)

        if (target.isSunbeam) {
          sunburstRef.current = 1
          actions.gainLife(1, 'Sunburst · Flood Drained +1 Shield')
          popupsRef.current.push({
            x,
            y: target.y - 16,
            text: `SUNBURST +${gained}`,
            life: 1.0,
            color: '#fbbf24'
          })
        } else {
          popupsRef.current.push({
            x,
            y: target.y - 14,
            text: `+${gained}`,
            life: 0.8,
            color: palette.accent
          })
        }
        dropsRef.current = active.filter((d) => d.id !== target!.id)
        lockedRef.current = null
        if (dropsRef.current.length === 0) spawnDrop(actions)
      }
      drawFrame()
    }
  })

  useEffect(() => {
    drawFrame()
    const img = bgImgRef.current
    img?.addEventListener('load', drawFrame)
    window.addEventListener('resize', drawFrame)
    return () => {
      img?.removeEventListener('load', drawFrame)
      window.removeEventListener('resize', drawFrame)
    }
  }, [bgImgRef, drawFrame])

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Evaporate falling drops · clear Golden Sunbeam drops to trigger Sunburst and drain the flood basin"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
