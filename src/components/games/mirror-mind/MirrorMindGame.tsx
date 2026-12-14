/**
 * Laser Prism — Full Canvas 2D Celestial Crystal Observatory.
 * A golden sunbeam strikes a rotating crystal prism, refracting each word in
 * reverse across a celestial mirror monolith. Read right-to-left and fire
 * forward laser locks into the crystal sockets below before optical lock fades.
 */

import { useCallback, useEffect, useRef } from 'react'
import {
  fitCanvasToContainer,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Star {
  x: number
  y: number
  r: number
  phase: number
  speed: number
}

interface Spark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
}

interface LaserBeam {
  x1: number
  y1: number
  x2: number
  y2: number
  color: string
  life: number
  maxLife: number
}

interface FloatText {
  x: number
  y: number
  vy: number
  text: string
  color: string
  life: number
  maxLife: number
}

const PRISM_SPECTRUM = ['#f43f5e', '#f59e0b', '#facc15', '#34d399', '#38bdf8', '#a855f7']

function computeMirrorTime(wordLength: number, level: number): number {
  return Math.max(3.6, 7.2 - (level - 1) * 0.34) + Math.max(0, wordLength - 4) * 0.48
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

export default function MirrorMindGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('mirror-mind')
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const timeLeftRef = useRef(6)
  const timeTotalRef = useRef(6)
  const clarityStreakRef = useRef(0)
  const timeRef = useRef(0)
  const prismAngleRef = useRef(0)
  const prismPulseRef = useRef(0)
  const burstFlashRef = useRef(0)
  const missFlashRef = useRef(0)
  const shakeRef = useRef(0)
  const decodedCountRef = useRef(0)

  const starsRef = useRef<Star[]>(
    Array.from({ length: 68 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.72,
      r: 0.7 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      speed: 0.9 + Math.random() * 1.8
    }))
  )
  const sparksRef = useRef<Spark[]>([])
  const beamsRef = useRef<LaserBeam[]>([])
  const floatsRef = useRef<FloatText[]>([])

  const spawnSparks = useCallback((x: number, y: number, color: string, count = 14) => {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45
      const speed = 55 + Math.random() * 170
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 1.8 + Math.random() * 2.8,
        color
      })
    }
  }, [])

  const getLayout = useCallback((width: number, height: number, wordLen: number) => {
    const cx = width * 0.5
    const prismX = cx
    const prismY = height * 0.49
    const emitterX = Math.max(46, width * 0.11)
    const emitterY = prismY + 12

    const len = Math.max(1, wordLen)
    const tileW = Math.min(48, Math.max(32, (width - 80) / Math.max(len, 6) - 8))
    const tileH = Math.min(54, Math.max(40, height * 0.12))
    const gap = Math.min(10, Math.max(5, tileW * 0.18))
    const totalW = len * tileW + (len - 1) * gap
    const startX = cx - totalW / 2

    const mirrorY = Math.max(66, height * 0.18)
    const outputY = Math.min(height - 96, height * 0.73)

    return { cx, prismX, prismY, emitterX, emitterY, tileW, tileH, gap, startX, mirrorY, outputY }
  }, [])

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = timeRef.current
    const word = wordRef.current
    const typed = typedRef.current
    const ratio = timeLeftRef.current / Math.max(0.1, timeTotalRef.current)
    const layout = getLayout(width, height, word.length || 6)

    ctx.save()
    if (shakeRef.current > 0) {
      const mag = shakeRef.current * 8
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag)
    }

    // Deep celestial observatory sky gradient
    const bgGrad = ctx.createRadialGradient(
      layout.prismX,
      layout.prismY,
      20,
      layout.prismX,
      layout.prismY,
      Math.max(width, height) * 0.78
    )
    bgGrad.addColorStop(0, '#172554')
    bgGrad.addColorStop(0.45, '#0b122b')
    bgGrad.addColorStop(1, '#040714')
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, width, height)

    // Twinkling starfield inside observatory dome
    for (const s of starsRef.current) {
      const alpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase))
      ctx.fillStyle = `rgba(224, 242, 254, ${alpha})`
      ctx.beginPath()
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2)
      ctx.fill()
    }

    // Rotating celestial brass astrolabe rings behind the prism
    const astroR = Math.min(width, height) * 0.36
    ctx.save()
    ctx.translate(layout.prismX, layout.prismY)

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.14)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(0, 0, astroR, 0, Math.PI * 2)
    ctx.stroke()

    ctx.save()
    ctx.rotate(t * 0.12)
    ctx.setLineDash([8, 12])
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)'
    ctx.beginPath()
    ctx.arc(0, 0, astroR * 0.84, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    // Compass ticks
    for (let i = 0; i < 12; i += 1) {
      const a = (Math.PI * 2 * i) / 12
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(251, 191, 36, 0.34)' : 'rgba(148, 163, 184, 0.18)'
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * astroR * 0.92, Math.sin(a) * astroR * 0.92)
      ctx.lineTo(Math.cos(a) * astroR, Math.sin(a) * astroR)
      ctx.stroke()
    }
    ctx.restore()

    ctx.save()
    ctx.rotate(-t * 0.18)
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.18)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(0, 0, astroR * 0.62, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    ctx.restore()

    // Stone observatory side arches
    ctx.fillStyle = 'rgba(10, 15, 32, 0.72)'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(width * 0.08, 0)
    ctx.quadraticCurveTo(width * 0.03, height * 0.5, width * 0.09, height)
    ctx.lineTo(0, height)
    ctx.closePath()
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(width, 0)
    ctx.lineTo(width * 0.92, 0)
    ctx.quadraticCurveTo(width * 0.97, height * 0.5, width * 0.91, height)
    ctx.lineTo(width, height)
    ctx.closePath()
    ctx.fill()

    // Ornate brass sunbeam emitter on the left
    ctx.save()
    ctx.translate(layout.emitterX, layout.emitterY)
    const emitGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, 38)
    emitGlow.addColorStop(0, 'rgba(254, 240, 138, 0.85)')
    emitGlow.addColorStop(0.5, 'rgba(251, 191, 36, 0.25)')
    emitGlow.addColorStop(1, 'rgba(251, 191, 36, 0)')
    ctx.fillStyle = emitGlow
    ctx.beginPath()
    ctx.arc(0, 0, 38, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#92400e'
    ctx.strokeStyle = '#fbbf24'
    ctx.lineWidth = 2
    drawRoundedRect(ctx, -20, -14, 30, 28, 7)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fef08a'
    ctx.beginPath()
    ctx.arc(10, 0, 7, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Incoming golden-white laser beam from emitter to prism
    ctx.save()
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.28)'
    ctx.lineWidth = 12 + prismPulseRef.current * 8
    ctx.beginPath()
    ctx.moveTo(layout.emitterX + 12, layout.emitterY)
    ctx.lineTo(layout.prismX - 18, layout.prismY)
    ctx.stroke()

    ctx.strokeStyle = '#fef9c3'
    ctx.lineWidth = 3.2
    ctx.beginPath()
    ctx.moveTo(layout.emitterX + 12, layout.emitterY)
    ctx.lineTo(layout.prismX - 18, layout.prismY)
    ctx.stroke()
    ctx.restore()

    // Refracted prismatic rainbow fan shooting right & upward to the mirror monolith
    ctx.save()
    for (let i = 0; i < PRISM_SPECTRUM.length; i += 1) {
      const spread = (i - (PRISM_SPECTRUM.length - 1) / 2) * 0.085
      const endX = width - 24
      const endY = layout.prismY - 34 + Math.sin(spread) * width * 0.42
      ctx.strokeStyle = PRISM_SPECTRUM[i]
      ctx.globalAlpha = 0.22 + prismPulseRef.current * 0.22
      ctx.lineWidth = 7
      ctx.beginPath()
      ctx.moveTo(layout.prismX + 14, layout.prismY)
      ctx.lineTo(endX, endY)
      ctx.stroke()
    }
    ctx.restore()

    // Central floating faceted Crystal Prism
    const prismSize = Math.min(44, Math.max(32, height * 0.095))
    const bob = Math.sin(t * 2.3) * 4
    ctx.save()
    ctx.translate(layout.prismX, layout.prismY + bob)

    const coreHalo = ctx.createRadialGradient(0, 0, 4, 0, 0, prismSize * 2.1)
    coreHalo.addColorStop(
      0,
      missFlashRef.current > 0
        ? `rgba(244, 63, 94, ${0.45 + missFlashRef.current * 0.4})`
        : `rgba(56, 189, 248, ${0.32 + prismPulseRef.current * 0.35 + burstFlashRef.current * 0.4})`
    )
    coreHalo.addColorStop(1, 'rgba(56, 189, 248, 0)')
    ctx.fillStyle = coreHalo
    ctx.beginPath()
    ctx.arc(0, 0, prismSize * 2.1, 0, Math.PI * 2)
    ctx.fill()

    // Outer crystal triangle
    ctx.rotate(Math.sin(prismAngleRef.current) * 0.09)
    const pGrad = ctx.createLinearGradient(-prismSize, -prismSize, prismSize, prismSize)
    pGrad.addColorStop(0, 'rgba(224, 242, 254, 0.88)')
    pGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)')
    pGrad.addColorStop(1, 'rgba(168, 85, 247, 0.65)')
    ctx.fillStyle = pGrad
    ctx.strokeStyle = missFlashRef.current > 0 ? '#fb7185' : '#e0f2fe'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(0, -prismSize)
    ctx.lineTo(prismSize * 0.96, prismSize * 0.75)
    ctx.lineTo(-prismSize * 0.96, prismSize * 0.75)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Inner prism facet lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(0, -prismSize)
    ctx.lineTo(0, prismSize * 0.25)
    ctx.lineTo(prismSize * 0.96, prismSize * 0.75)
    ctx.moveTo(0, prismSize * 0.25)
    ctx.lineTo(-prismSize * 0.96, prismSize * 0.75)
    ctx.stroke()
    ctx.restore()

    // Active laser beams fired from prism to decoded sockets
    for (const beam of beamsRef.current) {
      const alpha = Math.max(0, beam.life / beam.maxLife)
      ctx.save()
      ctx.lineCap = 'round'
      ctx.strokeStyle = beam.color
      ctx.globalAlpha = alpha * 0.45
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.moveTo(beam.x1, beam.y1)
      ctx.lineTo(beam.x2, beam.y2)
      ctx.stroke()

      ctx.strokeStyle = '#ffffff'
      ctx.globalAlpha = alpha
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(beam.x1, beam.y1)
      ctx.lineTo(beam.x2, beam.y2)
      ctx.stroke()
      ctx.restore()
    }

    // Upper Mirrored Rune Monolith (displays reversed word right-to-left)
    if (word) {
      const reversed = word.split('').reverse()
      const panelPadX = 22
      const panelW = word.length * layout.tileW + (word.length - 1) * layout.gap + panelPadX * 2
      const panelH = layout.tileH + 34
      const panelX = layout.cx - panelW / 2
      const panelY = layout.mirrorY - 12

      // Frosted mirror housing
      ctx.save()
      ctx.fillStyle = missFlashRef.current > 0 ? 'rgba(127, 29, 29, 0.55)' : 'rgba(15, 23, 42, 0.78)'
      ctx.strokeStyle = missFlashRef.current > 0 ? '#fb7185' : 'rgba(125, 211, 252, 0.48)'
      ctx.lineWidth = 1.8
      drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 16)
      ctx.fill()
      ctx.stroke()

      // Mirror label
      ctx.fillStyle = '#7dd3fc'
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('MIRROR REFLECTION  ←  READ RIGHT TO LEFT', layout.cx, panelY + 13)

      // Reversed rune tiles
      for (let revIdx = 0; revIdx < reversed.length; revIdx += 1) {
        const normalIdx = word.length - 1 - revIdx
        const isDone = normalIdx < typed
        const isNext = normalIdx === typed
        const tx = layout.startX + revIdx * (layout.tileW + layout.gap)
        const ty = panelY + 24

        // Guide beam from next mirrored tile to prism
        if (isNext) {
          ctx.save()
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)'
          ctx.setLineDash([4, 5])
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(tx + layout.tileW / 2, ty + layout.tileH)
          ctx.lineTo(layout.prismX, layout.prismY - prismSize * 0.7)
          ctx.stroke()
          ctx.restore()
        }

        ctx.fillStyle = isDone
          ? 'rgba(56, 189, 248, 0.14)'
          : isNext
            ? 'rgba(14, 165, 233, 0.28)'
            : 'rgba(30, 41, 59, 0.75)'
        ctx.strokeStyle = isDone
          ? 'rgba(56, 189, 248, 0.35)'
          : isNext
            ? '#38bdf8'
            : 'rgba(148, 163, 184, 0.28)'
        ctx.lineWidth = isNext ? 2.2 : 1.2
        drawRoundedRect(ctx, tx, ty, layout.tileW, layout.tileH, 10)
        ctx.fill()
        ctx.stroke()

        ctx.fillStyle = isDone ? 'rgba(125, 211, 252, 0.45)' : isNext ? '#ffffff' : '#cbd5e1'
        ctx.font = `700 ${Math.round(layout.tileH * 0.52)}px ui-monospace, SFMono-Regular, Menlo, monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(reversed[revIdx], tx + layout.tileW / 2, ty + layout.tileH / 2 + 1)
      }
      ctx.restore()

      // Lower Decoded Forward Crystal Sockets
      ctx.save()
      ctx.fillStyle = '#94a3b8'
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.fillText('DECODE FORWARD  →', layout.cx, layout.outputY - 14)

      for (let idx = 0; idx < word.length; idx += 1) {
        const isDone = idx < typed
        const isCurrent = idx === typed
        const sx = layout.startX + idx * (layout.tileW + layout.gap)
        const sy = layout.outputY
        const color = PRISM_SPECTRUM[idx % PRISM_SPECTRUM.length]

        ctx.fillStyle = isDone
          ? 'rgba(15, 23, 42, 0.92)'
          : isCurrent
            ? 'rgba(30, 41, 59, 0.85)'
            : 'rgba(15, 23, 42, 0.55)'
        ctx.strokeStyle = isDone ? color : isCurrent ? '#38bdf8' : 'rgba(148, 163, 184, 0.25)'
        ctx.lineWidth = isDone || isCurrent ? 2.2 : 1.2
        drawRoundedRect(ctx, sx, sy, layout.tileW, layout.tileH, 10)
        ctx.fill()
        ctx.stroke()

        if (isDone) {
          ctx.fillStyle = color
          ctx.font = `700 ${Math.round(layout.tileH * 0.52)}px ui-monospace, SFMono-Regular, Menlo, monospace`
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillText(word[idx], sx + layout.tileW / 2, sy + layout.tileH / 2 + 1)
        } else if (isCurrent) {
          const pulse = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 7))
          ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`
          ctx.fillRect(sx + layout.tileW * 0.28, sy + layout.tileH - 9, layout.tileW * 0.44, 3)
        }
      }
      ctx.restore()
    }

    // Sparks
    for (const sp of sparksRef.current) {
      const alpha = Math.max(0, sp.life / sp.maxLife)
      ctx.globalAlpha = alpha
      ctx.fillStyle = sp.color
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Floating callouts
    for (const fl of floatsRef.current) {
      const alpha = Math.max(0, fl.life / fl.maxLife)
      ctx.globalAlpha = alpha
      ctx.fillStyle = fl.color
      ctx.font = '700 15px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.textAlign = 'center'
      ctx.fillText(fl.text, fl.x, fl.y)
    }
    ctx.globalAlpha = 1

    // Top-left & Top-right compact canvas HUD
    ctx.save()
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)'
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)'
    ctx.lineWidth = 1
    drawRoundedRect(ctx, 16, 14, 178, 30, 8)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#e2e8f0'
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(`CLARITY ${clarityStreakRef.current}×`, 28, 29)

    // 5 clarity charge dots
    const streakMod =
      clarityStreakRef.current > 0 && clarityStreakRef.current % 5 === 0
        ? 5
        : clarityStreakRef.current % 5
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i < streakMod ? '#38bdf8' : 'rgba(148, 163, 184, 0.3)'
      ctx.beginPath()
      ctx.arc(122 + i * 13, 29, 3.6, 0, Math.PI * 2)
      ctx.fill()
    }

    // Bottom optical lock timer bar
    const barW = Math.min(360, width - 48)
    const barX = layout.cx - barW / 2
    const barY = height - 24
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)'
    drawRoundedRect(ctx, barX, barY, barW, 8, 4)
    ctx.fill()

    const fillW = Math.max(0, Math.min(1, ratio)) * barW
    const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY)
    if (ratio < 0.3) {
      barGrad.addColorStop(0, '#f43f5e')
      barGrad.addColorStop(1, '#fb7185')
    } else {
      barGrad.addColorStop(0, '#38bdf8')
      barGrad.addColorStop(0.5, '#a855f7')
      barGrad.addColorStop(1, '#facc15')
    }
    ctx.fillStyle = barGrad
    drawRoundedRect(ctx, barX, barY, fillW, 8, 4)
    ctx.fill()

    ctx.fillStyle = ratio < 0.3 ? '#fda4af' : '#94a3b8'
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'right'
    ctx.fillText(`${timeLeftRef.current.toFixed(1)}s`, barX + barW, barY - 7)
    ctx.textAlign = 'left'
    ctx.fillText(`PRISMS ALIGNED: ${decodedCountRef.current}`, barX, barY - 7)
    ctx.restore()

    // Radiant supernova flash when a full word locks in
    if (burstFlashRef.current > 0) {
      ctx.fillStyle = `rgba(186, 230, 253, ${burstFlashRef.current * 0.2})`
      ctx.fillRect(0, 0, width, height)
    }

    ctx.restore()
  }, [getLayout])

  const loadWord = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(9, 5 + Math.floor(level / 2)),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computeMirrorTime(next.length, level)

    wordRef.current = next
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration
  }, [])

  const engine = useGameEngine({
    gameId: 'mirror-mind',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      clarityStreakRef.current = 0
      decodedCountRef.current = 0
      prismPulseRef.current = 0
      burstFlashRef.current = 0
      missFlashRef.current = 0
      shakeRef.current = 0
      sparksRef.current = []
      beamsRef.current = []
      floatsRef.current = []
      drawScene()
    },
    onStart: (actions) => {
      loadWord(actions)
      drawScene()
    },
    onTick: (dt, actions) => {
      timeRef.current += dt
      prismAngleRef.current += dt * 1.4
      prismPulseRef.current = Math.max(0, prismPulseRef.current - dt * 3.2)
      burstFlashRef.current = Math.max(0, burstFlashRef.current - dt * 2.4)
      missFlashRef.current = Math.max(0, missFlashRef.current - dt * 3.8)
      shakeRef.current = Math.max(0, shakeRef.current - dt * 4.5)

      for (const sp of sparksRef.current) {
        sp.x += sp.vx * dt
        sp.y += sp.vy * dt
        sp.vx *= 0.95
        sp.vy *= 0.95
        sp.life -= dt
      }
      sparksRef.current = sparksRef.current.filter((sp) => sp.life > 0)

      for (const b of beamsRef.current) {
        b.life -= dt
      }
      beamsRef.current = beamsRef.current.filter((b) => b.life > 0)

      for (const fl of floatsRef.current) {
        fl.y += fl.vy * dt
        fl.life -= dt
      }
      floatsRef.current = floatsRef.current.filter((fl) => fl.life > 0)

      if (wordRef.current) {
        timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
        if (timeLeftRef.current <= 0) {
          clarityStreakRef.current = 0
          missFlashRef.current = 1
          shakeRef.current = 0.85
          const ended = actions.loseLife(1)
          if (!ended) loadWord(actions)
        }
      }

      drawScene()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      const canvas = canvasRef.current
      const width = canvas?.clientWidth || 720
      const height = canvas?.clientHeight || 460
      const layout = getLayout(width, height, current.length)

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        clarityStreakRef.current = 0
        missFlashRef.current = 1
        shakeRef.current = 0.65
        spawnSparks(layout.prismX, layout.prismY, '#fb7185', 10)
        drawScene()
        return
      }

      actions.registerHit()
      const idx = typedRef.current
      const nextTyped = idx + 1
      typedRef.current = nextTyped
      prismPulseRef.current = 1

      const targetX = layout.startX + idx * (layout.tileW + layout.gap) + layout.tileW / 2
      const targetY = layout.outputY + layout.tileH / 2
      const color = PRISM_SPECTRUM[idx % PRISM_SPECTRUM.length]

      beamsRef.current.push({
        x1: layout.prismX,
        y1: layout.prismY,
        x2: targetX,
        y2: targetY,
        color,
        life: 0.28,
        maxLife: 0.28
      })
      spawnSparks(targetX, targetY, color, 10)

      if (nextTyped >= current.length) {
        const ratio = timeLeftRef.current / Math.max(0.1, timeTotalRef.current)
        const isFastClarity = ratio >= 0.5
        const clarityBonus = isFastClarity ? 10 : 0
        const gained = actions.completeWord(current, Math.round(15 + ratio * 25 + clarityBonus))
        decodedCountRef.current += 1
        burstFlashRef.current = 1

        for (let i = 0; i < PRISM_SPECTRUM.length; i += 1) {
          spawnSparks(layout.prismX, layout.prismY, PRISM_SPECTRUM[i], 6)
        }

        if (isFastClarity) {
          clarityStreakRef.current += 1
          if (clarityStreakRef.current % 5 === 0) {
            actions.gainLife(1, `${clarityStreakRef.current}× Prismatic Clarity · +1 Shield`)
          }
        } else {
          clarityStreakRef.current = 0
        }

        floatsRef.current.push({
          x: layout.prismX,
          y: layout.prismY - 36,
          vy: -42,
          text: isFastClarity ? `CLARITY +${gained}` : `+${gained}`,
          color: isFastClarity ? '#38bdf8' : '#fef08a',
          life: 0.95,
          maxLife: 0.95
        })

        loadWord(actions)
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
      footerHint="Read the mirrored rune right-to-left and type forward · 5× fast clean decodes (>50% time) restore +1 shield"
    >
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />
      </div>
    </GameShell>
  )
}
