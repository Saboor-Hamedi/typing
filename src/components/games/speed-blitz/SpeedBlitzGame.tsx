/**
 * Zombie Outbreak (id: 'speed-blitz') — Top-Down 2D Survival Horde Shooter on Canvas 2D.
 * Defend a rain-slicked moonlit city intersection with a 360° tactical survivor,
 * volumetric flashlight beam, animated Walkers, Sprinters, Armored Brutes, and
 * Golden Grenade Crates that blast back the horde and restore +1 shield.
 */

import { useCallback, useRef } from 'react'
import streetBgUrl from '../../../assets/images/zombie_outbreak_bg_1797182594768.jpg'
import { fitCanvasToContainer, useGameEngine, type GameEngineActions } from '../../../engine'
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

interface ShellSpark {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  color: string
  size: number
}

interface BlastRing {
  x: number
  y: number
  radius: number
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

  const zombiesRef = useRef<Zombie[]>([])
  const tracersRef = useRef<BulletTracer[]>([])
  const sparksRef = useRef<ShellSpark[]>([])
  const ringsRef = useRef<BlastRing[]>([])
  const lockedIdRef = useRef<number | null>(null)
  const aimAngleRef = useRef(0)
  const muzzleFlashRef = useRef(0)
  const damageFlashRef = useRef(0)
  const killsRef = useRef(0)
  const nextIdRef = useRef(1)
  const spawnCountRef = useRef(0)
  const spawnTimerRef = useRef(0)
  const clockRef = useRef(0)

  const emitSparks = useCallback((x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2
      const spd = 65 + Math.random() * 145
      const life = 0.28 + Math.random() * 0.25
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life,
        maxLife: life,
        color,
        size: 1.8 + Math.random() * 2.4
      })
    }
  }, [])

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

    // Spawn from the 4 moonlit street approaches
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

    ctx.clearRect(0, 0, width, height)

    // Top-down moonlit street intersection backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#0f172a',
      fallbackBottom: '#020617',
      scrimTop: 0.28,
      scrimBottom: 0.36
    })

    // Volumetric survivor tactical flashlight cone
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(aimAngleRef.current)
    const coneGrad = ctx.createRadialGradient(14, 0, 6, 120, 0, 220)
    coneGrad.addColorStop(0, muzzleFlashRef.current > 0.1 ? 'rgba(254, 240, 138, 0.42)' : 'rgba(224, 242, 254, 0.22)')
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

    // Expanding grenade / kill shockwaves
    for (const r of ringsRef.current) {
      ctx.save()
      ctx.strokeStyle = r.color
      ctx.lineWidth = 3
      ctx.globalAlpha = Math.max(0, r.life)
      ctx.beginPath()
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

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

    // Draw top-down animated Zombies
    for (const z of zombiesRef.current) {
      const ang = Math.atan2(cy - z.y, cx - z.x)
      const sway = Math.sin(t * (z.kind === 'sprinter' ? 12 : 6) + z.wobble) * 0.18
      const isLocked = z.id === lockedIdRef.current
      const dist = Math.hypot(cx - z.x, cy - z.y)
      const isDanger = dist < 115

      ctx.save()
      ctx.translate(z.x, z.y)
      ctx.rotate(ang + sway)

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)'
      ctx.beginPath()
      ctx.ellipse(-2, 4, z.radius + 2, z.radius * 0.85, 0, 0, Math.PI * 2)
      ctx.fill()

      // Outstretched zombie arms
      const skin =
        z.hitFlash > 0.2
          ? '#ffffff'
          : z.kind === 'sprinter'
            ? '#a3e635'
            : z.kind === 'brute'
              ? '#475569'
              : z.kind === 'grenadier'
                ? '#fbbf24'
                : '#65a30d'
      ctx.strokeStyle = skin
      ctx.lineWidth = z.kind === 'brute' ? 5.5 : 3.8
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(2, -z.radius * 0.72)
      ctx.lineTo(z.radius + 9, -z.radius * 0.45)
      ctx.moveTo(2, z.radius * 0.72)
      ctx.lineTo(z.radius + 9, z.radius * 0.45)
      ctx.stroke()

      // Shoulders / jacket
      ctx.fillStyle =
        z.kind === 'brute'
          ? '#1e293b'
          : z.kind === 'grenadier'
            ? '#92400e'
            : z.kind === 'sprinter'
              ? '#7f1d1d'
              : '#334155'
      ctx.beginPath()
      ctx.ellipse(-2, 0, z.radius * 0.72, z.radius * 1.05, 0, 0, Math.PI * 2)
      ctx.fill()

      // Head
      ctx.fillStyle = skin
      ctx.beginPath()
      ctx.arc(3, 0, z.radius * 0.56, 0, Math.PI * 2)
      ctx.fill()

      // Glowing eyes
      ctx.fillStyle = z.kind === 'grenadier' ? '#fef08a' : '#ef4444'
      ctx.beginPath()
      ctx.arc(7, -3.5, 1.8, 0, Math.PI * 2)
      ctx.arc(7, 3.5, 1.8, 0, Math.PI * 2)
      ctx.fill()

      ctx.restore()

      // Locked crosshair reticle
      if (isLocked) {
        ctx.save()
        ctx.strokeStyle = z.kind === 'grenadier' ? '#facc15' : '#38bdf8'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(z.x, z.y, z.radius + 8 + Math.sin(t * 9) * 1.5, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }

      // Crisp word tag above zombie
      ctx.font = '700 13px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const tw = ctx.measureText(z.text).width
      const pw = tw + 18
      const ly = z.y - z.radius - 16
      ctx.fillStyle = 'rgba(9, 13, 22, 0.92)'
      ctx.strokeStyle =
        z.kind === 'grenadier'
          ? '#facc15'
          : isLocked
            ? '#38bdf8'
            : isDanger
              ? '#ef4444'
              : 'rgba(148, 163, 184, 0.45)'
      ctx.lineWidth = isLocked || z.kind === 'grenadier' ? 1.8 : 1.1
      ctx.beginPath()
      ctx.roundRect(z.x - pw / 2, ly - 11, pw, 22, 6)
      ctx.fill()
      ctx.stroke()

      if (z.kind === 'grenadier') {
        ctx.font = '700 8px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#facc15'
        ctx.fillText('FRAG +1 SHIELD', z.x, ly - 18)
        ctx.font = '700 13px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'left'
      }

      const typedStr = z.text.slice(0, z.typed)
      const restStr = z.text.slice(z.typed)
      const sx = z.x - tw / 2
      ctx.fillStyle = z.kind === 'grenadier' ? '#facc15' : '#38bdf8'
      ctx.fillText(typedStr, sx, ly + 0.5)
      ctx.fillStyle = isLocked ? '#ffffff' : isDanger ? '#fca5a5' : '#cbd5e1'
      ctx.fillText(restStr, sx + ctx.measureText(typedStr).width, ly + 0.5)
    }

    // Center Tactical Survivor (Top-Down)
    ctx.save()
    ctx.translate(cx, cy)
    // Survivor defensive perimeter circle
    ctx.strokeStyle = damageFlashRef.current > 0.1 ? 'rgba(239, 68, 68, 0.7)' : 'rgba(56, 189, 248, 0.25)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(0, 0, 32, 0, Math.PI * 2)
    ctx.stroke()

    ctx.rotate(aimAngleRef.current)
    // Tactical rifle barrel
    ctx.fillStyle = '#0f172a'
    ctx.fillRect(4, 3, 24, 4.5)
    ctx.fillStyle = '#94a3b8'
    ctx.fillRect(18, 4, 10, 2.5)

    // Muzzle flash star
    if (muzzleFlashRef.current > 0.1) {
      ctx.fillStyle = '#fef08a'
      ctx.beginPath()
      ctx.arc(31, 5, 7 * muzzleFlashRef.current, 0, Math.PI * 2)
      ctx.fill()
    }

    // Survivor shoulders & armored vest
    ctx.fillStyle = '#1e3a8a'
    ctx.beginPath()
    ctx.ellipse(-2, 0, 11, 16, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = 1.5
    ctx.stroke()

    // Helmet
    ctx.fillStyle = '#e2e8f0'
    ctx.beginPath()
    ctx.arc(1, 0, 9.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(6, -5, 4, 10)
    ctx.restore()

    // Sparks & shell casings
    for (const s of sparksRef.current) {
      ctx.fillStyle = s.color
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife)
      ctx.beginPath()
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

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
      sparksRef.current = []
      ringsRef.current = []
      lockedIdRef.current = null
      aimAngleRef.current = 0
      muzzleFlashRef.current = 0
      damageFlashRef.current = 0
      killsRef.current = 0
      spawnCountRef.current = 0
      spawnTimerRef.current = 0
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      spawnZombie(actions)
      spawnTimerRef.current = 0.8
      drawFrame()
    },
    onTick: (dt, actions) => {
      clockRef.current += dt
      muzzleFlashRef.current = Math.max(0, muzzleFlashRef.current - dt * 10)
      damageFlashRef.current = Math.max(0, damageFlashRef.current - dt * 3)

      const rect = canvasRef.current?.getBoundingClientRect()
      const cx = (rect?.width ?? 860) / 2
      const cy = (rect?.height ?? 480) / 2
      const level = actions.getMetrics().level

      spawnTimerRef.current -= dt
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
        z.x += (dx / dist) * z.speed * dt
        z.y += (dy / dist) * z.speed * dt
        z.hitFlash = Math.max(0, z.hitFlash - dt * 6)

        if (dist <= 30 + z.radius * 0.5) {
          hits += 1
          emitSparks(cx, cy, '#ef4444', 18)
          ringsRef.current.push({ x: cx, y: cy, radius: 16, life: 0.9, color: '#ef4444' })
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
        aimAngleRef.current += diff * Math.min(1, dt * 15)
      }

      tracersRef.current = tracersRef.current
        .map((tr) => ({ ...tr, life: tr.life - dt }))
        .filter((tr) => tr.life > 0)

      sparksRef.current = sparksRef.current
        .map((s) => ({ ...s, x: s.x + s.vx * dt, y: s.y + s.vy * dt, life: s.life - dt }))
        .filter((s) => s.life > 0)

      ringsRef.current = ringsRef.current
        .map((r) => ({ ...r, radius: r.radius + 170 * dt, life: r.life - dt * 1.5 }))
        .filter((r) => r.life > 0)

      if (hits > 0) {
        damageFlashRef.current = 1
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

      // Tactical knockback + tracer round
      const dx = target.x - cx
      const dy = target.y - cy
      const dist = Math.hypot(dx, dy) || 1
      target.x += (dx / dist) * 10
      target.y += (dy / dist) * 10
      aimAngleRef.current = Math.atan2(dy, dx)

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
      emitSparks(target.x, target.y, incendiary ? '#fb923c' : '#a3e635', 6)

      if (target.typed >= target.text.length) {
        killsRef.current += 1
        const bonus = target.kind === 'brute' ? 35 : target.kind === 'grenadier' ? 30 : 15
        actions.completeWord(target.text, bonus)
        emitSparks(target.x, target.y, target.kind === 'grenadier' ? '#facc15' : '#84cc16', 20)
        ringsRef.current.push({
          x: target.x,
          y: target.y,
          radius: 10,
          life: 0.85,
          color: target.kind === 'grenadier' ? '#facc15' : '#38bdf8'
        })

        const survivors = active.filter((z) => z.id !== target!.id)
        if (target.kind === 'grenadier') {
          for (const z of survivors) {
            const rx = z.x - cx
            const ry = z.y - cy
            const rd = Math.hypot(rx, ry) || 1
            z.x += (rx / rd) * 110
            z.y += (ry / rd) * 110
          }
          ringsRef.current.push({ x: cx, y: cy, radius: 28, life: 1.25, color: '#facc15' })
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
