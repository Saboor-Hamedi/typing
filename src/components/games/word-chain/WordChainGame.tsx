/**
 * Sky Hopper (id: 'word-chain') — Floating sky-island word-chain parkour game.
 *
 * Replaces Railroad Express with an intuitive, visually logical adventure:
 * - Sunlit cloud-sea sky backdrop with floating emerald-and-limestone islands.
 * - Every island carries a carved word; the final letter of your current island
 *   illuminates as a golden Wind Bridge rune arching straight into the starting
 *   letter of the next floating island ahead.
 * - Each keystroke sprints your realistic human runner across the current island;
 *   finishing the word launches a sweeping parabolic leap across the sky chasm
 *   while the archipelago scrolls forward smoothly.
 * - Every 10th chained island lands on a Golden Sky Sanctuary (+1 Shield).
 */

import { useCallback, useEffect, useRef } from 'react'
import {
  drawTypingZoneHero,
  fitCanvasToContainer,
  readCanvasPalette,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import skyHopperBg from '../../../assets/images/sky_hopper_bg_1797206759703.jpg'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface SkyIsland {
  id: number
  word: string
  index: number
  isSanctuary: boolean
  yOffset: number
  width: number
  seed: number
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  gravity: number
}

interface FloatPopup {
  x: number
  y: number
  text: string
  color: string
  life: number
}

const ISLAND_SPACING = 320

function buildIsland(id: number, index: number, word: string): SkyIsland {
  const isSanctuary = index > 0 && index % 10 === 0
  return {
    id,
    word,
    index,
    isSanctuary,
    yOffset: Math.sin(index * 1.45) * 26,
    width: Math.max(158, 120 + word.length * 14),
    seed: (index * 37) % 100
  }
}

export default function WordChainGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('word-chain')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useRef<HTMLImageElement | null>(null)

  const islandsRef = useRef<SkyIsland[]>([])
  const activeIdxRef = useRef(0) // index into islandsRef (always kept at 1 once scrolled)
  const chainCountRef = useRef(0)
  const typedRef = useRef(0)
  const nextIdRef = useRef(1)

  // Camera & runner leap interpolation
  const cameraXRef = useRef(0)
  const targetCameraXRef = useRef(0)
  const leapProgressRef = useRef(1) // 0..1 while mid-air leaping from prev -> active
  const leapFromXRef = useRef(0)
  const leapFromYRef = useRef(0)
  const runnerLocalXRef = useRef(0) // smoothly tracks progress along current island
  const missShakeRef = useRef(0)

  // Island stability fuse
  const fuseRef = useRef(8)
  const maxFuseRef = useRef(8)
  const clockRef = useRef(0)

  const particlesRef = useRef<Particle[]>([])
  const popupsRef = useRef<FloatPopup[]>([])

  const spawnBurst = useCallback(
    (x: number, y: number, colors: string[], count = 14, gravity = 180) => {
      for (let i = 0; i < count; i += 1) {
        const ang = -Math.PI + Math.random() * Math.PI * 2
        const spd = 45 + Math.random() * 145
        const maxLife = 0.35 + Math.random() * 0.35
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          life: maxLife,
          maxLife,
          size: 2 + Math.random() * 2.8,
          color: colors[i % colors.length],
          gravity
        })
      }
    },
    []
  )

  const spawnPopup = useCallback((x: number, y: number, text: string, color: string) => {
    popupsRef.current.push({ x, y, text, color, life: 0.95 })
  }, [])

  const pickLinkedWord = useCallback((actions: GameEngineActions, prevWord?: string) => {
    const level = actions.getMetrics().level
    const minLength = Math.min(5, 3 + Math.floor(level / 4))
    const maxLength = Math.min(9, 5 + Math.floor(level / 2))
    const startsWith = prevWord ? prevWord[prevWord.length - 1] : undefined
    return actions.nextWord({
      startsWith,
      minLength,
      maxLength,
      excludeWords: prevWord ? [prevWord] : undefined
    })
  }, [])

  const computeFuseDuration = useCallback((wordLen: number, level: number) => {
    return Math.max(4.6, 5.2 + wordLen * 0.58 - (level - 1) * 0.24)
  }, [])

  const initWorld = useCallback(
    (actions: GameEngineActions) => {
      nextIdRef.current = 1
      const w0 = pickLinkedWord(actions)
      const w1 = pickLinkedWord(actions, w0)
      const w2 = pickLinkedWord(actions, w1)
      const w3 = pickLinkedWord(actions, w2)

      islandsRef.current = [
        buildIsland(nextIdRef.current++, 0, w0),
        buildIsland(nextIdRef.current++, 1, w1),
        buildIsland(nextIdRef.current++, 2, w2),
        buildIsland(nextIdRef.current++, 3, w3)
      ]
      activeIdxRef.current = 0
      chainCountRef.current = 0
      typedRef.current = 0
      cameraXRef.current = 0
      targetCameraXRef.current = 0
      leapProgressRef.current = 1
      runnerLocalXRef.current = -46
      missShakeRef.current = 0

      const dur = computeFuseDuration(w0.length, 1)
      fuseRef.current = dur
      maxFuseRef.current = dur
      particlesRef.current = []
      popupsRef.current = []
    },
    [computeFuseDuration, pickLinkedWord]
  )

  const drawIsland = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      island: SkyIsland,
      screenX: number,
      deckY: number,
      isCurrent: boolean,
      isPast: boolean,
      isNext: boolean,
      typedCount: number,
      stabilityFrac: number,
      t: number
    ) => {
      const w = island.width
      const halfW = w / 2
      const bob = Math.sin(t * 2.1 + island.seed * 0.1) * 4.5
      const tremble =
        isCurrent && stabilityFrac < 0.34 ? Math.sin(t * 48) * (1 - stabilityFrac / 0.34) * 3.5 : 0
      const ix = screenX + tremble
      const iy = deckY + bob

      ctx.save()
      ctx.globalAlpha = isPast ? 0.55 : 1

      // 1. Floating Underside Limestone Crag
      const rockDepth = 68 + (island.seed % 18)
      const rockGrad = ctx.createLinearGradient(ix, iy, ix, iy + rockDepth)
      rockGrad.addColorStop(0, island.isSanctuary ? '#92400e' : '#64748b')
      rockGrad.addColorStop(0.55, island.isSanctuary ? '#78350f' : '#475569')
      rockGrad.addColorStop(1, '#1e293b')

      ctx.fillStyle = rockGrad
      ctx.beginPath()
      ctx.moveTo(ix - halfW + 4, iy + 6)
      ctx.lineTo(ix + halfW - 4, iy + 6)
      ctx.lineTo(ix + halfW * 0.72, iy + rockDepth * 0.52)
      ctx.lineTo(ix + halfW * 0.25, iy + rockDepth)
      ctx.lineTo(ix - halfW * 0.14, iy + rockDepth * 0.88)
      ctx.lineTo(ix - halfW * 0.68, iy + rockDepth * 0.58)
      ctx.closePath()
      ctx.fill()

      // Shaded rock facets for 3D chisel depth
      ctx.fillStyle = 'rgba(15, 23, 42, 0.26)'
      ctx.beginPath()
      ctx.moveTo(ix + 6, iy + 8)
      ctx.lineTo(ix + halfW - 4, iy + 6)
      ctx.lineTo(ix + halfW * 0.72, iy + rockDepth * 0.52)
      ctx.lineTo(ix + halfW * 0.25, iy + rockDepth)
      ctx.closePath()
      ctx.fill()

      // Levitation Wind-Crystal Core embedded beneath island
      const crystalCol = isCurrent
        ? stabilityFrac < 0.3
          ? '#f43f5e'
          : '#38bdf8'
        : island.isSanctuary
          ? '#facc15'
          : '#22d3ee'
      const glow = ctx.createRadialGradient(
        ix,
        iy + rockDepth * 0.72,
        2,
        ix,
        iy + rockDepth * 0.72,
        26
      )
      glow.addColorStop(0, `${crystalCol}66`)
      glow.addColorStop(1, 'transparent')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(ix, iy + rockDepth * 0.72, 26, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = crystalCol
      ctx.beginPath()
      ctx.moveTo(ix, iy + rockDepth * 0.48)
      ctx.lineTo(ix + 7, iy + rockDepth * 0.66)
      ctx.lineTo(ix, iy + rockDepth * 0.86)
      ctx.lineTo(ix - 7, iy + rockDepth * 0.66)
      ctx.closePath()
      ctx.fill()

      // 2. Lush Sunlit Emerald Grass Cap
      const grassGrad = ctx.createLinearGradient(ix, iy - 6, ix, iy + 12)
      grassGrad.addColorStop(0, island.isSanctuary ? '#fde047' : '#4ade80')
      grassGrad.addColorStop(1, island.isSanctuary ? '#d97706' : '#15803d')
      ctx.fillStyle = grassGrad
      ctx.beginPath()
      ctx.roundRect(ix - halfW, iy - 5, w, 14, [7, 7, 4, 4])
      ctx.fill()

      // Golden Sanctuary Archway on every 10th island
      if (island.isSanctuary) {
        ctx.strokeStyle = '#fef08a'
        ctx.lineWidth = 3.5
        ctx.beginPath()
        ctx.arc(ix, iy - 5, 28, Math.PI, 0)
        ctx.stroke()
        ctx.fillStyle = '#fde047'
        ctx.font = '700 9px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillText('SANCTUARY +1', ix, iy - 40)
      }

      // 3. Golden Launch Pad on Right Edge (highlighting the chain-out letter!)
      if (isCurrent) {
        const padX = ix + halfW - 14
        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)'
        ctx.beginPath()
        ctx.ellipse(padX, iy - 4, 15, 4.5, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#facc15'
        ctx.lineWidth = 1.6
        ctx.stroke()
      }

      // 4. Clean Stability Hairline Bar along top of grass for current island
      if (isCurrent) {
        const barW = w - 20
        const bx = ix - barW / 2
        const by = iy + 13
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)'
        ctx.beginPath()
        ctx.roundRect(bx, by, barW, 4, 2)
        ctx.fill()
        ctx.fillStyle =
          stabilityFrac > 0.45 ? '#34d399' : stabilityFrac > 0.25 ? '#fbbf24' : '#f43f5e'
        ctx.beginPath()
        ctx.roundRect(bx, by, Math.max(0, barW * stabilityFrac), 4, 2)
        ctx.fill()
      }

      // 5. Crisp High-Contrast Word Plaque floating neatly below grass rim
      if (!isPast) {
        const word = island.word
        const shakeX = isCurrent && missShakeRef.current > 0 ? Math.sin(t * 60) * 5 : 0
        const plaqueW = Math.max(108, word.length * 16 + 34)
        const plaqueH = isCurrent ? 36 : 30
        const px = ix - plaqueW / 2 + shakeX
        const py = iy + 24

        ctx.fillStyle = isCurrent ? 'rgba(9, 13, 22, 0.90)' : 'rgba(15, 23, 42, 0.72)'
        ctx.strokeStyle = isCurrent
          ? missShakeRef.current > 0
            ? '#f43f5e'
            : '#facc15'
          : isNext
            ? 'rgba(250, 204, 21, 0.55)'
            : 'rgba(148, 163, 184, 0.35)'
        ctx.lineWidth = isCurrent ? 1.8 : 1.2
        ctx.beginPath()
        ctx.roundRect(px, py, plaqueW, plaqueH, 8)
        ctx.fill()
        ctx.stroke()

        // Render characters individually so typed/active/bridge letters read effortlessly
        const charW = isCurrent ? 15 : 13
        const totalTextW = word.length * charW
        const startX = ix + shakeX - totalTextW / 2 + charW / 2
        const textY = py + plaqueH / 2 + (isCurrent ? 6 : 5)

        ctx.font = isCurrent
          ? '700 18px "JetBrains Mono Variable", monospace'
          : '600 14px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'

        for (let c = 0; c < word.length; c += 1) {
          const ch = word[c].toUpperCase()
          const cx = startX + c * charW
          const isBridgeOut = isCurrent && c === word.length - 1
          const isBridgeIn = isNext && c === 0

          if (isCurrent) {
            if (c < typedCount) {
              ctx.fillStyle = '#34d399'
            } else if (c === typedCount) {
              // Active letter subtle highlight cursor underline
              ctx.fillStyle = '#ffffff'
              ctx.fillRect(cx - 5.5, textY + 4, 11, 2)
            } else if (isBridgeOut) {
              ctx.fillStyle = '#facc15'
            } else {
              ctx.fillStyle = '#cbd5e1'
            }
          } else if (isBridgeIn) {
            ctx.fillStyle = '#facc15'
          } else {
            ctx.fillStyle = '#94a3b8'
          }

          ctx.fillText(ch, cx, textY)
        }
      }

      ctx.restore()
      return { ix, iy }
    },
    []
  )

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const t = clockRef.current
    const islands = islandsRef.current
    const activeIdx = activeIdxRef.current
    const camX = cameraXRef.current

    ctx.clearRect(0, 0, width, height)

    // 1. Sunlit Studio-Ghibli Sky Sea Backdrop (gentle parallax)
    const bgImg = bgImgRef.current
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const scale = Math.max((width * 1.12) / bgImg.naturalWidth, height / bgImg.naturalHeight)
      const dw = bgImg.naturalWidth * scale
      const dh = bgImg.naturalHeight * scale
      const parallax = (camX * 0.04) % Math.max(1, dw - width)
      ctx.drawImage(bgImg, -parallax, (height - dh) / 2, dw, dh)
    } else {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height)
      skyGrad.addColorStop(0, '#0284c7')
      skyGrad.addColorStop(0.65, '#38bdf8')
      skyGrad.addColorStop(1, '#fef3c7')
      ctx.fillStyle = skyGrad
      ctx.fillRect(0, 0, width, height)
    }

    // Subtle atmospheric readability tint
    const veil = ctx.createLinearGradient(0, 0, 0, height)
    veil.addColorStop(0, 'rgba(7, 21, 38, 0.24)')
    veil.addColorStop(0.55, 'rgba(7, 21, 38, 0.08)')
    veil.addColorStop(1, 'rgba(7, 21, 38, 0.28)')
    ctx.fillStyle = veil
    ctx.fillRect(0, 0, width, height)

    const anchorScreenX = width * 0.34
    const baseDeckY = height * 0.59
    const stabilityFrac = Math.max(0, fuseRef.current / Math.max(0.1, maxFuseRef.current))

    // Helper for island world -> screen coordinates
    const getIslandPos = (island: SkyIsland) => {
      const worldX = island.index * ISLAND_SPACING
      const sx = anchorScreenX + (worldX - camX)
      const sy = baseDeckY + island.yOffset
      return { sx, sy }
    }

    // 2. Golden Wind-Bridge Arc connecting Current Island's LAST letter -> Next Island's FIRST letter
    const currentIsland = islands[activeIdx]
    const nextIsland = islands[activeIdx + 1]
    if (currentIsland && nextIsland) {
      const curPos = getIslandPos(currentIsland)
      const nxtPos = getIslandPos(nextIsland)
      const startX = curPos.sx + currentIsland.width * 0.44
      const startY = curPos.sy - 6
      const endX = nxtPos.sx - nextIsland.width * 0.44
      const endY = nxtPos.sy - 6
      const midX = (startX + endX) / 2
      const midY = Math.min(startY, endY) - 64

      // Shimmering parabolic wind-bridge ribbon
      ctx.save()
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.48)'
      ctx.lineWidth = 2.4
      ctx.setLineDash([7, 7])
      ctx.lineDashOffset = -t * 36
      ctx.beginPath()
      ctx.moveTo(startX, startY)
      ctx.quadraticCurveTo(midX, midY, endX, endY)
      ctx.stroke()
      ctx.setLineDash([])

      // Floating Golden Bridge-Letter Rune at apex of the wind arc!
      const bridgeChar = currentIsland.word[currentIsland.word.length - 1]?.toUpperCase() ?? ''
      const runeY = midY + 14 + Math.sin(t * 4) * 3.5

      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)'
      ctx.strokeStyle = '#facc15'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.arc(midX, runeY, 15, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      ctx.font = '700 13px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#fde047'
      ctx.fillText(bridgeChar, midX, runeY + 4.5)

      ctx.font = '600 9px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = 'rgba(254, 249, 195, 0.88)'
      ctx.fillText('LINK', midX, runeY - 20)
      ctx.restore()
    }

    // 3. Draw Floating Islands
    let currentSurface = { ix: anchorScreenX, iy: baseDeckY }
    for (let i = 0; i < islands.length; i += 1) {
      const isl = islands[i]
      const { sx, sy } = getIslandPos(isl)
      if (sx < -240 || sx > width + 240) continue
      const surface = drawIsland(
        ctx,
        isl,
        sx,
        sy,
        i === activeIdx,
        i < activeIdx,
        i === activeIdx + 1,
        typedRef.current,
        stabilityFrac,
        t
      )
      if (i === activeIdx) currentSurface = surface
    }

    // 4. Draw Realistic Human Runner sprinting across island or leaping across the chasm!
    if (currentIsland) {
      const progressRatio =
        currentIsland.word.length > 0 ? typedRef.current / currentIsland.word.length : 0
      const targetLocalX =
        -currentIsland.width * 0.34 + progressRatio * (currentIsland.width * 0.68)
      const lp = leapProgressRef.current

      let runnerX = currentSurface.ix + runnerLocalXRef.current
      let runnerGroundY = currentSurface.iy - 4
      let altitude = 0

      if (lp < 1) {
        // Parabolic sky-leap arc from previous island's launch edge to current island's landing edge
        const landingX = currentSurface.ix - currentIsland.width * 0.34
        const landingY = currentSurface.iy - 4
        const fromScreenX = anchorScreenX + (leapFromXRef.current - camX)
        const fromScreenY = leapFromYRef.current

        runnerX = fromScreenX + (landingX - fromScreenX) * lp
        const linearY = fromScreenY + (landingY - fromScreenY) * lp
        const arcLift = Math.sin(lp * Math.PI) * 92
        runnerGroundY = linearY
        altitude = arcLift

        // Crisp white wind-stream ribbon trailing behind leaping runner
        ctx.save()
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
        ctx.lineWidth = 2.2
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(runnerX - 10, linearY - arcLift - 26)
        ctx.quadraticCurveTo(
          runnerX - 38,
          linearY - arcLift - 16,
          runnerX - 66,
          linearY - arcLift + 8
        )
        ctx.stroke()
        ctx.restore()
      } else {
        // Subtle idle/sprint position on active island
        runnerX = currentSurface.ix + runnerLocalXRef.current
        // Check if currently mid-stride toward targetLocalX
        if (Math.abs(targetLocalX - runnerLocalXRef.current) > 1) {
          altitude = 0
        }
      }

      drawTypingZoneHero(ctx, {
        x: runnerX,
        groundY: runnerGroundY,
        altitude,
        accent: '#facc15',
        bodyColor: palette.text,
        clock: lp < 1 ? t : t * (Math.abs(targetLocalX - runnerLocalXRef.current) > 2 ? 1.1 : 0.45),
        flipAngle: lp < 1 ? Math.sin(lp * Math.PI) * 0.16 : 0
      })
    }

    // 5. Wind, Grass & Crumble Particles + Floating Score Popups
    for (const p of particlesRef.current) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife)
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    for (const pop of popupsRef.current) {
      ctx.globalAlpha = Math.min(1, pop.life * 1.35)
      ctx.font = '700 12px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = pop.color
      ctx.fillText(pop.text, pop.x, pop.y)
    }
    ctx.globalAlpha = 1

    // 6. Subtle Minimal Horizon Progress Counter (top-left)
    const nextSanctuary = 10 - (chainCountRef.current % 10)
    ctx.font = '600 10px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.fillStyle = 'rgba(248, 250, 252, 0.86)'
    ctx.fillText(`ISLANDS ${chainCountRef.current}   ·   SANCTUARY IN ${nextSanctuary}`, 20, 26)
  }, [drawIsland])

  useEffect(() => {
    const img = new Image()
    img.onload = () => drawFrame()
    img.src = skyHopperBg
    bgImgRef.current = img
  }, [drawFrame])

  const advanceToNextIsland = useCallback(
    (actions: GameEngineActions, completedByTyping: boolean) => {
      const islands = islandsRef.current
      const prevIdx = activeIdxRef.current
      const prevIsland = islands[prevIdx]
      const nextIsland = islands[prevIdx + 1]
      if (!prevIsland || !nextIsland) return

      const rect = canvasRef.current?.getBoundingClientRect()
      const baseDeckY = (rect?.height ?? 500) * 0.59

      // Record leap takeoff point in world-space X and screen Y
      leapFromXRef.current = prevIsland.index * ISLAND_SPACING + prevIsland.width * 0.34
      leapFromYRef.current = baseDeckY + prevIsland.yOffset - 4
      leapProgressRef.current = 0

      // Append a brand-new linked island to the horizon and prune far-past islands
      const lastIsl = islands[islands.length - 1]
      const newWord = pickLinkedWord(actions, lastIsl.word)
      islands.push(buildIsland(nextIdRef.current++, lastIsl.index + 1, newWord))

      activeIdxRef.current = prevIdx + 1
      if (activeIdxRef.current > 1) {
        islands.shift()
        activeIdxRef.current -= 1
      }

      const activeIsl = islands[activeIdxRef.current]
      targetCameraXRef.current = activeIsl.index * ISLAND_SPACING
      typedRef.current = 0
      runnerLocalXRef.current = -activeIsl.width * 0.34

      const level = actions.getMetrics().level
      const dur = computeFuseDuration(activeIsl.word.length, level)
      fuseRef.current = dur
      maxFuseRef.current = dur

      if (completedByTyping) {
        chainCountRef.current += 1
        const bonus = Math.round((fuseRef.current / Math.max(1, maxFuseRef.current)) * 14)
        actions.completeWord(prevIsland.word, bonus)

        const takeoffScreenX = (rect?.width ?? 900) * 0.34 + prevIsland.width * 0.34
        spawnBurst(
          takeoffScreenX,
          baseDeckY + prevIsland.yOffset - 6,
          ['#fde047', '#34d399', '#ffffff'],
          16,
          120
        )
        spawnPopup(
          takeoffScreenX,
          baseDeckY + prevIsland.yOffset - 56,
          `LEAP +${10 + bonus}`,
          '#fde047'
        )

        if (activeIsl.isSanctuary) {
          actions.gainLife(1, 'SKY SANCTUARY +1')
          spawnPopup(
            (rect?.width ?? 900) * 0.5,
            baseDeckY - 90,
            'SKY SANCTUARY +1 SHIELD',
            '#fef08a'
          )
        }
      }
    },
    [computeFuseDuration, pickLinkedWord, spawnBurst, spawnPopup]
  )

  const engine = useGameEngine({
    gameId: 'word-chain',
    initialLives: 3,
    onReset: (actions) => {
      initWorld(actions)
      drawFrame()
    },
    onStart: (actions) => {
      if (islandsRef.current.length < 3) {
        initWorld(actions)
      }
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      missShakeRef.current = Math.max(0, missShakeRef.current - dt)

      // Smooth camera glide to active island
      cameraXRef.current += (targetCameraXRef.current - cameraXRef.current) * Math.min(1, dt * 6.5)

      // Parabolic leap animation progress
      if (leapProgressRef.current < 1) {
        leapProgressRef.current = Math.min(1, leapProgressRef.current + dt * 2.45)
        if (leapProgressRef.current >= 1) {
          const rect = canvasRef.current?.getBoundingClientRect()
          const cur = islandsRef.current[activeIdxRef.current]
          if (rect && cur) {
            spawnBurst(
              rect.width * 0.34 - cur.width * 0.34,
              rect.height * 0.59 + cur.yOffset - 2,
              ['#4ade80', '#e2e8f0'],
              10,
              210
            )
          }
        }
      }

      // Smooth sprint slide along active island as letters are typed
      const cur = islandsRef.current[activeIdxRef.current]
      if (cur) {
        const ratio = cur.word.length > 0 ? typedRef.current / cur.word.length : 0
        const targetLocalX = -cur.width * 0.34 + ratio * (cur.width * 0.68)
        runnerLocalXRef.current += (targetLocalX - runnerLocalXRef.current) * Math.min(1, dt * 11)

        // Island stability countdown (pauses briefly while mid-air leaping)
        if (leapProgressRef.current >= 0.85) {
          fuseRef.current -= dt
          // Crumbling pebbles when rock is nearly unstable
          if (fuseRef.current / maxFuseRef.current < 0.32 && Math.random() < 0.25) {
            const rect = canvasRef.current?.getBoundingClientRect()
            if (rect) {
              particlesRef.current.push({
                x: rect.width * 0.34 + (Math.random() - 0.5) * cur.width * 0.7,
                y: rect.height * 0.59 + cur.yOffset + 22,
                vx: (Math.random() - 0.5) * 28,
                vy: 45 + Math.random() * 65,
                life: 0.7,
                maxLife: 0.7,
                size: 2.5 + Math.random() * 2.5,
                color: '#64748b',
                gravity: 340
              })
            }
          }

          if (fuseRef.current <= 0) {
            const rect = canvasRef.current?.getBoundingClientRect()
            if (rect) {
              spawnBurst(
                rect.width * 0.34,
                rect.height * 0.59 + cur.yOffset + 12,
                ['#94a3b8', '#f43f5e', '#475569'],
                20,
                320
              )
              spawnPopup(rect.width * 0.34, rect.height * 0.59 - 44, 'ISLAND CRUMBLED', '#fb7185')
            }
            const alive = actions.loseLife(1)
            if (alive) {
              advanceToNextIsland(actions, false)
            }
          }
        }
      }

      // Particles & popups update
      particlesRef.current = particlesRef.current
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vy: p.vy + p.gravity * dt,
          life: p.life - dt
        }))
        .filter((p) => p.life > 0)

      popupsRef.current = popupsRef.current
        .map((f) => ({ ...f, y: f.y - 28 * dt, life: f.life - dt }))
        .filter((f) => f.life > 0)

      drawFrame()
    },
    onKey: (char, actions) => {
      const cur = islandsRef.current[activeIdxRef.current]
      if (!cur) return
      const expected = cur.word[typedRef.current]
      if (!expected) return

      if (char.toLowerCase() === expected.toLowerCase()) {
        typedRef.current += 1
        actions.registerHit()

        // Grass sprint dust kick on every keystroke
        const rect = canvasRef.current?.getBoundingClientRect()
        if (rect) {
          spawnBurst(
            rect.width * 0.34 + runnerLocalXRef.current - 6,
            rect.height * 0.59 + cur.yOffset - 2,
            ['#4ade80', '#fef08a'],
            4,
            160
          )
        }

        if (typedRef.current >= cur.word.length) {
          advanceToNextIsland(actions, true)
        }
      } else {
        missShakeRef.current = 0.24
        actions.registerMiss()
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Type each floating island’s word to leap across the golden letter bridge"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
