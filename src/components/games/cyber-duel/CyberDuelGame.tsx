/**
 * Shadow Strike — Animated Canvas 2D martial-arts dojo duel.
 * Uses the shared realistic `drawMartialArtistRig`, `CanvasFxSystem`
 * (directional camera recoil, hit-stop freeze frames, crescent blade arcs,
 * sparks, and floating damage tags), and unified `drawWordPlaque`.
 */

import { useCallback, useRef } from 'react'
import {
  CanvasFxSystem,
  drawMartialArtistRig,
  drawWordPlaque,
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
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

    // Moonlit crimson-indigo dojo twilight sky
    const dojoSky = ctx.createLinearGradient(0, 0, 0, floorY)
    dojoSky.addColorStop(0, '#070716')
    dojoSky.addColorStop(0.52, '#1f1035')
    dojoSky.addColorStop(0.86, '#4c122e')
    dojoSky.addColorStop(1, '#7c1d32')
    ctx.fillStyle = dojoSky
    ctx.fillRect(-16, -16, width + 32, height + 32)

    // Luminous full moon + atmospheric halo
    const moonX = width * 0.5
    const moonY = height * 0.42
    const moonR = Math.min(width, height) * 0.22
    const moonGrad = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 1.65)
    moonGrad.addColorStop(0, 'rgba(254, 243, 199, 0.36)')
    moonGrad.addColorStop(0.55, 'rgba(244, 63, 94, 0.16)')
    moonGrad.addColorStop(1, 'transparent')
    ctx.fillStyle = moonGrad
    ctx.beginPath()
    ctx.arc(moonX, moonY, moonR * 1.65, 0, Math.PI * 2)
    ctx.fill()

    const discGrad = ctx.createRadialGradient(moonX - 10, moonY - 12, 8, moonX, moonY, moonR * 0.68)
    discGrad.addColorStop(0, '#fef9c3')
    discGrad.addColorStop(0.75, '#fde68a')
    discGrad.addColorStop(1, '#f59e0b')
    ctx.fillStyle = discGrad
    ctx.globalAlpha = 0.88
    ctx.beginPath()
    ctx.arc(moonX, moonY, moonR * 0.68, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1

    // Distant silhouette ridges
    ctx.fillStyle = 'rgba(15, 10, 28, 0.72)'
    ctx.beginPath()
    ctx.moveTo(0, floorY)
    ctx.lineTo(width * 0.16, floorY - 52)
    ctx.lineTo(width * 0.35, floorY - 22)
    ctx.lineTo(width * 0.68, floorY - 28)
    ctx.lineTo(width * 0.86, floorY - 58)
    ctx.lineTo(width, floorY - 20)
    ctx.lineTo(width, floorY)
    ctx.closePath()
    ctx.fill()

    // Vermilion Torii gate silhouette
    const gateW = Math.min(280, width * 0.34)
    const gateTop = floorY - Math.min(185, height * 0.38)
    ctx.fillStyle = '#7f1d1d'
    ctx.fillRect(moonX - gateW / 2 - 14, gateTop, gateW + 28, 12)
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(moonX - gateW / 2 - 18, gateTop - 4, gateW + 36, 5)
    ctx.fillStyle = '#991b1b'
    ctx.fillRect(moonX - gateW / 2, gateTop + 26, gateW, 8)
    ctx.fillRect(moonX - gateW * 0.36, gateTop + 10, 14, floorY - gateTop - 10)
    ctx.fillRect(moonX + gateW * 0.36 - 14, gateTop + 10, 14, floorY - gateTop - 10)

    // Twin warm dojo stone lanterns
    for (const lx of [width * 0.14, width * 0.86]) {
      const flicker = 0.75 + 0.25 * Math.sin(t * 7 + lx)
      const lGlow = ctx.createRadialGradient(lx, floorY - 46, 3, lx, floorY - 46, 48)
      lGlow.addColorStop(0, `rgba(251, 191, 36, ${0.42 * flicker})`)
      lGlow.addColorStop(1, 'rgba(251, 191, 36, 0)')
      ctx.fillStyle = lGlow
      ctx.beginPath()
      ctx.arc(lx, floorY - 46, 48, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#334155'
      ctx.fillRect(lx - 6, floorY - 36, 12, 36)
      ctx.fillRect(lx - 11, floorY - 56, 22, 20)
      ctx.beginPath()
      ctx.moveTo(lx - 16, floorY - 56)
      ctx.lineTo(lx, floorY - 68)
      ctx.lineTo(lx + 16, floorY - 56)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = `rgba(254, 240, 138, ${flicker})`
      ctx.fillRect(lx - 5, floorY - 51, 10, 11)
    }

    // Timber dojo deck with perspective lines
    ctx.fillStyle = palette.surface
    ctx.fillRect(-16, floorY, width + 32, height - floorY + 24)
    ctx.strokeStyle = palette.accent
    ctx.globalAlpha = 0.45
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, floorY)
    ctx.lineTo(width, floorY)
    ctx.stroke()
    ctx.globalAlpha = 1

    ctx.strokeStyle = `${palette.line}55`
    ctx.lineWidth = 1
    for (let i = -4; i <= 4; i += 1) {
      ctx.beginPath()
      ctx.moveTo(width / 2 + i * 75, floorY)
      ctx.lineTo(width / 2 + i * 135, height)
      ctx.stroke()
    }

    // Drifting sakura petals
    for (const p of DOJO_PETALS) {
      const px = ((p.x / 100) * width + t * p.spdX + width * 10) % width
      const py = ((p.y / 100) * floorY + t * p.spdY) % floorY
      ctx.fillStyle = palette.accent
      ctx.globalAlpha = 0.24
      ctx.beginPath()
      ctx.ellipse(px, py, p.size * 1.4, p.size * 0.7, t + p.x, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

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
    ctx.fillStyle = palette.elevated
    ctx.beginPath()
    ctx.roundRect(bx, 32, barW, 9, 4.5)
    ctx.fill()
    ctx.fillStyle = palette.error
    ctx.beginPath()
    ctx.roundRect(bx, 32, barW * Math.max(0, enemyHpRef.current / enemyMaxHpRef.current), 9, 4.5)
    ctx.fill()

    const chiReady = chiRef.current >= 100
    ctx.textAlign = 'left'
    ctx.fillStyle = chiReady ? '#facc15' : palette.accent
    ctx.fillText(chiReady ? 'YOU · DRAGON FINISHER READY!' : 'YOU · SHADOW STRIKER', 24, 24)

    const chiW = Math.min(180, width * 0.24)
    ctx.fillStyle = palette.elevated
    ctx.beginPath()
    ctx.roundRect(24, 32, chiW, 8, 4)
    ctx.fill()
    ctx.fillStyle = chiReady ? '#facc15' : palette.accent
    ctx.beginPath()
    ctx.roundRect(24, 32, chiW * Math.min(1, chiRef.current / 100), 8, 4)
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
  }, [])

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
