/**
 * Neon Stage — Full Canvas 2D Live Concert Rhythm Highway.
 * Sweeping stadium spotlights, twin bouncing equalizer speaker towers, and a
 * 3D perspective synthwave note highway rush toward a glowing Hit Bar in sync
 * with live BPM metronome beats. Finish each lyric on the beat bar for stage
 * pyrotechnics and PERFECT (+35) / GREAT (+18) bonuses.
 */

import { useCallback, useEffect, useRef } from 'react'
import neonStageBgUrl from '../../../assets/images/neon_stage_concert_1797214367067.jpg'
import { fitCanvasToContainer, useGameEngine, type GameEngineActions } from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

type BeatGrade = 'perfect' | 'great' | 'good'

interface PyroSpark {
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  life: number
  maxLife: number
  size: number
  color: string
}

interface LanePulse {
  lane: number
  life: number
  maxLife: number
}

interface GradeBanner {
  grade: BeatGrade
  bonus: number
  life: number
  maxLife: number
}

const LANE_COLORS = ['#ec4899', '#38bdf8', '#a855f7', '#facc15']

function computeWordWindow(wordLength: number, level: number): number {
  return Math.max(2.8, 5.6 - (level - 1) * 0.24) + Math.max(0, wordLength - 4) * 0.26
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

export default function PulseCadenceGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('pulse-cadence')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(neonStageBgUrl)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const bpmRef = useRef(72)
  const phaseRef = useRef(0)
  const timeRef = useRef(0)
  const hitEnergyRef = useRef(0)
  const strobeFlashRef = useRef(0)
  const missFlashRef = useRef(0)
  const beatStreakRef = useRef(0)
  const timeLeftRef = useRef(5)
  const timeTotalRef = useRef(5)

  const sparksRef = useRef<PyroSpark[]>([])
  const lanePulsesRef = useRef<LanePulse[]>([])
  const bannerRef = useRef<GradeBanner | null>(null)

  const spawnPyro = useCallback((x: number, y: number, count: number, colors: string[]) => {
    for (let i = 0; i < count; i += 1) {
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45
      const speed = 130 + Math.random() * 260
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 340,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        size: 2.2 + Math.random() * 3.2,
        color: colors[i % colors.length]
      })
    }
  }, [])

  const drawStage = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = timeRef.current
    const phase = phaseRef.current
    const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2)
    const sweet = wave >= 0.68
    const cx = width * 0.5
    const horizonY = height * 0.24
    const hitY = height * 0.77
    const topHalfW = Math.min(115, width * 0.16)
    const botHalfW = Math.min(320, width * 0.42)

    // Painted cyberpunk concert arena backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#090518',
      fallbackBottom: '#04040a',
      scrimTop: 0.28,
      scrimBottom: 0.45
    })

    // Sweeping overhead concert spotlights (high-contrast cyan, gold & coral arena beams)
    const beamConfigs = [
      { ox: width * 0.14, sway: Math.sin(t * 1.15) * 0.42, color: 'rgba(244, 63, 94, 0.16)' },
      { ox: width * 0.34, sway: Math.cos(t * 0.95) * 0.34, color: 'rgba(56, 189, 248, 0.16)' },
      { ox: width * 0.66, sway: -Math.cos(t * 0.95) * 0.34, color: 'rgba(45, 212, 191, 0.16)' },
      { ox: width * 0.86, sway: -Math.sin(t * 1.15) * 0.42, color: 'rgba(250, 204, 21, 0.15)' }
    ]
    for (const b of beamConfigs) {
      ctx.save()
      ctx.translate(b.ox, 0)
      ctx.rotate(b.sway)
      const beamGrad = ctx.createLinearGradient(0, 0, 0, height * 0.9)
      beamGrad.addColorStop(0, b.color)
      beamGrad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = beamGrad
      ctx.beginPath()
      ctx.moveTo(-10, 0)
      ctx.lineTo(10, 0)
      ctx.lineTo(105, height * 0.9)
      ctx.lineTo(-105, height * 0.9)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    // Cheering concert crowd silhouettes & BPM-synced glowing lightsticks along both wings
    const crowdBounce = wave * 5 + hitEnergyRef.current * 4
    const stickPalette = ['#38bdf8', '#facc15', '#fb7185', '#2dd4bf']
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i += 1) {
        const px = side < 0 ? 22 + i * 24 : width - 22 - i * 24
        const py = height - 10 - (i % 2) * 5 - Math.sin(t * 5 + i) * (1.8 + crowdBounce * 0.35)
        ctx.fillStyle = 'rgba(4, 6, 14, 0.88)'
        ctx.beginPath()
        ctx.arc(px, py - 14, 7.5, 0, Math.PI * 2)
        ctx.ellipse(px, py + 2, 12, 14, 0, 0, Math.PI * 2)
        ctx.fill()
        // Waving arena lightstick synced to BPM
        const stickAng = (side < 0 ? -0.35 : 0.35) + Math.sin(phase * Math.PI * 2 + i * 0.7) * 0.42
        const sx = px + side * 7
        const sy = py - 12
        const ex = sx + Math.sin(stickAng) * 16
        const ey = sy - Math.cos(stickAng) * 16
        ctx.strokeStyle = stickPalette[(i + (side > 0 ? 2 : 0)) % stickPalette.length]
        ctx.lineWidth = 2.6
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(ex, ey)
        ctx.stroke()
      }
    }

    // Horizon synthwave sunset / stage LED halo
    const stageHalo = ctx.createRadialGradient(cx, horizonY, 12, cx, horizonY, width * 0.34)
    stageHalo.addColorStop(0, sweet ? 'rgba(236, 72, 153, 0.42)' : 'rgba(168, 85, 247, 0.22)')
    stageHalo.addColorStop(0.55, 'rgba(56, 189, 248, 0.1)')
    stageHalo.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = stageHalo
    ctx.fillRect(0, 0, width, height * 0.6)

    // Twin 12-band bouncing neon equalizer speaker towers (left & right)
    const eqW = Math.min(76, width * 0.11)
    const eqBands = 12
    const eqTop = height * 0.24
    const eqH = height * 0.54
    const bandH = (eqH - (eqBands - 1) * 4) / eqBands

    for (const side of [-1, 1]) {
      const baseX = side < 0 ? 18 : width - 18 - eqW
      ctx.fillStyle = 'rgba(10, 8, 24, 0.72)'
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)'
      ctx.lineWidth = 1.2
      drawRoundedRect(ctx, baseX - 6, eqTop - 8, eqW + 12, eqH + 16, 10)
      ctx.fill()
      ctx.stroke()

      for (let i = 0; i < eqBands; i += 1) {
        const levelFromBottom = eqBands - 1 - i
        const harmonic = 0.45 + 0.55 * Math.sin(phase * Math.PI * 4 + levelFromBottom * 0.6 + side)
        const fillAmt = Math.min(
          1,
          0.22 + wave * 0.55 * harmonic + hitEnergyRef.current * 0.38 * ((i % 2) + 0.5)
        )
        const barW = Math.max(8, eqW * fillAmt)
        const bx = side < 0 ? baseX : baseX + (eqW - barW)
        const by = eqTop + i * (bandH + 4)

        const color = i < 3 ? '#facc15' : i < 7 ? '#ec4899' : '#38bdf8'
        ctx.fillStyle = color
        ctx.globalAlpha = 0.38 + fillAmt * 0.58
        drawRoundedRect(ctx, bx, by, barW, bandH, 3)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    // 3D Perspective Neon Rhythm Highway Deck
    ctx.save()
    const deckGrad = ctx.createLinearGradient(0, horizonY, 0, height)
    deckGrad.addColorStop(0, 'rgba(15, 10, 38, 0.92)')
    deckGrad.addColorStop(0.7, 'rgba(12, 8, 28, 0.96)')
    deckGrad.addColorStop(1, 'rgba(5, 4, 14, 0.98)')
    ctx.fillStyle = deckGrad
    ctx.beginPath()
    ctx.moveTo(cx - topHalfW, horizonY)
    ctx.lineTo(cx + topHalfW, horizonY)
    ctx.lineTo(cx + botHalfW * 1.18, height)
    ctx.lineTo(cx - botHalfW * 1.18, height)
    ctx.closePath()
    ctx.fill()

    // Highway outer neon rails
    ctx.strokeStyle = sweet ? '#ec4899' : '#38bdf8'
    ctx.lineWidth = sweet ? 3.2 : 2.2
    ctx.beginPath()
    ctx.moveTo(cx - topHalfW, horizonY)
    ctx.lineTo(cx - botHalfW * 1.18, height)
    ctx.moveTo(cx + topHalfW, horizonY)
    ctx.lineTo(cx + botHalfW * 1.18, height)
    ctx.stroke()

    // 4 perspective lanes + lane fret flashes
    const laneProgressY = (p: number) => horizonY + Math.pow(p, 1.85) * (hitY - horizonY)
    const halfWAtY = (y: number) => {
      const f = (y - horizonY) / Math.max(1, height - horizonY)
      return topHalfW + f * (botHalfW * 1.18 - topHalfW)
    }

    // Active lane flash highlight when keys are struck
    for (const lp of lanePulsesRef.current) {
      const alpha = Math.max(0, lp.life / lp.maxLife)
      const t0 = -1 + lp.lane * 0.5
      const t1 = t0 + 0.5
      const botW = halfWAtY(hitY)
      ctx.fillStyle = LANE_COLORS[lp.lane % 4]
      ctx.globalAlpha = alpha * 0.28
      ctx.beginPath()
      ctx.moveTo(cx + topHalfW * t0, horizonY)
      ctx.lineTo(cx + topHalfW * t1, horizonY)
      ctx.lineTo(cx + botW * t1, hitY)
      ctx.lineTo(cx + botW * t0, hitY)
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Lane dividers
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'
    ctx.lineWidth = 1.2
    for (let i = 1; i < 4; i += 1) {
      const frac = -1 + i * 0.5
      ctx.beginPath()
      ctx.moveTo(cx + topHalfW * frac, horizonY)
      ctx.lineTo(cx + botHalfW * 1.18 * frac, height)
      ctx.stroke()
    }

    // Scrolling perspective beat bars synced so a bar crosses Hit Bar right at phase === 0.5!
    // Each beat cycle moves a bar from p=0 (horizon) to p=1.0 (hitY) as (phase + 0.5) % 1 goes 0 -> 1.
    const primaryProgress = (phase + 0.5) % 1
    const barPositions = [primaryProgress, (primaryProgress + 0.5) % 1]

    for (let idx = 0; idx < barPositions.length; idx += 1) {
      const p = barPositions[idx]
      const y = laneProgressY(p)
      const hw = halfWAtY(y)
      const isMain = idx === 0
      const nearHit = p > 0.82

      ctx.strokeStyle = isMain ? (nearHit ? '#facc15' : '#ec4899') : 'rgba(56, 189, 248, 0.45)'
      ctx.lineWidth = isMain ? 2.5 + p * 6 : 1.5 + p * 2.5
      ctx.globalAlpha = Math.min(1, 0.2 + p * 0.85)
      ctx.beginPath()
      ctx.moveTo(cx - hw + 6, y)
      ctx.lineTo(cx + hw - 6, y)
      ctx.stroke()

      // Glowing note orbs riding the main beat bar across all 4 lanes
      if (isMain) {
        const orbR = 3 + p * 6
        for (let lane = 0; lane < 4; lane += 1) {
          const frac = -0.75 + lane * 0.5
          ctx.fillStyle = nearHit ? '#fef08a' : LANE_COLORS[lane]
          ctx.beginPath()
          ctx.arc(cx + hw * frac, y, orbR, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
    ctx.globalAlpha = 1

    // Glowing Hit Bar / Sweet-Spot Receptor Zone
    const hitHW = halfWAtY(hitY)
    ctx.fillStyle = sweet ? 'rgba(250, 204, 21, 0.24)' : 'rgba(56, 189, 248, 0.12)'
    drawRoundedRect(ctx, cx - hitHW, hitY - 12, hitHW * 2, 24, 12)
    ctx.fill()

    ctx.strokeStyle = sweet ? '#facc15' : '#38bdf8'
    ctx.lineWidth = sweet ? 3.5 : 2
    drawRoundedRect(ctx, cx - hitHW, hitY - 12, hitHW * 2, 24, 12)
    ctx.stroke()

    // 4 fret receptor rings on the Hit Bar
    for (let lane = 0; lane < 4; lane += 1) {
      const frac = -0.75 + lane * 0.5
      const rx = cx + hitHW * frac
      ctx.fillStyle = sweet ? LANE_COLORS[lane] : 'rgba(15, 23, 42, 0.9)'
      ctx.strokeStyle = LANE_COLORS[lane]
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(rx, hitY, sweet ? 11 : 9, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()

    // Silhouetted concert crowd cheering at very bottom
    ctx.fillStyle = 'rgba(5, 4, 12, 0.85)'
    const headCount = Math.floor(width / 26)
    for (let i = 0; i <= headCount; i += 1) {
      const hx = i * 26 + 8
      const bounce = Math.abs(Math.sin(phase * Math.PI * 2 + i * 0.7)) * (sweet ? 7 : 3)
      ctx.beginPath()
      ctx.arc(hx, height - 10 - bounce, 11, 0, Math.PI * 2)
      ctx.fill()
    }

    // Active Stage Lyric Banner centered above the highway
    const word = wordRef.current
    const typed = typedRef.current
    if (word) {
      const fontSize = Math.min(44, Math.max(26, Math.round(width * 0.055)))
      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`
      const textW = ctx.measureText(word).width
      const boxW = Math.max(220, textW + 56)
      const boxH = fontSize + 34
      const boxX = cx - boxW / 2
      const boxY = height * 0.44 - boxH / 2

      ctx.save()
      ctx.fillStyle = missFlashRef.current > 0 ? 'rgba(136, 19, 55, 0.88)' : 'rgba(9, 7, 24, 0.86)'
      ctx.strokeStyle =
        missFlashRef.current > 0 ? '#fb7185' : sweet ? '#facc15' : 'rgba(56, 189, 248, 0.65)'
      ctx.lineWidth = sweet ? 2.8 : 1.8
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 16)
      ctx.fill()
      ctx.stroke()

      // Draw typed / active / remaining characters cleanly
      let drawX = cx - textW / 2
      const baselineY = boxY + boxH / 2 + 2
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'

      for (let i = 0; i < word.length; i += 1) {
        const ch = word[i]
        const cw = ctx.measureText(ch).width
        if (i < typed) {
          ctx.fillStyle = '#38bdf8'
        } else if (i === typed) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(drawX, baselineY + fontSize * 0.42, cw, 3.5)
        } else {
          ctx.fillStyle = 'rgba(203, 213, 225, 0.5)'
        }
        ctx.fillText(ch, drawX, baselineY)
        drawX += cw
      }

      // Word timeout bar integrated inside lyric stage footer
      const ratio = timeLeftRef.current / Math.max(0.1, timeTotalRef.current)
      const tBarW = boxW - 32
      const tBarX = boxX + 16
      const tBarY = boxY + boxH - 9
      ctx.fillStyle = 'rgba(30, 41, 59, 0.8)'
      drawRoundedRect(ctx, tBarX, tBarY, tBarW, 4, 2)
      ctx.fill()
      ctx.fillStyle = ratio < 0.3 ? '#f43f5e' : sweet ? '#facc15' : '#38bdf8'
      drawRoundedRect(ctx, tBarX, tBarY, Math.max(0, tBarW * ratio), 4, 2)
      ctx.fill()
      ctx.restore()
    }

    // Pyrotechnic sparks
    for (const sp of sparksRef.current) {
      const alpha = Math.max(0, sp.life / sp.maxLife)
      ctx.globalAlpha = alpha
      ctx.fillStyle = sp.color
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Grade callout banner
    const banner = bannerRef.current
    if (banner) {
      const alpha = Math.min(1, (banner.life / banner.maxLife) * 1.4)
      const lift = (1 - banner.life / banner.maxLife) * 24
      ctx.save()
      ctx.globalAlpha = alpha
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace'
      ctx.fillStyle =
        banner.grade === 'perfect' ? '#facc15' : banner.grade === 'great' ? '#38bdf8' : '#cbd5e1'
      const label =
        banner.grade === 'perfect'
          ? `PERFECT BEAT +${banner.bonus}!`
          : banner.grade === 'great'
            ? `GREAT TIMING +${banner.bonus}`
            : `CLEARED +${banner.bonus}`
      ctx.fillText(label, cx, height * 0.63 - lift)
      ctx.restore()
    }

    // Top compact HUD strip (BPM + Beat Streak)
    ctx.save()
    ctx.fillStyle = 'rgba(9, 7, 24, 0.78)'
    ctx.strokeStyle = sweet ? 'rgba(250, 204, 21, 0.55)' : 'rgba(148, 163, 184, 0.25)'
    ctx.lineWidth = 1.2
    const hudW = 310
    drawRoundedRect(ctx, cx - hudW / 2, 14, hudW, 30, 9)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = sweet ? '#facc15' : '#e2e8f0'
    ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(
      `${bpmRef.current} BPM  ·  ${sweet ? 'DROP NOW!' : 'HOLD BEAT'}`,
      cx - hudW / 2 + 14,
      29
    )

    // 5-dot on-beat streak meter
    const mod =
      beatStreakRef.current > 0 && beatStreakRef.current % 5 === 0 ? 5 : beatStreakRef.current % 5
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i < mod ? '#ec4899' : 'rgba(148, 163, 184, 0.3)'
      ctx.beginPath()
      ctx.arc(cx + hudW / 2 - 70 + i * 13, 29, 3.6, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // Strobe flash on PERFECT beat clear
    if (strobeFlashRef.current > 0) {
      ctx.fillStyle = `rgba(250, 204, 21, ${strobeFlashRef.current * 0.16})`
      ctx.fillRect(0, 0, width, height)
    }
  }, [bgImgRef])

  const loadWord = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: 3,
      maxLength: Math.min(10, 5 + level),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computeWordWindow(next.length, level)

    wordRef.current = next
    typedRef.current = 0
    timeLeftRef.current = duration
    timeTotalRef.current = duration
  }, [])

  const engine = useGameEngine({
    gameId: 'pulse-cadence',
    initialLives: 3,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      bpmRef.current = 72
      phaseRef.current = 0
      hitEnergyRef.current = 0
      strobeFlashRef.current = 0
      missFlashRef.current = 0
      beatStreakRef.current = 0
      sparksRef.current = []
      lanePulsesRef.current = []
      bannerRef.current = null
      drawStage()
    },
    onStart: (actions) => {
      loadWord(actions)
      drawStage()
    },
    onTick: (dt, actions) => {
      timeRef.current += dt
      const level = actions.getMetrics().level
      const beatsPerSec = 1.15 + Math.min(0.85, (level - 1) * 0.08)
      bpmRef.current = Math.round(beatsPerSec * 60)

      const prevPhase = phaseRef.current
      const rawNext = prevPhase + dt * beatsPerSec
      const nextPhase = rawNext % 1

      if (wordRef.current) {
        if (prevPhase < 0.5 && rawNext >= 0.5) {
          actions.playSfx('beat', 2)
        } else if (rawNext >= 1) {
          actions.playSfx('beat', 1)
        }
      }
      phaseRef.current = nextPhase

      hitEnergyRef.current = Math.max(0, hitEnergyRef.current - dt * 4.2)
      strobeFlashRef.current = Math.max(0, strobeFlashRef.current - dt * 2.5)
      missFlashRef.current = Math.max(0, missFlashRef.current - dt * 4.0)

      for (const sp of sparksRef.current) {
        sp.x += sp.vx * dt
        sp.y += sp.vy * dt
        sp.vy += sp.gravity * dt
        sp.life -= dt
      }
      sparksRef.current = sparksRef.current.filter((sp) => sp.life > 0)

      for (const lp of lanePulsesRef.current) {
        lp.life -= dt
      }
      lanePulsesRef.current = lanePulsesRef.current.filter((lp) => lp.life > 0)

      if (bannerRef.current) {
        bannerRef.current.life -= dt
        if (bannerRef.current.life <= 0) bannerRef.current = null
      }

      if (wordRef.current) {
        timeLeftRef.current = Math.max(0, timeLeftRef.current - dt)
        if (timeLeftRef.current <= 0) {
          beatStreakRef.current = 0
          missFlashRef.current = 1
          const ended = actions.loseLife(1)
          if (!ended) loadWord(actions)
        }
      }

      drawStage()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      const canvas = canvasRef.current
      const width = canvas?.clientWidth || 720
      const height = canvas?.clientHeight || 460
      const hitY = height * 0.77

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        missFlashRef.current = 1
        drawStage()
        return
      }

      actions.registerHit()
      hitEnergyRef.current = 1
      const lane = typedRef.current % 4
      lanePulsesRef.current.push({ lane, life: 0.24, maxLife: 0.24 })

      const hitHW = Math.min(320, width * 0.42)
      const laneX = width * 0.5 + (-0.75 + lane * 0.5) * hitHW
      spawnPyro(laneX, hitY, 6, [LANE_COLORS[lane], '#ffffff'])

      const nextTyped = typedRef.current + 1
      typedRef.current = nextTyped

      if (nextTyped >= current.length) {
        const wave = 0.5 - 0.5 * Math.cos(phaseRef.current * Math.PI * 2)
        let grade: BeatGrade = 'good'
        let bonus = 8
        if (wave >= 0.78) {
          grade = 'perfect'
          bonus = 35
          strobeFlashRef.current = 1
          beatStreakRef.current += 1
          spawnPyro(width * 0.28, hitY, 18, ['#facc15', '#ec4899', '#ffffff'])
          spawnPyro(width * 0.72, hitY, 18, ['#facc15', '#38bdf8', '#ffffff'])
        } else if (wave >= 0.56) {
          grade = 'great'
          bonus = 18
          beatStreakRef.current += 1
          spawnPyro(width * 0.5, hitY, 14, ['#38bdf8', '#a855f7', '#ffffff'])
        } else {
          beatStreakRef.current = 0
        }

        actions.completeWord(current, bonus)
        if (beatStreakRef.current > 0 && beatStreakRef.current % 5 === 0) {
          actions.gainLife(1, `${beatStreakRef.current}× On-Beat Flow · +1 Shield`)
        }
        bannerRef.current = { grade, bonus, life: 0.75, maxLife: 0.75 }
        loadWord(actions)
      }

      drawStage()
    }
  })

  useEffect(() => {
    drawStage()
    const img = bgImgRef.current
    img?.addEventListener('load', drawStage)
    const onResize = () => drawStage()
    window.addEventListener('resize', onResize)
    return () => {
      img?.removeEventListener('load', drawStage)
      window.removeEventListener('resize', onResize)
    }
  }, [bgImgRef, drawStage])

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Ride the live BPM note highway · finish each word on the Hit Bar for PERFECT (+35) pyrotechnics · 5× streak restores +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
