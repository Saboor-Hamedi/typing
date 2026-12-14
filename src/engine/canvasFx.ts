/**
 * Shared DRY Canvas 2D Game-Feel & Effects Engine (`CanvasFxSystem`) +
 * unified word-plaque renderer (`drawWordPlaque`).
 *
 * Centralizes particle bursts, spinning gold loot coins, crescent blade slash
 * arcs, shockwave rings, shadowed floating popups, directional camera recoil,
 * and tactile 35-55ms hit-stop freeze frames across all TypingZone games.
 */

export type FxParticleKind = 'spark' | 'coin' | 'dust' | 'ember'

interface FxParticle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  kind: FxParticleKind
  gravity: number
  drag: number
}

interface FxSlash {
  x: number
  y: number
  facing: 1 | -1
  life: number
  maxLife: number
  color: string
  radius: number
  width: number
}

interface FxRing {
  x: number
  y: number
  radius: number
  expandSpeed: number
  life: number
  maxLife: number
  color: string
  lineWidth: number
}

interface FxPopup {
  x: number
  y: number
  text: string
  color: string
  life: number
  maxLife: number
  big: boolean
}

export interface BurstOptions {
  count?: number
  kind?: FxParticleKind
  speedMin?: number
  speedMax?: number
  gravity?: number
  drag?: number
  sizeMin?: number
  sizeMax?: number
  upwardBias?: number
  lifeMin?: number
  lifeMax?: number
}

export interface SlashOptions {
  facing?: 1 | -1
  large?: boolean
  duration?: number
}

export interface RingOptions {
  startRadius?: number
  expandSpeed?: number
  duration?: number
  lineWidth?: number
}

const MAX_PARTICLES = 180

export class CanvasFxSystem {
  private particles: FxParticle[] = []
  private slashes: FxSlash[] = []
  private rings: FxRing[] = []
  private popups: FxPopup[] = []

  private shakeMag = 0
  private recoilX = 0
  private recoilY = 0
  private hitStopTimer = 0

  reset(): void {
    this.particles = []
    this.slashes = []
    this.rings = []
    this.popups = []
    this.shakeMag = 0
    this.recoilX = 0
    this.recoilY = 0
    this.hitStopTimer = 0
  }

  /** Trigger directional camera punch + decaying micro-shake. */
  triggerShake(intensity: number, dirX = 0, dirY = 0): void {
    this.shakeMag = Math.min(1.4, Math.max(this.shakeMag, intensity))
    this.recoilX = Math.max(-14, Math.min(14, this.recoilX + dirX * intensity * 7.5))
    this.recoilY = Math.max(-14, Math.min(14, this.recoilY + dirY * intensity * 7.5))
  }

  /** Trigger a short tactile freeze-frame (35-60ms) on heavy strikes, parries, or KOs. */
  triggerHitStop(seconds = 0.042): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, Math.min(0.08, seconds))
  }

  /** Emit a burst of sparks, dust, embers, or spinning coins. */
  burst(x: number, y: number, colors: string | string[], opts: BurstOptions = {}): void {
    const palette = Array.isArray(colors) ? colors : [colors]
    const kind = opts.kind ?? 'spark'
    const count = opts.count ?? 14
    const speedMin = opts.speedMin ?? (kind === 'coin' ? 95 : 55)
    const speedMax = opts.speedMax ?? (kind === 'coin' ? 220 : 180)
    const gravity = opts.gravity ?? (kind === 'coin' ? 460 : kind === 'ember' ? -50 : 210)
    const drag = opts.drag ?? (kind === 'dust' ? 0.91 : 0.97)
    const sizeMin = opts.sizeMin ?? (kind === 'coin' ? 4.8 : 2)
    const sizeMax = opts.sizeMax ?? (kind === 'coin' ? 5.6 : 4.2)
    const upwardBias = opts.upwardBias ?? (kind === 'coin' ? 90 : 25)
    const lifeMin = opts.lifeMin ?? (kind === 'coin' ? 0.78 : 0.3)
    const lifeMax = opts.lifeMax ?? (kind === 'coin' ? 1.18 : 0.58)

    for (let i = 0; i < count; i += 1) {
      const ang =
        kind === 'coin'
          ? -Math.PI * 0.15 - Math.random() * Math.PI * 0.7
          : Math.random() * Math.PI * 2
      const spd = speedMin + Math.random() * (speedMax - speedMin)
      const maxLife = lifeMin + Math.random() * (lifeMax - lifeMin)
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - upwardBias,
        life: maxLife,
        maxLife,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color: palette[i % palette.length],
        kind,
        gravity,
        drag
      })
    }

    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES)
    }
  }

  /** Add a luminous crescent blade / energy slash arc. */
  slash(x: number, y: number, color: string, opts: SlashOptions = {}): void {
    const large = opts.large ?? false
    const duration = opts.duration ?? (large ? 0.44 : 0.34)
    this.slashes.push({
      x,
      y,
      facing: opts.facing ?? 1,
      life: duration,
      maxLife: duration,
      color,
      radius: large ? 70 : 48,
      width: large ? 9 : 5.5
    })
  }

  /** Add an expanding shockwave or parry ring. */
  ring(x: number, y: number, color: string, opts: RingOptions = {}): void {
    const duration = opts.duration ?? 0.55
    this.rings.push({
      x,
      y,
      radius: opts.startRadius ?? 14,
      expandSpeed: opts.expandSpeed ?? 175,
      life: duration,
      maxLife: duration,
      color,
      lineWidth: opts.lineWidth ?? 3
    })
  }

  /** Spawn a crisp floating damage / bonus / combo tag. */
  popup(x: number, y: number, text: string, color: string, big = false): void {
    const duration = big ? 1.15 : 0.88
    this.popups.push({
      x,
      y,
      text,
      color,
      life: duration,
      maxLife: duration,
      big
    })
  }

  /**
   * Advance camera recoil, hit-stop, and active effects.
   * Returns simulation delta-time (`0` during a brief hit-stop freeze frame).
   */
  step(dt: number): number {
    // Camera recoil & shake always settle smoothly even during hit-stop
    this.shakeMag = Math.max(0, this.shakeMag - dt * 4.4)
    const settle = Math.min(1, dt * 18)
    this.recoilX += (0 - this.recoilX) * settle
    this.recoilY += (0 - this.recoilY) * settle

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt)
      return 0
    }

    const dragPow = dt * 60
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i]
      p.life -= dt
      if (p.life <= 0) {
        this.particles.splice(i, 1)
        continue
      }
      const damp = Math.pow(p.drag, dragPow)
      p.vx *= damp
      p.vy = p.vy * damp + p.gravity * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }

    for (let i = this.slashes.length - 1; i >= 0; i -= 1) {
      this.slashes[i].life -= dt
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1)
    }

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i]
      r.life -= dt
      r.radius += r.expandSpeed * dt
      if (r.life <= 0) this.rings.splice(i, 1)
    }

    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const pop = this.popups[i]
      pop.life -= dt
      pop.y -= (pop.big ? 44 : 36) * dt
      if (pop.life <= 0) this.popups.splice(i, 1)
    }

    return dt
  }

  /** Apply current camera shake + directional recoil offset inside a ctx.save() block. */
  applyCamera(ctx: CanvasRenderingContext2D): void {
    const jitter = this.shakeMag > 0.02 ? this.shakeMag * 6.5 : 0
    const jx = jitter ? (Math.random() - 0.5) * jitter : 0
    const jy = jitter ? (Math.random() - 0.5) * jitter : 0
    if (jx !== 0 || jy !== 0 || Math.abs(this.recoilX) > 0.05 || Math.abs(this.recoilY) > 0.05) {
      ctx.translate(this.recoilX + jx, this.recoilY + jy)
    }
  }

  /** Render shockwave rings, blade slashes, particles, and floating popups. */
  render(ctx: CanvasRenderingContext2D, clock: number): void {
    // 1. Expanding shockwave rings
    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife)
      ctx.save()
      ctx.globalAlpha = alpha * 0.85
      ctx.strokeStyle = r.color
      ctx.lineWidth = r.lineWidth * (0.45 + alpha * 0.55)
      ctx.beginPath()
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    // 2. Crescent blade slash arcs
    for (const s of this.slashes) {
      const frac = Math.max(0, s.life / s.maxLife)
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.scale(s.facing, 1)
      ctx.globalAlpha = frac
      ctx.strokeStyle = s.color
      ctx.lineWidth = s.width * frac + 1.2
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(0, 0, s.radius, -1.1, 0.92)
      ctx.stroke()

      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = Math.max(1.5, s.width * 0.34 * frac)
      ctx.beginPath()
      ctx.arc(0, 0, s.radius - 2, -0.85, 0.7)
      ctx.stroke()
      ctx.restore()
    }

    // 3. Particles & spinning gold coins
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife)
      ctx.save()
      ctx.globalAlpha = alpha
      if (p.kind === 'coin') {
        ctx.fillStyle = '#facc15'
        ctx.strokeStyle = '#92400e'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.ellipse(
          p.x,
          p.y,
          p.size,
          p.size * (0.45 + 0.55 * Math.abs(Math.sin(clock * 14 + p.x))),
          0,
          0,
          Math.PI * 2
        )
        ctx.fill()
        ctx.stroke()
      } else {
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // 4. Shadowed floating popups with crisp pop-in scale
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const pop of this.popups) {
      const frac = Math.max(0, pop.life / pop.maxLife)
      const popIn = frac > 0.85 ? 1 + (frac - 0.85) * 1.4 : 1
      ctx.save()
      ctx.translate(pop.x, pop.y)
      ctx.scale(popIn, popIn)
      ctx.globalAlpha = Math.min(1, frac * 1.6)
      ctx.font = pop.big
        ? '800 17px "JetBrains Mono Variable", monospace'
        : '700 13px "JetBrains Mono Variable", monospace'
      ctx.fillStyle = 'rgba(9, 13, 22, 0.9)'
      ctx.fillText(pop.text, 1.5, 1.5)
      ctx.fillStyle = pop.color
      ctx.fillText(pop.text, 0, 0)
      ctx.restore()
    }
    ctx.restore()
  }
}

export interface WordPlaqueOptions {
  x: number
  y: number
  word: string
  typed: number
  borderColor: string
  typedColor: string
  restColor?: string
  bgColor?: string
  caption?: string
  captionColor?: string
  timerRatio?: number
  timerColor?: string
  fontSize?: number
  minWidth?: number
  highlighted?: boolean
}

/**
 * Shared crisp high-contrast Canvas 2D word plaque used across typing combat & action games.
 */
export function drawWordPlaque(ctx: CanvasRenderingContext2D, opts: WordPlaqueOptions): void {
  const {
    x,
    y,
    word,
    typed,
    borderColor,
    typedColor,
    restColor = '#e2e8f0',
    bgColor = 'rgba(9, 13, 22, 0.90)',
    caption,
    captionColor = borderColor,
    timerRatio,
    timerColor = borderColor,
    fontSize = 18,
    minWidth = 120,
    highlighted = true
  } = opts

  ctx.save()
  ctx.font = `700 ${fontSize}px "JetBrains Mono Variable", monospace`
  const tw = ctx.measureText(word).width
  const hasCaption = Boolean(caption)
  const hasTimer = timerRatio !== undefined
  const padX = fontSize >= 20 ? 30 : 14
  const boxW = Math.max(minWidth, tw + padX * 2)
  const boxH = fontSize + (hasCaption ? 28 : 14) + (hasTimer ? 10 : 0)
  const left = x - boxW / 2
  const top = y - boxH / 2

  ctx.fillStyle = bgColor
  ctx.strokeStyle = borderColor
  ctx.lineWidth = highlighted ? 1.8 : 1.15
  ctx.beginPath()
  ctx.roundRect(left, top, boxW, boxH, fontSize >= 18 ? 11 : 6)
  ctx.fill()
  ctx.stroke()

  if (caption) {
    ctx.font = '700 9px "Inter Variable", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.fillStyle = captionColor
    ctx.fillText(caption, x, top + 7)
  }

  ctx.font = `700 ${fontSize}px "JetBrains Mono Variable", monospace`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const textY = top + (hasCaption ? 22 + fontSize * 0.45 : boxH / 2 - (hasTimer ? 3 : 0))
  const startX = x - tw / 2

  const typedStr = word.slice(0, typed)
  const curChar = word[typed] ?? ''
  const restStr = word.slice(typed + 1)

  ctx.fillStyle = typedColor
  ctx.fillText(typedStr, startX, textY)
  const curX = startX + ctx.measureText(typedStr).width

  if (curChar) {
    ctx.fillStyle = '#ffffff'
    ctx.fillText(curChar, curX, textY)
    if (highlighted) {
      const curW = Math.max(8, ctx.measureText(curChar).width)
      ctx.fillStyle = borderColor
      ctx.fillRect(curX, textY + fontSize * 0.52, curW, 2)
    }
    ctx.fillStyle = restColor
    ctx.fillText(restStr, curX + ctx.measureText(curChar).width, textY)
  }

  if (timerRatio !== undefined) {
    const barW = boxW - 24
    const barY = top + boxH - 9
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)'
    ctx.beginPath()
    ctx.roundRect(left + 12, barY, barW, 3.5, 2)
    ctx.fill()
    ctx.fillStyle = timerColor
    ctx.beginPath()
    ctx.roundRect(left + 12, barY, Math.max(0, barW * Math.min(1, timerRatio)), 3.5, 2)
    ctx.fill()
  }

  ctx.restore()
}
