/**
 * Alchemy Lab (id: 'anagram-burst') — Animated Fantasy Potion-Brewing Workshop on Canvas 2D.
 * Orbiting enchanted letter runes float above a bubbling copper cauldron in a
 * candlelit alchemist's workshop. Unscramble the reagent formula to launch each
 * rune straight into the cauldron, brewing glowing elixirs and Golden Potions!
 */

import { useCallback, useRef } from 'react'
import alchemyBgUrl from '../../../assets/images/alchemy_lab_bg_1797182597255.jpg'
import { fitCanvasToContainer, useGameEngine, type GameEngineActions } from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface FlyingRune {
  char: string
  x0: number
  y0: number
  x1: number
  y1: number
  progress: number
  color: string
}

interface CauldronBubble {
  x: number
  y: number
  vy: number
  r: number
  life: number
  maxLife: number
  color: string
}

interface BrewBanner {
  x: number
  y: number
  text: string
  life: number
  color: string
}

const POTION_THEMES = [
  { name: 'Emerald Elixir', liquid: '#10b981', glow: '#34d399' },
  { name: 'Sapphire Draught', liquid: '#0ea5e9', glow: '#38bdf8' },
  { name: 'Amethyst Tonic', liquid: '#a855f7', glow: '#c084fc' },
  { name: 'Phoenix Gold', liquid: '#f59e0b', glow: '#fde047' }
]

function scrambleWord(word: string, avoid?: string): string[] {
  const letters = word.split('')
  if (letters.length <= 2) return letters.reverse()

  for (let attempt = 0; attempt < 12; attempt += 1) {
    const copy = [...letters]
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    const joined = copy.join('')
    if (joined !== word && joined !== avoid) return copy
  }
  return [...letters.slice(1), letters[0]]
}

function computeBrewTime(wordLength: number, level: number): number {
  return Math.max(5.2, 10.6 - (level - 1) * 0.45) + Math.max(0, wordLength - 4) * 0.85
}

export default function AnagramBurstGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('anagram-burst')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(alchemyBgUrl)

  const wordRef = useRef('')
  const scrambledRef = useRef<string[]>([])
  const typedRef = useRef(0)
  const timeLeftRef = useRef(8)
  const timeTotalRef = useRef(8)
  const potionsBrewedRef = useRef(0)
  const cleanStreakRef = useRef(0)
  const missFlashRef = useRef(0)
  const splashFlashRef = useRef(0)
  const flyingRef = useRef<FlyingRune[]>([])
  const bubblesRef = useRef<CauldronBubble[]>([])
  const bannersRef = useRef<BrewBanner[]>([])
  const clockRef = useRef(0)

  const emitBubbles = useCallback((cx: number, cy: number, color: string, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const life = 0.55 + Math.random() * 0.65
      bubblesRef.current.push({
        x: cx + (Math.random() - 0.5) * 90,
        y: cy + (Math.random() - 0.5) * 10,
        vy: 42 + Math.random() * 88,
        r: 3 + Math.random() * 5.5,
        life,
        maxLife: life,
        color
      })
    }
  }, [])

  const loadFormula = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: Math.min(6, 4 + Math.floor(level / 3)),
      maxLength: Math.min(8, 5 + Math.floor(level / 2)),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computeBrewTime(next.length, level)

    wordRef.current = next
    scrambledRef.current = scrambleWord(next)
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration
  }, [])

  const getOrbPosition = (index: number, total: number, width: number, height: number, t: number) => {
    const cx = width / 2
    const spread = Math.min(width - 140, total * 68)
    const step = total > 1 ? spread / (total - 1) : 0
    const x = cx - spread / 2 + index * step
    const arch = Math.sin((index / Math.max(1, total - 1)) * Math.PI) * 34
    const y = height * 0.28 - arch + Math.sin(t * 3.1 + index * 1.3) * 6
    return { x, y }
  }

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = clockRef.current
    const cx = width / 2
    const cauldronY = height * 0.66
    const theme = POTION_THEMES[potionsBrewedRef.current % POTION_THEMES.length]
    const word = wordRef.current
    const scrambled = scrambledRef.current
    const typed = typedRef.current
    const ratio = timeLeftRef.current / Math.max(0.1, timeTotalRef.current)
    const showHint = ratio < 0.35

    ctx.clearRect(0, 0, width, height)

    // Candlelit Alchemist Workshop backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#271722',
      fallbackBottom: '#0f0a14',
      scrimTop: 0.25,
      scrimBottom: 0.56
    })

    // Radiant potion brew glow rising from cauldron
    const glowGrad = ctx.createRadialGradient(cx, cauldronY - 26, 12, cx, cauldronY - 30, 170)
    glowGrad.addColorStop(0, `${theme.glow}${splashFlashRef.current > 0.1 ? '66' : '38'}`)
    glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = glowGrad
    ctx.beginPath()
    ctx.arc(cx, cauldronY - 30, 170, 0, Math.PI * 2)
    ctx.fill()

    // Flickering hearth fire under cauldron
    for (let i = -2; i <= 2; i += 1) {
      const fx = cx + i * 16
      const fh = 18 + Math.sin(t * 14 + i * 2) * 7
      ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#facc15'
      ctx.beginPath()
      ctx.moveTo(fx - 9, cauldronY + 46)
      ctx.quadraticCurveTo(fx, cauldronY + 46 - fh, fx + 9, cauldronY + 46)
      ctx.closePath()
      ctx.fill()
    }

    // Cast-Iron / Copper Bubbling Cauldron
    ctx.save()
    ctx.translate(cx, cauldronY)
    // Iron body
    const potGrad = ctx.createRadialGradient(-22, -4, 10, 0, 12, 76)
    potGrad.addColorStop(0, '#475569')
    potGrad.addColorStop(0.55, '#1e293b')
    potGrad.addColorStop(1, '#090d16')
    ctx.fillStyle = potGrad
    ctx.beginPath()
    ctx.ellipse(0, 6, 68, 44, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#92400e'
    ctx.lineWidth = 2.6
    ctx.stroke()

    // Rim collar
    ctx.fillStyle = '#334155'
    ctx.strokeStyle = '#b45309'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(0, -24, 62, 16, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    // Simmering glowing potion liquid surface
    const liqGrad = ctx.createRadialGradient(-10, -26, 4, 0, -24, 54)
    liqGrad.addColorStop(0, '#ffffff')
    liqGrad.addColorStop(0.28, theme.glow)
    liqGrad.addColorStop(1, theme.liquid)
    ctx.fillStyle = liqGrad
    ctx.beginPath()
    ctx.ellipse(0, -24, 53, 11.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    // Rising cauldron bubbles & potion sparkles
    for (const b of bubblesRef.current) {
      const alpha = Math.max(0, b.life / b.maxLife)
      ctx.save()
      ctx.globalAlpha = alpha * 0.85
      ctx.strokeStyle = b.color
      ctx.fillStyle = `${b.color}40`
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }

    // Determine which scrambled rune orbs have already been thrown into the cauldron
    const consumed = new Set<number>()
    const typedPrefix = word.slice(0, typed)
    for (const ch of typedPrefix) {
      const idx = scrambled.findIndex((tile, i) => tile === ch && !consumed.has(i))
      if (idx !== -1) consumed.add(idx)
    }

    // Orbiting Glowing Ingredient Runes (top arc)
    for (let i = 0; i < scrambled.length; i += 1) {
      if (consumed.has(i)) continue
      const pos = getOrbPosition(i, scrambled.length, width, height, t)
      ctx.save()
      // Magical glow halo
      const orbGlow = ctx.createRadialGradient(pos.x, pos.y, 4, pos.x, pos.y, 32)
      orbGlow.addColorStop(0, `${theme.glow}55`)
      orbGlow.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = orbGlow
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 32, 0, Math.PI * 2)
      ctx.fill()

      // Crystal rune stone
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'
      ctx.strokeStyle = theme.glow
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 23, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      ctx.font = '800 21px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#f8fafc'
      ctx.fillText(scrambled[i].toUpperCase(), pos.x, pos.y + 1)
      ctx.restore()
    }

    // Flying runes arcing into the cauldron
    for (const fr of flyingRef.current) {
      const u = Math.min(1, fr.progress)
      const x = fr.x0 + (fr.x1 - fr.x0) * u
      const y = fr.y0 + (fr.y1 - fr.y0) * u - Math.sin(u * Math.PI) * 58
      const scale = 1 - u * 0.45
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(scale, scale)
      ctx.fillStyle = fr.color
      ctx.beginPath()
      ctx.arc(0, 0, 19, 0, Math.PI * 2)
      ctx.fill()
      ctx.font = '800 18px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#090d16'
      ctx.fillText(fr.char.toUpperCase(), 0, 1)
      ctx.restore()
    }

    // Bottom Formula Parchment / Rune Slots + Timer
    if (word) {
      const slotW = Math.min(46, Math.max(32, (width - 100) / word.length - 6))
      const gap = 7
      const totalW = word.length * slotW + (word.length - 1) * gap
      const sx = cx - totalW / 2
      const sy = height - 86

      for (let i = 0; i < word.length; i += 1) {
        const x = sx + i * (slotW + gap)
        const isDone = i < typed
        const isCur = i === typed
        ctx.fillStyle = isDone
          ? `${theme.liquid}44`
          : isCur && missFlashRef.current > 0.1
            ? 'rgba(239, 68, 68, 0.35)'
            : 'rgba(10, 14, 24, 0.9)'
        ctx.strokeStyle = isDone
          ? theme.glow
          : isCur && missFlashRef.current > 0.1
            ? '#ef4444'
            : isCur
              ? '#facc15'
              : 'rgba(148, 163, 184, 0.45)'
        ctx.lineWidth = isCur ? 2 : 1.3
        ctx.beginPath()
        ctx.roundRect(x, sy, slotW, 46, 9)
        ctx.fill()
        ctx.stroke()

        const label = isDone ? word[i].toUpperCase() : isCur && showHint ? word[i].toUpperCase() : ''
        if (label) {
          ctx.font = '800 22px "JetBrains Mono Variable", monospace'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = isDone ? theme.glow : '#fde047'
          ctx.fillText(label, x + slotW / 2, sy + 24)
        }
      }

      // Simmer countdown bar
      const barW = Math.min(340, totalW + 50)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
      ctx.beginPath()
      ctx.roundRect(cx - barW / 2, sy + 54, barW, 6, 3)
      ctx.fill()
      ctx.fillStyle = ratio < 0.3 ? '#ef4444' : theme.glow
      ctx.beginPath()
      ctx.roundRect(cx - barW / 2, sy + 54, barW * Math.max(0, ratio), 6, 3)
      ctx.fill()

      ctx.font = '600 10px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = showHint ? '#fde047' : '#cbd5e1'
      ctx.fillText(
        showHint
          ? `HINT REVEALED · ${timeLeftRef.current.toFixed(1)}s`
          : `BREWING ${theme.name.toUpperCase()} · SPACE TO SWIRL RUNES · ${timeLeftRef.current.toFixed(1)}s`,
        cx,
        sy + 72
      )
    }

    // Floating potion banners
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 16px "JetBrains Mono Variable", monospace'
    for (const b of bannersRef.current) {
      ctx.save()
      ctx.globalAlpha = Math.max(0, b.life * 1.4)
      ctx.fillStyle = b.color
      ctx.fillText(b.text, b.x, b.y)
      ctx.restore()
    }

    // Top Alchemy HUD
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 12px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(`ELIXIRS BREWED: ${potionsBrewedRef.current}`, 20, 16)
    ctx.font = '600 11px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = theme.glow
    ctx.fillText(`CURRENT: ${theme.name.toUpperCase()}`, 20, 34)

    // Top-right 5-pip Genius Brew Shield Streak
    ctx.textAlign = 'right'
    ctx.font = '700 10px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#fde047'
    ctx.fillText(`NO-HINT STREAK ${cleanStreakRef.current}×`, width - 20, 16)
    for (let i = 0; i < 5; i += 1) {
      const filled = i < cleanStreakRef.current % 5 || (cleanStreakRef.current > 0 && cleanStreakRef.current % 5 === 0)
      ctx.fillStyle = filled ? theme.glow : 'rgba(148, 163, 184, 0.35)'
      ctx.beginPath()
      ctx.roundRect(width - 20 - (5 - i) * 18, 34, 14, 5, 2.5)
      ctx.fill()
    }
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'anagram-burst',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      scrambledRef.current = []
      typedRef.current = 0
      potionsBrewedRef.current = 0
      cleanStreakRef.current = 0
      missFlashRef.current = 0
      splashFlashRef.current = 0
      flyingRef.current = []
      bubblesRef.current = []
      bannersRef.current = []
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      loadFormula(actions)
      drawFrame()
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      missFlashRef.current = Math.max(0, missFlashRef.current - dt * 4)
      splashFlashRef.current = Math.max(0, splashFlashRef.current - dt * 2.4)

      const rect = canvasRef.current?.getBoundingClientRect()
      const cx = (rect?.width ?? 820) / 2
      const cauldronY = (rect?.height ?? 480) * 0.66
      const theme = POTION_THEMES[potionsBrewedRef.current % POTION_THEMES.length]

      // Ambient simmering bubbles
      if (Math.random() < dt * 7) {
        emitBubbles(cx, cauldronY - 26, theme.glow, 1)
      }

      if (wordRef.current) {
        timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
        if (timeLeftRef.current <= 0) {
          cleanStreakRef.current = 0
          const ended = actions.loseLife(1)
          if (!ended) loadFormula(actions)
        }
      }

      flyingRef.current = flyingRef.current
        .map((fr) => ({ ...fr, progress: fr.progress + dt * 4.2 }))
        .filter((fr) => {
          if (fr.progress >= 1) {
            splashFlashRef.current = 0.7
            emitBubbles(cx, cauldronY - 24, fr.color, 6)
            return false
          }
          return true
        })

      bubblesRef.current = bubblesRef.current
        .map((b) => ({ ...b, y: b.y - b.vy * dt, life: b.life - dt }))
        .filter((b) => b.life > 0)

      bannersRef.current = bannersRef.current
        .map((b) => ({ ...b, y: b.y - 38 * dt, life: b.life - dt }))
        .filter((b) => b.life > 0)

      drawFrame()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char === ' ') {
        actions.playSfx('beat', 1)
        scrambledRef.current = scrambleWord(current, scrambledRef.current.join(''))
        drawFrame()
        return
      }

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        missFlashRef.current = 1
        drawFrame()
        return
      }

      actions.registerHit()
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 480
      const theme = POTION_THEMES[potionsBrewedRef.current % POTION_THEMES.length]

      // Find the matching floating rune and launch it into the cauldron!
      const consumed = new Set<number>()
      for (const ch of current.slice(0, typedRef.current)) {
        const idx = scrambledRef.current.findIndex((tile, i) => tile === ch && !consumed.has(i))
        if (idx !== -1) consumed.add(idx)
      }
      const matchIdx = scrambledRef.current.findIndex((tile, i) => tile === char && !consumed.has(i))
      if (matchIdx !== -1) {
        const from = getOrbPosition(matchIdx, scrambledRef.current.length, width, height, clockRef.current)
        flyingRef.current.push({
          char,
          x0: from.x,
          y0: from.y,
          x1: width / 2,
          y1: height * 0.66 - 24,
          progress: 0,
          color: theme.glow
        })
      }

      typedRef.current += 1

      if (typedRef.current >= current.length) {
        const ratio = timeLeftRef.current / Math.max(0.1, timeTotalRef.current)
        const noHintBonus = ratio >= 0.35 ? 15 : 0
        const gained = actions.completeWord(current, Math.round(22 + ratio * 25 + noHintBonus))
        potionsBrewedRef.current += 1
        splashFlashRef.current = 1
        emitBubbles(width / 2, height * 0.66 - 26, theme.glow, 22)

        bannersRef.current.push({
          x: width / 2,
          y: height * 0.5,
          text: `${theme.name.toUpperCase()} BREWED! +${gained}`,
          life: 1.1,
          color: theme.glow
        })

        if (ratio >= 0.35) {
          cleanStreakRef.current += 1
          if (cleanStreakRef.current % 5 === 0) {
            actions.gainLife(1, `${cleanStreakRef.current}× Master Alchemist · +1 Shield`)
          }
        } else {
          cleanStreakRef.current = 0
        }

        loadFormula(actions)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Unscramble floating runes to brew glowing potions · Space swirls runes · 5× no-hint brews restore +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
