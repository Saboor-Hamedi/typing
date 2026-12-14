/**
 * Shared DRY Canvas 2D Game-Feel & Effects Engine (`CanvasFxSystem`) +
 * unified word-plaque renderer (`drawWordPlaque`).
 *
 * Centralizes particle bursts, spinning gold loot coins, crescent blade slash
 * arcs, shockwave rings, shadowed floating popups, directional camera recoil,
 * and tactile 35-55ms hit-stop freeze frames across all TypingZone games.
 */

export type FxParticleKind = 'spark' | 'coin' | 'dust' | 'ember' | 'casing' | 'splash'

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
  rot?: number
  vrot?: number
}

interface FxBullet {
  startX: number
  startY: number
  x: number
  y: number
  prevX: number
  prevY: number
  targetX: number
  targetY: number
  elapsed: number
  duration: number
  arcHeight: number
  angle: number
  color: string
  tipColor: string
  caliber: number
  trailLen: number
  impactSparks: number
  impactKind: 'spark' | 'splash'
}

interface FxMuzzleFlash {
  x: number
  y: number
  angle: number
  life: number
  maxLife: number
  color: string
  size: number
}

interface FxLetterShard {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vrot: number
  char: string
  color: string
  life: number
  maxLife: number
  fontSize: number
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

export interface BulletOptions {
  x: number
  y: number
  targetX: number
  targetY: number
  speed?: number
  color?: string
  tipColor?: string
  caliber?: number
  trailLen?: number
  arcHeight?: number
  muzzleFlash?: boolean
  ejectCasing?: boolean
  impactSparks?: number
  impactKind?: 'spark' | 'splash'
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

const MAX_PARTICLES = 210

export class CanvasFxSystem {
  private particles: FxParticle[] = []
  private bullets: FxBullet[] = []
  private muzzleFlashes: FxMuzzleFlash[] = []
  private letterShards: FxLetterShard[] = []
  private slashes: FxSlash[] = []
  private rings: FxRing[] = []
  private popups: FxPopup[] = []

  private shakeMag = 0
  private recoilX = 0
  private recoilY = 0
  private hitStopTimer = 0

  reset(): void {
    this.particles = []
    this.bullets = []
    this.muzzleFlashes = []
    this.letterShards = []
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

  /** Emit a burst of sparks, dust, embers, ocean water plumes, or spinning coins. */
  burst(x: number, y: number, colors: string | string[], opts: BurstOptions = {}): void {
    const palette = Array.isArray(colors) ? colors : [colors]
    const kind = opts.kind ?? 'spark'
    const count = opts.count ?? 14
    const speedMin = opts.speedMin ?? (kind === 'coin' ? 95 : kind === 'splash' ? 65 : 55)
    const speedMax = opts.speedMax ?? (kind === 'coin' ? 220 : kind === 'splash' ? 210 : 180)
    const gravity =
      opts.gravity ??
      (kind === 'coin' ? 460 : kind === 'splash' ? 390 : kind === 'ember' ? -50 : 210)
    const drag = opts.drag ?? (kind === 'dust' ? 0.91 : kind === 'splash' ? 0.96 : 0.97)
    const sizeMin = opts.sizeMin ?? (kind === 'coin' ? 4.8 : kind === 'splash' ? 2.4 : 2)
    const sizeMax = opts.sizeMax ?? (kind === 'coin' ? 5.6 : kind === 'splash' ? 5.2 : 4.2)
    const upwardBias = opts.upwardBias ?? (kind === 'coin' ? 90 : kind === 'splash' ? 145 : 25)
    const lifeMin = opts.lifeMin ?? (kind === 'coin' ? 0.78 : kind === 'splash' ? 0.4 : 0.3)
    const lifeMax = opts.lifeMax ?? (kind === 'coin' ? 1.18 : kind === 'splash' ? 0.75 : 0.58)

    for (let i = 0; i < count; i += 1) {
      const ang =
        kind === 'coin'
          ? -Math.PI * 0.15 - Math.random() * Math.PI * 0.7
          : kind === 'splash'
            ? -Math.PI * 0.32 - Math.random() * Math.PI * 0.36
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

  /** Fire a small real physical bullet or arcing artillery shell from muzzle to target. */
  fireBullet(opts: BulletOptions): void {
    const dx = opts.targetX - opts.x
    const dy = opts.targetY - opts.y
    const dist = Math.hypot(dx, dy) || 1
    const speed = opts.speed ?? 1950
    const duration = Math.max(0.045, dist / speed)
    const arcHeight = opts.arcHeight ?? 0
    const initAngle = Math.atan2(dy - arcHeight * 2.2, dx)
    const color = opts.color ?? '#fbbf24'
    const tipColor = opts.tipColor ?? '#fffbeb'
    const caliber = opts.caliber ?? 1

    this.bullets.push({
      startX: opts.x,
      startY: opts.y,
      x: opts.x,
      y: opts.y,
      prevX: opts.x,
      prevY: opts.y,
      targetX: opts.targetX,
      targetY: opts.targetY,
      elapsed: 0,
      duration,
      arcHeight,
      angle: initAngle,
      color,
      tipColor,
      caliber,
      trailLen: opts.trailLen ?? 16 * caliber,
      impactSparks: opts.impactSparks ?? 5,
      impactKind: opts.impactKind ?? 'spark'
    })

    if (opts.muzzleFlash !== false) {
      this.muzzleFlashes.push({
        x: opts.x,
        y: opts.y,
        angle: initAngle,
        life: 0.065,
        maxLife: 0.065,
        color,
        size: 8.5 * caliber
      })
    }

    if (opts.ejectCasing !== false) {
      const ejectAng = initAngle - Math.PI * 0.55 + (Math.random() - 0.5) * 0.45
      const ejectSpd = 68 + Math.random() * 55
      this.particles.push({
        x: opts.x - Math.cos(initAngle) * 6,
        y: opts.y - Math.sin(initAngle) * 6,
        vx: Math.cos(ejectAng) * ejectSpd,
        vy: Math.sin(ejectAng) * ejectSpd - 38,
        life: 0.46,
        maxLife: 0.46,
        size: 3.4,
        color: '#d97706',
        kind: 'casing',
        gravity: 420,
        drag: 0.985,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 10)
      })
    }
  }

  /** Shatter a single destroyed letter cleanly upward away from the plaque (never obscures remaining letters). */
  destroyLetter(x: number, y: number, char: string, color = '#fbbf24', fontSize = 14): void {
    this.letterShards.push({
      x,
      y: y - 10,
      vx: -32 + (Math.random() - 0.5) * 58,
      vy: -88 - Math.random() * 44,
      rot: 0,
      vrot: (Math.random() - 0.5) * 8,
      char,
      color,
      life: 0.22,
      maxLife: 0.22,
      fontSize
    })
    this.burst(x, y - 10, [color, '#ffffff'], {
      count: 3,
      speedMin: 35,
      speedMax: 90,
      sizeMin: 1.3,
      sizeMax: 2.2,
      gravity: 90,
      upwardBias: 40,
      lifeMin: 0.14,
      lifeMax: 0.22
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
   * Advance camera recoil, hit-stop, bullets, and active effects.
   * Returns simulation delta-time (`0` during a brief hit-stop freeze frame).
   */
  step(dt: number): number {
    this.shakeMag = Math.max(0, this.shakeMag - dt * 4.4)
    const settle = Math.min(1, dt * 18)
    this.recoilX += (0 - this.recoilX) * settle
    this.recoilY += (0 - this.recoilY) * settle

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt)
      return 0
    }

    // Advance physical flying bullets & arcing shells
    for (let i = this.bullets.length - 1; i >= 0; i -= 1) {
      const b = this.bullets[i]
      b.elapsed += dt
      const progress = Math.min(1, b.elapsed / b.duration)
      b.prevX = b.x
      b.prevY = b.y
      b.x = b.startX + (b.targetX - b.startX) * progress
      const arcOffset = b.arcHeight > 0 ? Math.sin(progress * Math.PI) * b.arcHeight : 0
      b.y = b.startY + (b.targetY - b.startY) * progress - arcOffset
      if (b.x !== b.prevX || b.y !== b.prevY) {
        b.angle = Math.atan2(b.y - b.prevY, b.x - b.prevX)
      }

      if (progress >= 1) {
        if (b.impactSparks > 0) {
          if (b.impactKind === 'splash') {
            this.burst(b.targetX, b.targetY, ['#e0f2fe', '#7dd3fc', '#ffffff'], {
              kind: 'splash',
              count: b.impactSparks + 4
            })
          } else {
            this.burst(b.targetX, b.targetY, [b.color, '#ffffff'], {
              count: b.impactSparks,
              speedMin: 40,
              speedMax: 125,
              sizeMin: 1.3,
              sizeMax: 2.5,
              gravity: 60,
              lifeMin: 0.14,
              lifeMax: 0.24
            })
          }
        }
        this.bullets.splice(i, 1)
      }
    }

    for (let i = this.muzzleFlashes.length - 1; i >= 0; i -= 1) {
      this.muzzleFlashes[i].life -= dt
      if (this.muzzleFlashes[i].life <= 0) this.muzzleFlashes.splice(i, 1)
    }

    for (let i = this.letterShards.length - 1; i >= 0; i -= 1) {
      const sh = this.letterShards[i]
      sh.life -= dt
      if (sh.life <= 0) {
        this.letterShards.splice(i, 1)
        continue
      }
      sh.x += sh.vx * dt
      sh.y += sh.vy * dt
      sh.vy += 240 * dt
      sh.rot += sh.vrot * dt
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
      if (p.rot !== undefined && p.vrot !== undefined) {
        p.rot += p.vrot * dt
      }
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

  /**
   * Render combat world FX (shockwaves, bullets, muzzle flashes, slashes, particles, casings)
   * — call BEFORE drawing word plaques in shooting games so bullets never cover readable text.
   */
  renderCombatFx(ctx: CanvasRenderingContext2D, clock: number): void {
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

    // 2. Physical compact flying bullets & arcing shells
    for (const b of this.bullets) {
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate(b.angle)

      const trailGrad = ctx.createLinearGradient(-b.trailLen, 0, 0, 0)
      trailGrad.addColorStop(0, 'rgba(255, 255, 255, 0)')
      trailGrad.addColorStop(0.65, `${b.color}66`)
      trailGrad.addColorStop(1, b.color)
      ctx.strokeStyle = trailGrad
      ctx.lineWidth = 2.1 * b.caliber
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-b.trailLen, 0)
      ctx.lineTo(-2 * b.caliber, 0)
      ctx.stroke()

      const len = 6.2 * b.caliber
      const rad = 1.75 * b.caliber
      ctx.fillStyle = b.color
      ctx.beginPath()
      ctx.moveTo(len, 0)
      ctx.quadraticCurveTo(len * 0.35, -rad, -len * 0.55, -rad)
      ctx.lineTo(-len * 0.55, rad)
      ctx.quadraticCurveTo(len * 0.35, rad, len, 0)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = b.tipColor
      ctx.beginPath()
      ctx.ellipse(len * 0.35, 0, len * 0.38, rad * 0.48, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 3. Compact weapon muzzle flashes
    for (const mf of this.muzzleFlashes) {
      const frac = Math.max(0, mf.life / mf.maxLife)
      ctx.save()
      ctx.translate(mf.x, mf.y)
      ctx.rotate(mf.angle)
      ctx.globalAlpha = frac
      const s = mf.size * (0.65 + frac * 0.45)
      ctx.fillStyle = mf.color
      ctx.beginPath()
      ctx.moveTo(s * 1.6, 0)
      ctx.lineTo(s * 0.2, -s * 0.45)
      ctx.lineTo(s * 0.45, -s * 0.85)
      ctx.lineTo(-s * 0.1, -s * 0.25)
      ctx.lineTo(-s * 0.1, s * 0.25)
      ctx.lineTo(s * 0.45, s * 0.85)
      ctx.lineTo(s * 0.2, s * 0.45)
      ctx.closePath()
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.ellipse(s * 0.45, 0, s * 0.55, s * 0.25, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    // 4. Crescent blade slash arcs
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

    // 5. Particles, spinning gold coins, ocean spray droplets, and ejected brass casings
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
      } else if (p.kind === 'casing') {
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot ?? 0)
        ctx.fillStyle = '#f59e0b'
        ctx.fillRect(-p.size * 0.7, -p.size * 0.32, p.size * 1.4, p.size * 0.64)
        ctx.fillStyle = '#fef08a'
        ctx.fillRect(-p.size * 0.5, -p.size * 0.22, p.size * 0.9, p.size * 0.2)
      } else if (p.kind === 'splash') {
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.ellipse(p.x, p.y, p.size * 0.55, p.size * (0.85 + alpha * 0.5), 0, 0, Math.PI * 2)
        ctx.fill()
      } else {
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }
  }

  /**
   * Render foreground UI FX (upward-drifting destroyed letter shards + floating score popups)
   * — call AFTER drawing word plaques.
   */
  renderOverlayFx(ctx: CanvasRenderingContext2D): void {
    // 6. Shattered destroyed letter fragments
    for (const sh of this.letterShards) {
      const frac = Math.max(0, sh.life / sh.maxLife)
      ctx.save()
      ctx.translate(sh.x, sh.y)
      ctx.rotate(sh.rot)
      ctx.scale(0.68 + frac * 0.38, 0.68 + frac * 0.38)
      ctx.globalAlpha = frac * 0.9
      ctx.font = `700 ${sh.fontSize}px "JetBrains Mono Variable", monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = sh.color
      ctx.fillText(sh.char, 0, 0)
      ctx.restore()
    }

    // 7. Shadowed floating popups with crisp pop-in scale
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
      ctx.fillStyle = 'rgba(9, 13, 22, 0.92)'
      ctx.fillText(pop.text, 1.5, 1.5)
      ctx.fillStyle = pop.color
      ctx.fillText(pop.text, 0, 0)
      ctx.restore()
    }
    ctx.restore()
  }

  /** Render full combined FX stack (combat FX + overlay FX) for single-pass games. */
  render(ctx: CanvasRenderingContext2D, clock: number): void {
    this.renderCombatFx(ctx, clock)
    this.renderOverlayFx(ctx)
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
  /**
   * When true (shooting games), each typed letter is literally destroyed and cleared
   * from its fixed character slot while remaining letters stay rock-steady in place.
   */
  destroyTyped?: boolean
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
    bgColor = 'rgba(7, 11, 20, 0.95)',
    caption,
    captionColor = borderColor,
    timerRatio,
    timerColor = borderColor,
    fontSize = 18,
    minWidth = 120,
    highlighted = true,
    destroyTyped = false
  } = opts

  const visibleWord = destroyTyped ? word.slice(typed) : word
  if (!visibleWord) return

  ctx.save()
  ctx.font = `700 ${fontSize}px "JetBrains Mono Variable", monospace`
  // Anchor plaque width to the full word in destroyTyped mode so remaining letters NEVER shift horizontally
  const fullW = ctx.measureText(word).width
  const hasCaption = Boolean(caption)
  const hasTimer = timerRatio !== undefined
  const padX = fontSize >= 20 ? 30 : 12
  const boxW = Math.max(destroyTyped ? Math.min(minWidth, 44) : minWidth, fullW + padX * 2)
  const boxH = fontSize + (hasCaption ? 28 : 14) + (hasTimer ? 10 : 0)
  const left = x - boxW / 2
  const top = y - boxH / 2

  const radius = fontSize >= 18 ? 11 : 7

  // Grounded elevation contact shadow behind the word plaque
  ctx.fillStyle = 'rgba(2, 6, 14, 0.42)'
  ctx.beginPath()
  ctx.roundRect(left + 1, top + 3.5, boxW, boxH, radius)
  ctx.fill()

  ctx.fillStyle = bgColor
  ctx.strokeStyle = borderColor
  ctx.lineWidth = highlighted ? 1.85 : 1.2
  ctx.beginPath()
  ctx.roundRect(left, top, boxW, boxH, radius)
  ctx.fill()
  ctx.stroke()

  // Crisp top glass bevel specular rim for tactile realism
  ctx.fillStyle = highlighted ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.06)'
  ctx.beginPath()
  ctx.roundRect(left + 2, top + 1.5, boxW - 4, 2.2, 2)
  ctx.fill()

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
  const startX = x - fullW / 2

  if (destroyTyped) {
    // Destroyed letters leave clean empty space; remaining letters stay locked in their exact original columns
    const clearedOffset = typed > 0 ? ctx.measureText(word.slice(0, typed)).width : 0
    const leadX = startX + clearedOffset
    const leadChar = visibleWord[0] ?? ''
    const tailStr = visibleWord.slice(1)

    ctx.fillStyle = highlighted ? typedColor : '#ffffff'
    ctx.fillText(leadChar, leadX, textY)
    if (highlighted && leadChar) {
      const leadW = Math.max(7, ctx.measureText(leadChar).width)
      ctx.fillStyle = typedColor
      ctx.fillRect(leadX, textY + fontSize * 0.52, leadW, 2)
    }
    if (tailStr) {
      ctx.fillStyle = restColor
      ctx.fillText(tailStr, leadX + ctx.measureText(leadChar).width, textY)
    }
  } else {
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
