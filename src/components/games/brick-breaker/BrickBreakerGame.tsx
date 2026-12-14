/**
 * Brickstorm — High-craft Canvas 2D sci-fi energy Arkanoid / Brick Breaker.
 * Features framed arena rails, multi-tier beveled crystal/alloy bricks with
 * fracture cracks on damaged armor, sculpted metallic hover-paddle craft with
 * plasma bumper strip & side thrusters, accurate axis-aware ball reflection,
 * multi-ball / wide-paddle / bonus capsules, ribbon comet trails, and floating
 * combo popups.
 */

import { useCallback, useEffect, useRef } from 'react'
import { fitCanvasToContainer, readCanvasPalette, useGameEngine } from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import aegisFleetBg from '../../../assets/images/aegis_fleet_bg_1797212958587.jpg'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface Brick {
  col: number
  row: number
  hp: number
  maxHp: number
  tier: 'ruby' | 'amber' | 'emerald' | 'cyan'
  hitFlash: number
}

interface Ball {
  x: number
  y: number
  vx: number
  vy: number
  trail: { x: number; y: number }[]
}

interface Shard {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vrot: number
  life: number
  size: number
  color: string
}

interface Capsule {
  x: number
  y: number
  kind: 'wide' | 'multi' | 'bonus'
}

interface Popup {
  x: number
  y: number
  text: string
  life: number
  color: string
}

const COLS = 10
const ROWS = 5
const BALL_R = 7.5

const TIER_COLORS: Record<
  Brick['tier'],
  { top: string; base: string; edge: string; glow: string }
> = {
  ruby: { top: '#fb7185', base: '#e11d48', edge: '#881337', glow: 'rgba(244, 63, 94, 0.35)' },
  amber: { top: '#fcd34d', base: '#f59e0b', edge: '#92400e', glow: 'rgba(245, 158, 11, 0.32)' },
  cyan: { top: '#67e8f9', base: '#06b6d4', edge: '#155e75', glow: 'rgba(6, 182, 212, 0.3)' },
  emerald: { top: '#6ee7b7', base: '#10b981', edge: '#065f46', glow: 'rgba(16, 185, 129, 0.3)' }
}

const ROW_TIERS: Brick['tier'][] = ['ruby', 'amber', 'amber', 'cyan', 'emerald']

export default function BrickBreakerGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('brick-breaker')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const backdropImgRef = useBackdropImage(aegisFleetBg)
  const bricksRef = useRef<Brick[]>([])
  const ballsRef = useRef<Ball[]>([])
  const shardsRef = useRef<Shard[]>([])
  const capsulesRef = useRef<Capsule[]>([])
  const popupsRef = useRef<Popup[]>([])
  const paddleXRef = useRef(0.5)
  const wideTimerRef = useRef(0)
  const paddleGlowRef = useRef(0)
  const keysRef = useRef({ left: false, right: false })
  const waveRef = useRef(1)
  const clockRef = useRef(0)

  const buildBricks = useCallback((wave: number) => {
    const list: Brick[] = []
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        // Architectural wave patterns on higher waves (leave clean gaps for trick shots)
        if (wave % 2 === 0 && r === 2 && (c === 0 || c === COLS - 1)) continue
        if (wave >= 3 && r === 4 && (c === 4 || c === 5)) continue
        const armored = r === 0 || (r === 1 && wave >= 2)
        const hp = r === 0 && wave >= 3 ? 3 : armored ? 2 : 1
        list.push({
          col: c,
          row: r,
          hp,
          maxHp: hp,
          tier: ROW_TIERS[r % ROW_TIERS.length],
          hitFlash: 0
        })
      }
    }
    bricksRef.current = list
  }, [])

  const spawnBall = useCallback((wave: number, xOverride?: number, yOverride?: number) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    const w = rect?.width ?? 820
    const h = rect?.height ?? 480
    const speedBoost = 1 + Math.min(0.6, (wave - 1) * 0.08)
    const angle = (Math.random() > 0.5 ? 1 : -1) * (0.42 + Math.random() * 0.25)
    const speed = 355 * speedBoost
    return {
      x: xOverride ?? w * paddleXRef.current,
      y: yOverride ?? h - 62,
      vx: Math.sin(angle) * speed,
      vy: -Math.cos(angle) * speed,
      trail: []
    }
  }, [])

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = true
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = true
    }
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = false
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = false
    }
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
    }
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const palette = readCanvasPalette()
    const t = clockRef.current
    ctx.clearRect(0, 0, width, height)

    // Photorealistic orbital sci-fi backdrop + batched perspective deck grid (1 draw call)
    drawCoverBackdrop(ctx, backdropImgRef.current, width, height, {
      fallbackTop: palette.bg,
      fallbackBottom: palette.surface,
      scrimTop: 0.62,
      scrimBottom: 0.78,
      vignetteStrength: 0.42
    })

    ctx.strokeStyle = `${palette.line}32`
    ctx.lineWidth = 1
    const gridStep = 44
    ctx.beginPath()
    for (let x = gridStep; x < width; x += gridStep) {
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
    }
    for (let y = gridStep; y < height; y += gridStep) {
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
    }
    ctx.stroke()

    // Side & top metallic bumper rails
    const railW = 6
    ctx.fillStyle = palette.elevated
    ctx.fillRect(0, 0, railW, height)
    ctx.fillRect(width - railW, 0, railW, height)
    ctx.fillRect(0, 0, width, railW)
    ctx.fillStyle = `${palette.accent}55`
    ctx.fillRect(railW - 1.5, 0, 1.5, height)
    ctx.fillRect(width - railW, 0, 1.5, height)
    ctx.fillRect(0, railW - 1.5, width, 1.5)

    // Subtle wave readout
    ctx.font = '700 10px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.fillStyle = palette.sub
    ctx.fillText(`SECTOR WAVE ${waveRef.current}`, 18, 24)
    if (wideTimerRef.current > 0) {
      ctx.textAlign = 'right'
      ctx.fillStyle = '#34d399'
      ctx.fillText(`WIDE SHIELD ${wideTimerRef.current.toFixed(1)}s`, width - 18, 24)
    }

    // ── Multi-tier beveled crystal/alloy bricks ──
    const padX = 28
    const gap = 7
    const brickW = (width - padX * 2 - gap * (COLS - 1)) / COLS
    const brickH = Math.min(26, Math.max(19, height * 0.052))
    const topY = 40

    for (const b of bricksRef.current) {
      const bx = padX + b.col * (brickW + gap)
      const by = topY + b.row * (brickH + gap)
      const theme = TIER_COLORS[b.tier]

      // Subtle brick drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
      ctx.beginPath()
      ctx.roundRect(bx + 1, by + 3, brickW, brickH, 6)
      ctx.fill()

      // Crisp zero-allocation beveled alloy body + bottom shadow rim + top crystal facet
      ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : theme.base
      ctx.beginPath()
      ctx.roundRect(bx, by, brickW, brickH, 6)
      ctx.fill()

      ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : theme.edge
      ctx.fillRect(bx + 2, by + brickH - 4, brickW - 4, 3.5)

      ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : theme.top
      ctx.fillRect(bx + 2, by + 1, brickW - 4, 4.5)

      // Inner crystal facet sheen
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'
      ctx.beginPath()
      ctx.roundRect(bx + 3, by + 2.5, brickW - 6, 4, 2)
      ctx.fill()

      // Armored metallic rim & rivets for multi-HP bricks
      if (b.maxHp > 1) {
        ctx.strokeStyle = b.hp > 1 ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.18)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.roundRect(bx + 0.75, by + 0.75, brickW - 1.5, brickH - 1.5, 5.5)
        ctx.stroke()

        // Rivet pips showing remaining armor
        ctx.fillStyle = 'rgba(255,255,255,0.75)'
        for (let p = 0; p < b.hp; p += 1) {
          ctx.beginPath()
          ctx.arc(
            bx + brickW / 2 + (p - (b.hp - 1) / 2) * 8,
            by + brickH * 0.64,
            1.8,
            0,
            Math.PI * 2
          )
          ctx.fill()
        }

        // Fracture crack overlay once chipped
        if (b.hp < b.maxHp) {
          ctx.strokeStyle = 'rgba(9, 13, 22, 0.78)'
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(bx + brickW * 0.28, by + 2)
          ctx.lineTo(bx + brickW * 0.44, by + brickH * 0.5)
          ctx.lineTo(bx + brickW * 0.36, by + brickH * 0.75)
          ctx.lineTo(bx + brickW * 0.56, by + brickH - 2)
          ctx.stroke()
        }
      }
    }

    // ── Falling Power-Up Capsules ──
    ctx.font = '700 9px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const cap of capsulesRef.current) {
      const capColor =
        cap.kind === 'wide' ? '#10b981' : cap.kind === 'multi' ? '#38bdf8' : '#fbbf24'
      const glow = ctx.createRadialGradient(cap.x, cap.y, 2, cap.x, cap.y, 22)
      glow.addColorStop(0, `${capColor}55`)
      glow.addColorStop(1, 'transparent')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(cap.x, cap.y, 22, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#0f172a'
      ctx.strokeStyle = capColor
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.roundRect(cap.x - 22, cap.y - 10, 44, 20, 10)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = capColor
      ctx.fillText(
        cap.kind === 'wide' ? 'WIDE' : cap.kind === 'multi' ? '×2 BALL' : '+50',
        cap.x,
        cap.y + 0.5
      )
    }

    // ── Shattered Brick Shards ──
    for (const s of shardsRef.current) {
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.rotate(s.rot)
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life * 2.1)
      ctx.fillRect(-s.size / 2, -s.size / 2, s.size, s.size * 0.7)
      ctx.restore()
    }
    ctx.globalAlpha = 1

    // ── Sculpted Sci-Fi Hover Paddle Craft ──
    const baseW = Math.min(138, width * 0.175)
    const paddleW = wideTimerRef.current > 0 ? baseW * 1.42 : baseW
    const paddleH = 15
    const paddleY = height - 38
    const px = paddleXRef.current * width - paddleW / 2
    const activeColor = wideTimerRef.current > 0 ? '#10b981' : palette.accent

    // Hover thruster glow beneath paddle
    const hoverGlow = ctx.createRadialGradient(
      paddleXRef.current * width,
      paddleY + paddleH + 4,
      6,
      paddleXRef.current * width,
      paddleY + paddleH + 4,
      paddleW * 0.6
    )
    hoverGlow.addColorStop(0, `${activeColor}48`)
    hoverGlow.addColorStop(1, 'transparent')
    ctx.fillStyle = hoverGlow
    ctx.beginPath()
    ctx.ellipse(
      paddleXRef.current * width,
      paddleY + paddleH + 4,
      paddleW * 0.55,
      11,
      0,
      0,
      Math.PI * 2
    )
    ctx.fill()

    // Impact pulse ring
    if (paddleGlowRef.current > 0) {
      ctx.strokeStyle = activeColor
      ctx.globalAlpha = paddleGlowRef.current * 0.75
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.roundRect(px - 5, paddleY - 4, paddleW + 10, paddleH + 8, 10)
      ctx.stroke()
      ctx.globalAlpha = 1
    }

    // Metallic chassis hull
    const hullGrad = ctx.createLinearGradient(px, paddleY, px, paddleY + paddleH)
    hullGrad.addColorStop(0, '#475569')
    hullGrad.addColorStop(0.45, '#1e293b')
    hullGrad.addColorStop(1, '#0f172a')
    ctx.fillStyle = hullGrad
    ctx.strokeStyle = '#94a3b8'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.roundRect(px, paddleY, paddleW, paddleH, 7.5)
    ctx.fill()
    ctx.stroke()

    // Left & right armored bumper end-caps
    ctx.fillStyle = activeColor
    ctx.beginPath()
    ctx.roundRect(px + 1, paddleY + 1, 13, paddleH - 2, [6.5, 2, 2, 6.5])
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(px + paddleW - 14, paddleY + 1, 13, paddleH - 2, [2, 6.5, 6.5, 2])
    ctx.fill()

    // Glowing plasma deflector bar along top center
    ctx.fillStyle = activeColor
    ctx.beginPath()
    ctx.roundRect(px + 18, paddleY + 2, paddleW - 36, 4.5, 2.2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)'
    ctx.beginPath()
    ctx.roundRect(px + 24, paddleY + 2.6, paddleW - 48, 1.8, 1)
    ctx.fill()

    // Subtle underside micro-thruster flames
    const thrFlicker = 4 + Math.sin(t * 45) * 1.8
    ctx.fillStyle = `${activeColor}cc`
    for (const tx of [px + 24, px + paddleW - 24]) {
      ctx.beginPath()
      ctx.moveTo(tx - 4, paddleY + paddleH)
      ctx.lineTo(tx + 4, paddleY + paddleH)
      ctx.lineTo(tx, paddleY + paddleH + thrFlicker)
      ctx.closePath()
      ctx.fill()
    }

    // ── Glowing Plasma Balls + Smooth Ribbon Trails ──
    for (const ball of ballsRef.current) {
      ball.trail.forEach((pt, idx) => {
        const ratio = (idx + 1) / ball.trail.length
        ctx.fillStyle = palette.accent
        ctx.globalAlpha = ratio * 0.36
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, 1.8 + ratio * (BALL_R * 0.75), 0, Math.PI * 2)
        ctx.fill()
      })
      ctx.globalAlpha = 1

      const aura = ctx.createRadialGradient(ball.x, ball.y, 2, ball.x, ball.y, BALL_R * 2.2)
      aura.addColorStop(0, `${palette.accent}65`)
      aura.addColorStop(1, 'transparent')
      ctx.fillStyle = aura
      ctx.beginPath()
      ctx.arc(ball.x, ball.y, BALL_R * 2.2, 0, Math.PI * 2)
      ctx.fill()

      const orbGrad = ctx.createRadialGradient(
        ball.x - 2.2,
        ball.y - 2.2,
        1,
        ball.x,
        ball.y,
        BALL_R
      )
      orbGrad.addColorStop(0, '#ffffff')
      orbGrad.addColorStop(0.55, palette.accent)
      orbGrad.addColorStop(1, '#ffffff')
      ctx.fillStyle = orbGrad
      ctx.beginPath()
      ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2)
      ctx.fill()
    }

    // Floating score popups
    ctx.font = '700 11px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'center'
    for (const p of popupsRef.current) {
      ctx.fillStyle = p.color
      ctx.globalAlpha = Math.max(0, p.life * 1.5)
      ctx.fillText(p.text, p.x, p.y)
    }
    ctx.globalAlpha = 1
  }, [])

  const engine = useGameEngine({
    gameId: 'brick-breaker',
    initialLives: 3,
    onReset: () => {
      waveRef.current = 1
      paddleXRef.current = 0.5
      wideTimerRef.current = 0
      paddleGlowRef.current = 0
      shardsRef.current = []
      capsulesRef.current = []
      popupsRef.current = []
      clockRef.current = 0
      buildBricks(1)
      ballsRef.current = [spawnBall(1)]
      drawFrame()
    },
    onStart: () => {
      buildBricks(1)
      ballsRef.current = [spawnBall(1)]
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      const rect = canvasRef.current?.getBoundingClientRect()
      const width = rect?.width ?? 820
      const height = rect?.height ?? 480
      const baseW = Math.min(138, width * 0.175)
      const paddleW = wideTimerRef.current > 0 ? baseW * 1.42 : baseW
      const paddleY = height - 38
      const railW = 6

      wideTimerRef.current = Math.max(0, wideTimerRef.current - dt)
      paddleGlowRef.current = Math.max(0, paddleGlowRef.current - dt * 3.5)

      const minRatio = (paddleW / 2 + railW + 4) / width
      const maxRatio = 1 - minRatio
      if (keysRef.current.left) {
        paddleXRef.current = Math.max(minRatio, paddleXRef.current - dt * 1.05)
      }
      if (keysRef.current.right) {
        paddleXRef.current = Math.min(maxRatio, paddleXRef.current + dt * 1.05)
      }

      const pCenter = paddleXRef.current * width

      // Update bricks flash
      for (const b of bricksRef.current) {
        if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 6)
      }

      // Catch falling power-up capsules
      const keptCaps: Capsule[] = []
      for (const cap of capsulesRef.current) {
        cap.y += 165 * dt
        if (
          cap.y + 10 >= paddleY &&
          cap.y - 10 <= paddleY + 16 &&
          Math.abs(cap.x - pCenter) <= paddleW / 2 + 20
        ) {
          if (cap.kind === 'wide') {
            wideTimerRef.current = 10
            popupsRef.current.push({
              x: cap.x,
              y: paddleY - 12,
              text: 'WIDE PADDLE!',
              life: 0.9,
              color: '#34d399'
            })
          } else if (cap.kind === 'multi') {
            if (ballsRef.current.length < 4) {
              ballsRef.current.push(spawnBall(waveRef.current, pCenter, paddleY - 14))
            }
            popupsRef.current.push({
              x: cap.x,
              y: paddleY - 12,
              text: 'MULTI-BALL!',
              life: 0.9,
              color: '#38bdf8'
            })
          } else {
            actions.completeWord('bonus', 50)
            popupsRef.current.push({
              x: cap.x,
              y: paddleY - 12,
              text: '+50 BONUS',
              life: 0.9,
              color: '#fbbf24'
            })
          }
          actions.registerHit()
          continue
        }
        if (cap.y < height + 24) keptCaps.push(cap)
      }
      capsulesRef.current = keptCaps

      // Update all balls & collisions
      const padX = 28
      const gap = 7
      const brickW = (width - padX * 2 - gap * (COLS - 1)) / COLS
      const brickH = Math.min(26, Math.max(19, height * 0.052))
      const topY = 40

      const survivingBalls: Ball[] = []
      for (const ball of ballsRef.current) {
        const prevX = ball.x
        const prevY = ball.y
        ball.x += ball.vx * dt
        ball.y += ball.vy * dt

        ball.trail.push({ x: ball.x, y: ball.y })
        if (ball.trail.length > 12) ball.trail.shift()

        // Wall reflections (respecting bumper rails)
        if (ball.x < railW + BALL_R) {
          ball.x = railW + BALL_R
          ball.vx = Math.abs(ball.vx)
        } else if (ball.x > width - railW - BALL_R) {
          ball.x = width - railW - BALL_R
          ball.vx = -Math.abs(ball.vx)
        }
        if (ball.y < railW + BALL_R) {
          ball.y = railW + BALL_R
          ball.vy = Math.abs(ball.vy)
        }

        // Prevent stuck horizontal loops
        if (Math.abs(ball.vy) < 95) {
          ball.vy = (ball.vy >= 0 ? 1 : -1) * 115
        }

        // Paddle reflection
        if (
          ball.vy > 0 &&
          ball.y + BALL_R >= paddleY &&
          ball.y - BALL_R <= paddleY + 15 &&
          Math.abs(ball.x - pCenter) <= paddleW / 2 + BALL_R
        ) {
          const offset = Math.max(-1, Math.min(1, (ball.x - pCenter) / (paddleW / 2)))
          const speed = Math.min(540, Math.hypot(ball.vx, ball.vy) * 1.012)
          const angle = offset * 1.08
          ball.vx = Math.sin(angle) * speed
          ball.vy = -Math.max(185, Math.cos(angle) * speed)
          ball.y = paddleY - BALL_R - 1
          paddleGlowRef.current = 1
          actions.registerHit()
        }

        // Axis-aware Brick collisions
        const remaining: Brick[] = []
        let hitBrick = false
        for (const b of bricksRef.current) {
          const bx = padX + b.col * (brickW + gap)
          const by = topY + b.row * (brickH + gap)
          if (
            !hitBrick &&
            ball.x + BALL_R > bx &&
            ball.x - BALL_R < bx + brickW &&
            ball.y + BALL_R > by &&
            ball.y - BALL_R < by + brickH
          ) {
            hitBrick = true
            // Determine whether ball hit left/right edge vs top/bottom edge
            const wasLeftOrRight = prevX + BALL_R <= bx + 2 || prevX - BALL_R >= bx + brickW - 2
            const wasAboveOrBelow = prevY + BALL_R <= by + 2 || prevY - BALL_R >= by + brickH - 2
            if (wasLeftOrRight && !wasAboveOrBelow) {
              ball.vx = -ball.vx
            } else {
              ball.vy = -ball.vy
            }

            b.hp -= 1
            b.hitFlash = 1
            const color = TIER_COLORS[b.tier].top
            for (let i = 0; i < 9; i += 1) {
              shardsRef.current.push({
                x: bx + brickW / 2 + (Math.random() - 0.5) * brickW * 0.5,
                y: by + brickH / 2,
                vx: (Math.random() - 0.5) * 210,
                vy: -40 + (Math.random() - 0.5) * 180,
                rot: Math.random() * Math.PI,
                vrot: (Math.random() - 0.5) * 10,
                life: 0.48,
                size: 4 + Math.random() * 4,
                color
              })
            }

            if (b.hp <= 0) {
              actions.registerHit()
              const pts = b.maxHp > 1 ? 18 : 10
              actions.completeWord('brick', pts)
              popupsRef.current.push({
                x: bx + brickW / 2,
                y: by + brickH / 2,
                text: `+${pts}`,
                life: 0.55,
                color
              })
              if (Math.random() < 0.18) {
                const roll = Math.random()
                capsulesRef.current.push({
                  x: bx + brickW / 2,
                  y: by + brickH / 2,
                  kind: roll < 0.42 ? 'wide' : roll < 0.72 ? 'multi' : 'bonus'
                })
              }
              continue
            }
          }
          remaining.push(b)
        }
        bricksRef.current = remaining

        if (ball.y <= height + 18) {
          survivingBalls.push(ball)
        }
      }
      ballsRef.current = survivingBalls

      if (bricksRef.current.length === 0) {
        waveRef.current += 1
        buildBricks(waveRef.current)
        ballsRef.current = [spawnBall(waveRef.current)]
        popupsRef.current.push({
          x: width / 2,
          y: height * 0.45,
          text: `WAVE ${waveRef.current}`,
          life: 1.1,
          color: readCanvasPalette().accent
        })
      }

      if (ballsRef.current.length === 0) {
        const ended = actions.loseLife(1)
        if (!ended) ballsRef.current = [spawnBall(waveRef.current)]
      }

      shardsRef.current = shardsRef.current
        .map((s) => ({
          ...s,
          x: s.x + s.vx * dt,
          y: s.y + s.vy * dt,
          vy: s.vy + 260 * dt,
          rot: s.rot + s.vrot * dt,
          life: s.life - dt
        }))
        .filter((s) => s.life > 0)

      popupsRef.current = popupsRef.current
        .map((p) => ({ ...p, y: p.y - 42 * dt, life: p.life - dt }))
        .filter((p) => p.life > 0)

      drawFrame()
    },
    onKey: () => undefined,
    onSpecialKey: () => undefined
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
      footerHint="Move hover-paddle with ← / →, A / D, or mouse · catch WIDE, ×2 BALL & +50 capsules"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block h-full w-full cursor-none"
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          if (rect.width > 0) {
            paddleXRef.current = Math.max(
              0.08,
              Math.min(0.92, (event.clientX - rect.left) / rect.width)
            )
          }
        }}
      />
    </GameShell>
  )
}
