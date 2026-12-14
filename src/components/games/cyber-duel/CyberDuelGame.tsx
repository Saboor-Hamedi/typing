/**
 * Shadow Strike — Animated Canvas 2D martial-arts dojo duel.
 * Uses the shared realistic `drawMartialArtistRig`, `CanvasFxSystem`
 * (directional camera recoil, hit-stop freeze frames, crescent blade arcs,
 * sparks, and floating damage tags), and unified `drawWordPlaque`.
 */

import { useCallback, useEffect, useRef } from 'react'
import dojoBgUrl from '../../../assets/images/shadow_strike_dojo_1797214366413.jpg'
import {
  CanvasFxSystem,
  drawMartialArtistRig,
  drawWordPlaque,
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

const OPPONENTS = ['Kuro', 'Vex', 'Ronin', 'Kaze', 'Titan', 'Shogun']
const DOJO_PETALS = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 59 + 11) % 100,
  y: (i * 37 + 7) % 75,
  spdX: -18 - (i % 4) * 9,
  spdY: 14 + (i % 3) * 8,
  size: 2 + (i % 3)
}))

export default function CyberDuelGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('cyber-duel')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(dojoBgUrl)
  const fxRef = useRef(new CanvasFxSystem())

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const isParryRef = useRef(false)
  const attackTimerRef = useRef(4.5)
  const attackMaxRef = useRef(4.5)

  const roundRef = useRef(1)
  const enemyHpRef = useRef(100)
  const enemyMaxHpRef = useRef(100)
  const chiRef = useRef(0)
  const playerAnimRef = useRef(0)
  const enemyAnimRef = useRef(0)
  const enemyHitRef = useRef(0)
  const playerHitRef = useRef(0)
  const bannerRef = useRef('')
  const clockRef = useRef(0)

  const loadPrompt = useCallback((actions: GameEngineActions, parry: boolean) => {
    const round = roundRef.current
    const next = actions.nextWord({
      minLength: parry ? 3 : 4,
      maxLength: parry ? 6 : Math.min(10, 5 + round),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = parry
      ? Math.max(2.0, 3.6 - (round - 1) * 0.18)
      : Math.max(2.8, 5.2 - (round - 1) * 0.2)
    wordRef.current = next
    typedRef.current = 0
    isParryRef.current = parry
    attackTimerRef.current = duration
    attackMaxRef.current = duration
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const floorY = height * 0.8
    const t = clockRef.current
    const fx = fxRef.current

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    fx.applyCamera(ctx)

    // Painted moonlit Japanese mountain shrine & torii dojo backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#070716',
      fallbackBottom: '#2d0d22',
      scrimTop: 0.2,
      scrimBottom: 0.36
    })

    // Subtle animated lantern amber flicker halos on both sides of the courtyard
    for (const lx of [width * 0.14, width * 0.86]) {
      const flicker = 0.72 + 0.28 * Math.sin(t * 6.5 + lx)
      const lGlow = ctx.createRadialGradient(lx, floorY - 54, 4, lx, floorY - 54, 68)
      lGlow.addColorStop(0, `rgba(251, 191, 36, ${0.28 * flicker})`)
      lGlow.addColorStop(1, 'rgba(251, 191, 36, 0)')
      ctx.fillStyle = lGlow
      ctx.beginPath()
      ctx.arc(lx, floorY - 54, 68, 0, Math.PI * 2)
      ctx.fill()
    }

    // Dark-lacquer timber dojo deck with subtle moonlight sheen & perspective joints
    const deckGrad = ctx.createLinearGradient(0, floorY, 0, height)
    deckGrad.addColorStop(0, 'rgba(15, 13, 24, 0.92)')
    deckGrad.addColorStop(1, 'rgba(6, 7, 14, 0.98)')
    ctx.fillStyle = deckGrad
    ctx.fillRect(-16, floorY, width + 32, height - floorY + 24)
    ctx.strokeStyle = palette.accent
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, floorY)
    ctx.lineTo(width, floorY)
    ctx.stroke()
    ctx.globalAlpha = 1

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'
    ctx.lineWidth = 1
    for (let i = -4; i <= 4; i += 1) {
      ctx.beginPath()
      ctx.moveTo(width / 2 + i * 75, floorY)
      ctx.lineTo(width / 2 + i * 135, height)
      ctx.stroke()
    }

    // Warm drifting paper-lantern bokeh glow along upper dojo eaves
    for (let i = 0; i < 4; i += 1) {
      const lx = width * (0.14 + i * 0.24)
      const ly = height * 0.12 + Math.sin(t * 1.4 + i) * 4
      const lanternGrad = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26)
      lanternGrad.addColorStop(0, 'rgba(251, 191, 36, 0.32)')
      lanternGrad.addColorStop(1, 'rgba(251, 191, 36, 0)')
      ctx.fillStyle = lanternGrad
      ctx.beginPath()
      ctx.arc(lx, ly, 26, 0, Math.PI * 2)
      ctx.fill()
    }

    // Drifting moonlit sakura petals
    for (const p of DOJO_PETALS) {
      const px = ((p.x / 100) * width + t * p.spdX + width * 10) % width
      const py = ((p.y / 100) * floorY + t * p.spdY) % floorY
      ctx.fillStyle = '#fda4af'
      ctx.globalAlpha = 0.42
      ctx.beginPath()
      ctx.ellipse(px, py, p.size * 1.5, p.size * 0.7, t + p.x, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Electric Golden Dragon Chi Ring when finisher is charged
    if (chiRef.current >= 100) {
      ctx.save()
      const px = width * 0.33
      const py = floorY - 40
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.62)'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.ellipse(px, floorY + 2, 42 + Math.sin(t * 9) * 4, 11, 0, 0, Math.PI * 2)
      ctx.stroke()
      for (let i = 0; i < 6; i += 1) {
        const a = t * 4.5 + (Math.PI * 2 * i) / 6
        const wx = px + Math.cos(a) * 32
        const wy = py - ((t * 48 + i * 16) % 58)
        ctx.fillStyle = '#fde047'
        ctx.globalAlpha = 0.65
        ctx.beginPath()
        ctx.arc(wx, wy, 2.2, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // Ground contact shadows & subtle chi aura beneath both martial artists
    for (const [fxPos, rimColor] of [
      [width * 0.33, chiRef.current >= 100 ? '#facc15' : palette.accent],
      [width * 0.67, palette.error]
    ] as const) {
      ctx.save()
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
      ctx.beginPath()
      ctx.ellipse(fxPos, floorY + 4, 34, 8, 0, 0, Math.PI * 2)
      ctx.fill()
      const aura = ctx.createRadialGradient(fxPos, floorY - 38, 6, fxPos, floorY - 38, 62)
      aura.addColorStop(0, `${rimColor}22`)
      aura.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = aura
      ctx.beginPath()
      ctx.arc(fxPos, floorY - 38, 62, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // Realistic Multi-Joint Human Martial Artists
    drawMartialArtistRig(ctx, {
      x: width * 0.33,
      floorY,
      facing: 1,
      primaryColor: palette.accent,
      giColor: '#1e293b',
      trimColor: palette.accent,
      strike: playerAnimRef.current,
      recoil: playerHitRef.current,
      clock: t
    })
    drawMartialArtistRig(ctx, {
      x: width * 0.67,
      floorY,
      facing: -1,
      primaryColor: palette.error,
      giColor: '#271722',
      trimColor: '#fb7185',
      strike: enemyAnimRef.current,
      recoil: enemyHitRef.current,
      clock: t
    })

    // Shared FX layer (slashes, shockwave rings, sparks, damage popups)
    fx.render(ctx, t)
    ctx.restore()

    // Crisp HUD bars (unshaken)
    const oppName = OPPONENTS[(roundRef.current - 1) % OPPONENTS.length]
    const barW = Math.min(260, width * 0.34)
    const bx = width - barW - 24
    ctx.font = '700 11px "Inter Variable", sans-serif'
    ctx.textAlign = 'right'
    ctx.fillStyle = palette.error
    ctx.fillText(`RIVAL · ${oppName.toUpperCase()} (RD ${roundRef.current})`, width - 24, 24)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(bx, 32, barW, 10, 5)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = palette.error
    ctx.beginPath()
    ctx.roundRect(
      bx + 1,
      33,
      Math.max(0, (barW - 2) * (enemyHpRef.current / enemyMaxHpRef.current)),
      8,
      4
    )
    ctx.fill()

    const chiReady = chiRef.current >= 100
    ctx.textAlign = 'left'
    ctx.fillStyle = chiReady ? '#facc15' : '#f8fafc'
    ctx.fillText(chiReady ? 'YOU · DRAGON FINISHER READY!' : 'YOU · SHADOW STRIKER', 24, 24)

    const chiW = Math.min(180, width * 0.24)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
    ctx.strokeStyle = chiReady ? 'rgba(250, 204, 21, 0.7)' : 'rgba(148, 163, 184, 0.35)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(24, 32, chiW, 9, 4.5)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = chiReady ? '#facc15' : palette.accent
    ctx.beginPath()
    ctx.roundRect(25, 33, Math.max(0, (chiW - 2) * Math.min(1, chiRef.current / 100)), 7, 3.5)
    ctx.fill()

    if (bannerRef.current) {
      ctx.font = '700 11px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = chiReady ? '#facc15' : isParryRef.current ? palette.error : palette.accent
      ctx.fillText(bannerRef.current, 24, 54)
    }

    // Unified combat prompt plaque
    const word = wordRef.current
    if (word) {
      const parry = isParryRef.current
      const finisher = !parry && chiReady
      const ratio = Math.max(0, attackTimerRef.current / Math.max(0.1, attackMaxRef.current))
      drawWordPlaque(ctx, {
        x: width / 2,
        y: height * 0.22,
        word,
        typed: typedRef.current,
        borderColor: parry ? palette.error : finisher ? '#facc15' : palette.accent,
        typedColor: palette.accent,
        restColor: parry ? '#fecdd3' : '#e2e8f0',
        caption: parry
          ? 'INCOMING STRIKE — PARRY!'
          : finisher
            ? 'DRAGON FINISHER — 2× DAMAGE!'
            : 'ATTACK COMBO',
        timerRatio: ratio,
        timerColor: parry || ratio < 0.3 ? palette.error : finisher ? '#facc15' : palette.accent,
        fontSize: 21,
        minWidth: 204
      })
    }
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'cyber-duel',
    initialLives: 4,
    onReset: () => {
      roundRef.current = 1
      enemyHpRef.current = 100
      enemyMaxHpRef.current = 100
      chiRef.current = 0
      playerAnimRef.current = 0
      enemyAnimRef.current = 0
      enemyHitRef.current = 0
      playerHitRef.current = 0
      bannerRef.current = ''
      wordRef.current = ''
      typedRef.current = 0
      fxRef.current.reset()
      drawFrame()
    },
    onStart: (actions) => loadPrompt(actions, false),
    onTick: (dt, actions) => {
      const simDt = fxRef.current.step(dt)
      clockRef.current += simDt
      if (simDt === 0) {
        drawFrame()
        return
      }

      playerAnimRef.current = Math.max(0, playerAnimRef.current - simDt * 3.4)
      enemyAnimRef.current = Math.max(0, enemyAnimRef.current - simDt * 3.4)
      enemyHitRef.current = Math.max(0, enemyHitRef.current - simDt * 4)
      playerHitRef.current = Math.max(0, playerHitRef.current - simDt * 4)

      if (wordRef.current) {
        attackTimerRef.current = Math.max(0, attackTimerRef.current - simDt)
        if (attackTimerRef.current <= 0) {
          enemyAnimRef.current = 1
          playerHitRef.current = 1
          chiRef.current = Math.max(0, chiRef.current - 20)
          bannerRef.current = 'HIT TAKEN!'
          const rect = canvasRef.current?.getBoundingClientRect()
          if (rect) {
            const err = readCanvasPalette().error
            fxRef.current.triggerShake(0.9, -1, 0.2)
            fxRef.current.triggerHitStop(0.045)
            fxRef.current.burst(rect.width * 0.36, rect.height * 0.62, [err, '#fca5a5'], {
              count: 18
            })
            fxRef.current.slash(rect.width * 0.38, rect.height * 0.65, err, { facing: -1 })
            fxRef.current.popup(rect.width * 0.33, rect.height * 0.54, '-1 SHIELD', err, true)
          }
          const ended = actions.loseLife(1)
          if (!ended) loadPrompt(actions, false)
        }
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        fxRef.current.triggerShake(0.22, -0.5, 0)
        drawFrame()
        return
      }

      actions.registerHit()
      typedRef.current += 1

      if (typedRef.current >= current.length) {
        const wasParry = isParryRef.current
        const isFinisher = !wasParry && chiRef.current >= 100
        const baseDmg = wasParry ? 36 : 20 + current.length * 2
        const dmg = isFinisher ? baseDmg * 2 : baseDmg
        actions.completeWord(current, isFinisher ? 40 : wasParry ? 30 : 12)

        if (isFinisher) {
          chiRef.current = 0
          actions.playSfx('powerup')
        } else {
          chiRef.current = Math.min(100, chiRef.current + (wasParry ? 38 : 24))
        }

        playerAnimRef.current = 1
        enemyHitRef.current = 1
        enemyHpRef.current = Math.max(0, enemyHpRef.current - dmg)
        bannerRef.current = isFinisher
          ? `DRAGON FINISHER -${dmg}!`
          : wasParry
            ? `COUNTER PARRY -${dmg}!`
            : `STRIKE -${dmg}!`

        const rect = canvasRef.current?.getBoundingClientRect()
        if (rect) {
          const palette = readCanvasPalette()
          const fxColor = isFinisher ? '#facc15' : palette.accent
          const heavy = isFinisher || wasParry || enemyHpRef.current <= 0
          fxRef.current.triggerShake(heavy ? 0.95 : 0.42, 1, -0.15)
          if (heavy) fxRef.current.triggerHitStop(enemyHpRef.current <= 0 ? 0.055 : 0.04)
          fxRef.current.burst(rect.width * 0.64, rect.height * 0.62, [fxColor, '#ffffff'], {
            count: isFinisher ? 30 : 18
          })
          fxRef.current.slash(rect.width * 0.6, rect.height * 0.65, fxColor, {
            facing: 1,
            large: heavy
          })
          if (heavy) {
            fxRef.current.ring(rect.width * 0.64, rect.height * 0.62, fxColor, {
              startRadius: 16,
              expandSpeed: 210
            })
          }
          fxRef.current.popup(
            rect.width * 0.67,
            rect.height * 0.5,
            isFinisher ? `FINISHER -${dmg}!` : wasParry ? `PARRY -${dmg}!` : `-${dmg}`,
            fxColor,
            heavy
          )
        }

        if (enemyHpRef.current <= 0) {
          const clearedRound = roundRef.current
          roundRef.current += 1
          enemyMaxHpRef.current = 100 + (roundRef.current - 1) * 35
          enemyHpRef.current = enemyMaxHpRef.current
          bannerRef.current = `KO! ROUND ${roundRef.current}`
          actions.playSfx('bossko')
          if (clearedRound % 2 === 0) {
            actions.gainLife(1, `Round ${clearedRound} KO · +1 Shield`)
          }
          loadPrompt(actions, false)
        } else {
          const nextParry = !wasParry && Math.random() < 0.38
          loadPrompt(actions, nextParry)
        }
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
      footerHint="Type attack words to slash · type red parry words quickly to counter-strike"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
