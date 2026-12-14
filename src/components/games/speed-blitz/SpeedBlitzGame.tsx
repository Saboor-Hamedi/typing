/**
 * Zombie Outbreak (id: 'speed-blitz') — Top-Down 2D Survival Horde Shooter.
 * Uses the shared realistic `drawTopDownSurvivorRig` & `drawTopDownZombieRig`,
 * `CanvasFxSystem` (directional rifle recoil, 40ms hit-stop on Grenadier/Brute
 * kills, blast shockwaves, shell sparks, and popups), and `drawWordPlaque`.
 */

import { useCallback, useRef } from 'react'
import streetBgUrl from '../../../assets/images/zombie_outbreak_bg_1797182594768.jpg'
import {
  CanvasFxSystem,
  drawTopDownSurvivorRig,
  drawTopDownZombieRig,
  drawWordPlaque,
  fitCanvasToContainer,
  useGameEngine,
  type GameEngineActions
} from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

type ZombieKind = 'walker' | 'sprinter' | 'brute' | 'grenadier'

interface Zombie {
  id: number
  text: string
  typed: number
  kind: ZombieKind
  x: number
  y: number
  speed: number
  radius: number
  hitFlash: number
  wobble: number
}

interface BulletTracer {
  x1: number
  y1: number
  x2: number
  y2: number
  life: number
  color: string
}

const RAIN_STREAKS = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 47 + 9) % 100,
  y: (i * 61 + 17) % 100,
  speed: 310 + (i % 4) * 55,
  len: 10 + (i % 3) * 5
}))

export default function SpeedBlitzGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('speed-blitz')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(streetBgUrl)
  const fxRef = useRef(new CanvasFxSystem())

  const zombiesRef = useRef<Zombie[]>([])
  const tracersRef = useRef<BulletTracer[]>([])
  const lockedIdRef = useRef<number | null>(null)
  const aimAngleRef = useRef(0)
  const muzzleFlashRef = useRef(0)
  const damageFlashRef = useRef(0)
  const killsRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnCountRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)

  const spawnZombie = useCallback((actions: GameEngineActions) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    const width = rect?.width ?? 860
    const height = rect?.height ?? 480
    const level = actions.getMetrics().level
    const active = zombiesRef.current
    if (active.length >= Math.min(7, 3 + Math.floor(level / 2))) return

    spawnCountRef.current += 1
    let kind: ZombieKind = 'walker'
    if (spawnCountRef.current % 7 === 0 && !active.some((z) => z.kind === 'grenadier')) {
      kind = 'grenadier'
    } else if (level >= 3 && spawnCountRef.current % 5 === 0) {
      kind = 'brute'
    } else if (level >= 2 && spawnCountRef.current % 3 === 0) {
      kind = 'sprinter'
    }

    const text = actions.nextWord({
      minLength: kind === 'brute' ? 6 : kind === 'sprinter' ? 3 : 4,
      maxLength: kind === 'brute' ? 10 : kind === 'sprinter' ? 5 : Math.min(8, 5 + level),
      excludeFirstLetters: active.map((z) => z.text[0] ?? ''),
      excludeWords: active.map((z) => z.text)
    })

    const side = spawnCountRef.current % 4
    let x = width * 0.5
    let y = height * 0.5
    if (side === 0) {
      x = width * (0.4 + Math.random() * 0.2)
      y = -18
    } else if (side === 1) {
      x = width + 18
      y = height * (0.38 + Math.random() * 0.24)
    } else if (side === 2) {
      x = width * (0.4 + Math.random() * 0.2)
      y = height + 18
    } else {
      x = -18
      y = height * (0.38 + Math.random() * 0.24)
    }

    const baseSpeed = 36 + (level - 1) * 6.5
    const speed =
      kind === 'sprinter'
        ? baseSpeed * 1.32
        : kind === 'brute'
          ? baseSpeed * 0.72
          : kind === 'grenadier'
            ? baseSpeed * 0.92
            : baseSpeed

    zombiesRef.current.push({
      id: nextIdRef.current++,
      text,
      typed: 0,
      kind,
      x,
      y,
      speed,
      radius: kind === 'brute' ? 19 : kind === 'sprinter' ? 13 : 15,
      hitFlash: 0,
      wobble: Math.random() * Math.PI * 2
    })
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const cx = width / 2
    const cy = height / 2
    const t = clockRef.current
    const fx = fxRef.current

    ctx.clearRect(0, 0, width, height)
    ctx.save()
    fx.applyCamera(ctx)

    // Top-down moonlit street intersection backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#0f172a',
      fallbackBottom: '#020617',
      scrimTop: 0.28,
      scrimBottom: 0.36
    })

    // Volumetric tactical flashlight cone
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(aimAngleRef.current)
    const coneGrad = ctx.createRadialGradient(14, 0, 6, 120, 0, 220)
    coneGrad.addColorStop(
      0,
      muzzleFlashRef.current > 0.1 ? 'rgba(254, 240, 138, 0.42)' : 'rgba(224, 242, 254, 0.22)'
    )
    coneGrad.addColorStop(1, 'rgba(224, 242, 254, 0)')
    ctx.fillStyle = coneGrad
    ctx.beginPath()
    ctx.moveTo(10, -4)
    ctx.lineTo(240, -78)
    ctx.lineTo(240, 78)
    ctx.lineTo(10, 4)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // Bullet tracers
    for (const tr of tracersRef.current) {
      ctx.save()
      ctx.strokeStyle = tr.color
      ctx.lineWidth = 2.6
      ctx.globalAlpha = Math.max(0, tr.life * 6)
      ctx.beginPath()
      ctx.moveTo(tr.x1, tr.y1)
      ctx.lineTo(tr.x2, tr.y2)
      ctx.stroke()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(tr.x1, tr.y1)
      ctx.lineTo(tr.x2, tr.y2)
      ctx.stroke()
      ctx.restore()
    }

    // Realistic Top-Down Undead Horde + Word Plaques
    for (const z of zombiesRef.current) {
      const ang = Math.atan2(cy - z.y, cx - z.x)
      const isLocked = z.id === lockedIdRef.current
      const dist = Math.hypot(cx - z.x, cy - z.y)
      const isDanger = dist < 115

      drawTopDownZombieRig(ctx, {
        x: z.x,
        y: z.y,
        angle: ang,
        radius: z.radius,
        kind: z.kind,
        hitFlash: z.hitFlash,
        wobble: z.wobble,
        clock: t
      })

      if (isLocked) {
        ctx.save()
        ctx.strokeStyle = z.kind === 'grenadier' ? '#facc15' : '#38bdf8'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(z.x, z.y, z.radius + 8 + Math.sin(t * 9) * 1.5, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      const ly = z.y - z.radius - 17
      if (z.kind === 'grenadier') {
        ctx.font = '700 8px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#facc15'
        ctx.fillText('FRAG +1 SHIELD', z.x, ly - 15)
      }

      drawWordPlaque(ctx, {
        x: z.x,
        y: ly,
        word: z.text,
        typed: z.typed,
        borderColor:
          z.kind === 'grenadier'
            ? '#facc15'
            : isLocked
              ? '#38bdf8'
              : isDanger
                ? '#ef4444'
                : 'rgba(148, 163, 184, 0.45)',
        typedColor: z.kind === 'grenadier' ? '#facc15' : '#38bdf8',
        restColor: isLocked ? '#ffffff' : isDanger ? '#fca5a5' : '#cbd5e1',
        fontSize: 13,
        minWidth: 46,
        highlighted: isLocked || z.kind === 'grenadier'
      })
    }

    // Realistic Top-Down Tactical Survivor
    drawTopDownSurvivorRig(ctx, {
      x: cx,
      y: cy,
      aimAngle: aimAngleRef.current,
      muzzleFlash: muzzleFlashRef.current,
      damageFlash: damageFlashRef.current
    })

    // Shared FX layer (shockwave rings, shell sparks, impact bursts, kill popups)
    fx.render(ctx, t)

    // Slanted atmospheric drizzle
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.18)'
    ctx.lineWidth = 1
    for (const r of RAIN_STREAKS) {
      const rx = ((r.x / 100) * width - t * 40 + width * 10) % width
      const ry = ((r.y / 100) * height + t * r.speed) % height
      ctx.beginPath()
      ctx.moveTo(rx, ry)
      ctx.lineTo(rx - 3, ry + r.len)
      ctx.stroke()
    }

    ctx.restore()

    // Top-left Outbreak Kills HUD
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 12px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(`ELIMINATED: ${killsRef.current}`, 18, 14)
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'speed-blitz',
    initialLives: 4,
    onReset: () => {
      zombiesRef.current = []
      tracersRef.current = []
      lockedIdRef.current = null
      aimAngleRef.current = 0
      muzzleFlashRef.current = 0
      damageFlashRef.current = 0
      killsRef.current = 0
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      fxRef.current.reset()
      drawFrame()
    },
    onStart: (actions) => {
      spawnZombie(actions)
      spawnTimerRef.current = 0.8
      drawFrame()
    },
    onTick: (dt, actions) => {
      const simDt = fxRef.current.step(dt)
      clockRef.current += simDt
      if (simDt === 0) {
        drawFrame()
        return
      }

      muzzleFlashRef.current = Math.max(0, muzzleFlashRef.current - simDt * 10)
      damageFlashRef.current = Math.max(0, damageFlashRef.current - simDt * 3)

      const rect = canvasRef.current?.getBoundingClientRect()
      const cx = (rect?.width ?? 860) / 2
      const cy = (rect?.height ?? 480) / 2
      const level = actions.getMetrics().level

      spawnTimerRef.current -= simDt
      if (spawnTimerRef.current <= 0 || zombiesRef.current.length === 0) {
        spawnZombie(actions)
        spawnTimerRef.current = Math.max(0.75, 2.0 - (level - 1) * 0.14)
      }

      const kept: Zombie[] = []
      let hits = 0
      for (const z of zombiesRef.current) {
        const dx = cx - z.x
        const dy = cy - z.y
        const dist = Math.hypot(dx, dy) || 1
        z.x += (dx / dist) * z.speed * simDt
        z.y += (dy / dist) * z.speed * simDt
        z.hitFlash = Math.max(0, z.hitFlash - simDt * 6)

        if (dist <= 30 + z.radius * 0.5) {
          hits += 1
          fxRef.current.burst(cx, cy, ['#ef4444', '#fca5a5'], { count: 18 })
          fxRef.current.ring(cx, cy, '#ef4444', { startRadius: 16, expandSpeed: 185 })
          if (lockedIdRef.current === z.id) lockedIdRef.current = null
        } else {
          kept.push(z)
        }
      }
      zombiesRef.current = kept

      const focus =
        (lockedIdRef.current !== null
          ? kept.find((z) => z.id === lockedIdRef.current)
          : undefined) ??
        [...kept].sort((a, b) => Math.hypot(cx - a.x, cy - a.y) - Math.hypot(cx - b.x, cy - b.y))[0]
      if (focus) {
        const desired = Math.atan2(focus.y - cy, focus.x - cx)
        let diff = desired - aimAngleRef.current
        while (diff > Math.PI) diff -= Math.PI * 2
        while (diff < -Math.PI) diff += Math.PI * 2
        aimAngleRef.current += diff * Math.min(1, simDt * 15)
      }

      tracersRef.current = tracersRef.current
        .map((tr) => ({ ...tr, life: tr.life - simDt }))
        .filter((tr) => tr.life > 0)

      if (hits > 0) {
        damageFlashRef.current = 1
        fxRef.current.triggerShake(0.95)
        fxRef.current.triggerHitStop(0.045)
        actions.loseLife(hits)
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      const rect = canvasRef.current?.getBoundingClientRect()
      const cx = (rect?.width ?? 860) / 2
      const cy = (rect?.height ?? 480) / 2
      const active = zombiesRef.current

      let target =
        lockedIdRef.current !== null ? active.find((z) => z.id === lockedIdRef.current) : undefined
      if (!target) {
        target = active
          .filter((z) => z.text[0] === char)
          .sort((a, b) => Math.hypot(cx - a.x, cy - a.y) - Math.hypot(cx - b.x, cy - b.y))[0]
        if (!target) {
          actions.registerMiss()
          return
        }
        lockedIdRef.current = target.id
      }

      if (char !== target.text[target.typed]) {
        actions.registerMiss()
        return
      }

      actions.registerHit()
      target.typed += 1
      target.hitFlash = 1
      muzzleFlashRef.current = 1

      // Tactical knockback + subtle opposite directional rifle recoil
      const dx = target.x - cx
      const dy = target.y - cy
      const dist = Math.hypot(dx, dy) || 1
      const nx = dx / dist
      const ny = dy / dist
      target.x += nx * 10
      target.y += ny * 10
      aimAngleRef.current = Math.atan2(dy, dx)
      fxRef.current.triggerShake(0.18, -nx, -ny)

      const incendiary = actions.getMetrics().combo >= 6
      const tracerColor = incendiary ? '#f97316' : '#fef08a'
      tracersRef.current.push({
        x1: cx + Math.cos(aimAngleRef.current) * 24,
        y1: cy + Math.sin(aimAngleRef.current) * 24,
        x2: target.x,
        y2: target.y,
        life: 0.16,
        color: tracerColor
      })
      fxRef.current.burst(target.x, target.y, incendiary ? ['#fb923c', '#fde047'] : ['#a3e635'], {
        count: 6,
        gravity: 0
      })

      if (target.typed >= target.text.length) {
        killsRef.current += 1
        const bonus = target.kind === 'brute' ? 35 : target.kind === 'grenadier' ? 30 : 15
        const heavy = target.kind === 'brute' || target.kind === 'grenadier'
        actions.completeWord(target.text, bonus)

        fxRef.current.triggerShake(heavy ? 0.85 : 0.35, -nx, -ny)
        if (heavy) fxRef.current.triggerHitStop(0.042)
        fxRef.current.burst(
          target.x,
          target.y,
          target.kind === 'grenadier' ? ['#facc15', '#fb923c'] : ['#84cc16', '#38bdf8'],
          { count: heavy ? 24 : 14, gravity: 0 }
        )
        fxRef.current.ring(
          target.x,
          target.y,
          target.kind === 'grenadier' ? '#facc15' : '#38bdf8',
          { startRadius: 10, expandSpeed: 185 }
        )
        fxRef.current.popup(
          target.x,
          target.y - 16,
          target.kind === 'grenadier' ? 'FRAG BLAST!' : `+${bonus}`,
          target.kind === 'grenadier' ? '#facc15' : '#a3e635',
          heavy
        )

        const survivors = active.filter((z) => z.id !== target!.id)
        if (target.kind === 'grenadier') {
          for (const z of survivors) {
            const rx = z.x - cx
            const ry = z.y - cy
            const rd = Math.hypot(rx, ry) || 1
            z.x += (rx / rd) * 110
            z.y += (ry / rd) * 110
          }
          fxRef.current.ring(cx, cy, '#facc15', {
            startRadius: 28,
            expandSpeed: 240,
            duration: 0.7
          })
          actions.gainLife(1, 'Frag Grenade Blast · +1 Shield')
        }

        zombiesRef.current = survivors
        lockedIdRef.current = null
        if (zombiesRef.current.length === 0) spawnZombie(actions)
      }
      drawFrame()
    }
  })

  return (
    <GameShell
      meta={meta}
      engine={engine}
      onBack={onBack}
      footerHint="Type any zombie's first letter to aim & fire · kill Golden Grenadiers for a shockwave blast +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
