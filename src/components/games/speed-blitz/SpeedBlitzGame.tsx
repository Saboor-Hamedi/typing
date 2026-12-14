/**
 * Zombie Outbreak (id: 'speed-blitz') — Top-Down 2D Survival Horde Shooter.
 * Uses `drawTopDownSurvivorRig` & `drawTopDownZombieRig`, real flying rifle
 * bullets (`fx.fireBullet` with brass casing ejection), directional recoil,
 * hit-stop on Brute/Grenadier kills, and letter-by-letter destruction (zero blinking).
 */

import { useCallback, useEffect, useRef } from 'react'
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

type ZombieKind = 'walker' | 'sprinter' | 'brute' | 'grenadier' | 'boss'

interface Zombie {
  id: number
  text: string
  typed: number
  kind: ZombieKind
  x: number
  y: number
  speed: number
  radius: number
  hp: number
  maxHp: number
  hitFlash: number
  wobble: number
}

const RAIN_STREAKS = Array.from({ length: 42 }, (_, i) => ({
  x: (i * 47 + 9) % 100,
  y: (i * 61 + 17) % 100,
  speed: 310 + (i % 4) * 55,
  len: 10 + (i % 3) * 5
}))
const ULT_CHARGE_MAX = 5

export default function SpeedBlitzGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('speed-blitz')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(streetBgUrl)
  const fxRef = useRef(new CanvasFxSystem())

  const zombiesRef = useRef<Zombie[]>([])
  const lockedIdRef = useRef<number | null>(null)
  const aimAngleRef = useRef(0)
  const muzzleFlashRef = useRef(0)
  const damageFlashRef = useRef(0)
  const killsRef = useRef(0)
  const ultChargeRef = useRef(0)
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
    if (spawnCountRef.current % 8 === 0 && !active.some((z) => z.kind === 'boss')) {
      kind = 'boss'
    } else if (spawnCountRef.current % 9 === 0 && !active.some((z) => z.kind === 'grenadier')) {
      kind = 'grenadier'
    } else if (level >= 3 && spawnCountRef.current % 5 === 0) {
      kind = 'brute'
    } else if (level >= 2 && spawnCountRef.current % 3 === 0) {
      kind = 'sprinter'
    }

    const text = actions.nextWord({
      minLength: kind === 'boss' || kind === 'brute' ? 5 : kind === 'sprinter' ? 3 : 4,
      maxLength:
        kind === 'boss' || kind === 'brute' ? 9 : kind === 'sprinter' ? 5 : Math.min(8, 5 + level),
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
      kind === 'boss'
        ? baseSpeed * 0.62
        : kind === 'sprinter'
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
      radius: kind === 'boss' ? 23 : kind === 'brute' ? 19 : kind === 'sprinter' ? 13 : 15,
      hp: kind === 'boss' ? 2 : 1,
      maxHp: kind === 'boss' ? 2 : 1,
      hitFlash: 0,
      wobble: Math.random() * Math.PI * 2
    })
  }, [])

  const triggerAirstrikeFlare = useCallback(
    (actions: GameEngineActions) => {
      if (ultChargeRef.current < ULT_CHARGE_MAX) return
      const active = zombiesRef.current
      if (active.length === 0) return

      ultChargeRef.current = 0
      muzzleFlashRef.current = 1.4
      const rect = canvasRef.current?.getBoundingClientRect()
      const cx = (rect?.width ?? 860) / 2
      const cy = (rect?.height ?? 480) / 2

      let totalGained = 0
      for (const z of active) {
        fxRef.current.fireBullet({
          x: cx,
          y: cy,
          targetX: z.x,
          targetY: z.y,
          speed: 2300,
          color: '#f97316',
          caliber: 1.4,
          trailLen: 24
        })
        fxRef.current.burst(z.x, z.y, ['#f97316', '#facc15', '#ffffff'], { count: 22, gravity: 0 })
        fxRef.current.ring(z.x, z.y, '#f97316', { startRadius: 12, expandSpeed: 215 })
        if (z.kind === 'grenadier') actions.gainLife(1, 'Frag Grenade Blast · +1 Shield')
        if (z.kind === 'boss') actions.reportBossKill()
        totalGained += actions.completeWord(z.text, z.kind === 'boss' ? 45 : 22)
        killsRef.current += 1
      }

      zombiesRef.current = []
      lockedIdRef.current = null
      fxRef.current.triggerShake(0.95)
      fxRef.current.triggerHitStop(0.05)
      fxRef.current.popup(cx, cy - 52, `AIRSTRIKE FLARE · +${totalGained}`, '#facc15', true)
      actions.playSfx('powerup')
      actions.announce('Incendiary Airstrike — Horde Vaporized!', 'powerup')
      spawnZombie(actions)
    },
    [spawnZombie]
  )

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
      muzzleFlashRef.current > 0.1 ? 'rgba(254, 240, 138, 0.4)' : 'rgba(224, 242, 254, 0.22)'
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

    // Pass 1: Realistic Top-Down Undead Horde bodies
    for (const z of zombiesRef.current) {
      const ang = Math.atan2(cy - z.y, cx - z.x)
      const isLocked = z.id === lockedIdRef.current

      drawTopDownZombieRig(ctx, {
        x: z.x,
        y: z.y,
        angle: ang,
        radius: z.radius,
        kind: z.kind === 'boss' ? 'brute' : z.kind,
        hitFlash: 0,
        wobble: z.wobble,
        clock: t
      })

      if (z.kind === 'boss') {
        const damaged = z.hp < z.maxHp
        ctx.save()
        ctx.strokeStyle = damaged ? '#fb923c' : '#facc15'
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.arc(z.x, z.y, z.radius + 4, 0, Math.PI * 2)
        ctx.stroke()

        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)'
        ctx.fillRect(z.x - 18, z.y + z.radius + 7, 36, 4.5)
        ctx.fillStyle = damaged ? '#fb923c' : '#facc15'
        ctx.fillRect(z.x - 17, z.y + z.radius + 8, 34 * (z.hp / z.maxHp), 2.5)
        ctx.restore()
      }

      if (isLocked) {
        ctx.save()
        ctx.strokeStyle = z.kind === 'grenadier' || z.kind === 'boss' ? '#facc15' : '#38bdf8'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(z.x, z.y, z.radius + 7, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
    }

    // Realistic Top-Down Tactical Survivor
    drawTopDownSurvivorRig(ctx, {
      x: cx,
      y: cy,
      aimAngle: aimAngleRef.current,
      muzzleFlash: muzzleFlashRef.current,
      damageFlash: damageFlashRef.current
    })

    // Pass 2: Combat FX BEHIND word plaques
    fx.renderCombatFx(ctx, t)

    // Slanted atmospheric drizzle (behind readable word plaques)
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)'
    ctx.lineWidth = 1
    for (const r of RAIN_STREAKS) {
      const rx = ((r.x / 100) * width - t * 40 + width * 10) % width
      const ry = ((r.y / 100) * height + t * r.speed) % height
      ctx.beginPath()
      ctx.moveTo(rx, ry)
      ctx.lineTo(rx - 3, ry + r.len)
      ctx.stroke()
    }

    // Pass 3: Steady high-contrast word plaques always cleanly on top
    for (const z of zombiesRef.current) {
      const isLocked = z.id === lockedIdRef.current
      const dist = Math.hypot(cx - z.x, cy - z.y)
      const isDanger = dist < 115
      const ly = z.y - z.radius - 19

      if (z.kind === 'grenadier') {
        ctx.font = '700 8px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#facc15'
        ctx.fillText('FRAG +1 SHIELD', z.x, ly - 15)
      } else if (z.kind === 'boss') {
        ctx.font = '700 8.5px "JetBrains Mono Variable", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = z.hp < z.maxHp ? '#fb923c' : '#facc15'
        ctx.fillText(z.hp < z.maxHp ? 'ARMOR CRACKED' : 'JUGGERNAUT BOSS ×2', z.x, ly - 15)
      }

      drawWordPlaque(ctx, {
        x: z.x,
        y: ly,
        word: z.text,
        typed: z.typed,
        borderColor:
          z.kind === 'boss'
            ? z.hp < z.maxHp
              ? '#fb923c'
              : '#facc15'
            : z.kind === 'grenadier'
              ? '#facc15'
              : isLocked
                ? '#38bdf8'
                : isDanger
                  ? '#ef4444'
                  : 'rgba(148, 163, 184, 0.48)',
        typedColor: z.kind === 'grenadier' || z.kind === 'boss' ? '#facc15' : '#fbbf24',
        restColor: isLocked ? '#ffffff' : isDanger ? '#fca5a5' : '#cbd5e1',
        bgColor: 'rgba(7, 11, 20, 0.96)',
        fontSize: 14,
        minWidth: 40,
        highlighted: isLocked || z.kind === 'grenadier' || z.kind === 'boss',
        destroyTyped: true
      })
    }

    // Pass 4: Shards & floating popups
    fx.renderOverlayFx(ctx)
    ctx.restore()

    // Top-left Outbreak Kills & Airstrike Flare HUD
    const ultReady = ultChargeRef.current >= ULT_CHARGE_MAX
    ctx.save()
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 12px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(`ELIMINATED: ${killsRef.current}`, 18, 14)
    ctx.font = '700 11px "JetBrains Mono Variable", monospace'
    if (ultReady) {
      ctx.fillStyle = '#facc15'
      ctx.fillText('AIRSTRIKE READY · PRESS SPACE', 18, 32)
    } else {
      ctx.fillStyle = '#94a3b8'
      ctx.fillText(`AIRSTRIKE CHARGE: ${ultChargeRef.current}/${ULT_CHARGE_MAX}`, 18, 32)
      for (let i = 0; i < ULT_CHARGE_MAX; i += 1) {
        ctx.fillStyle = i < ultChargeRef.current ? '#f97316' : 'rgba(148, 163, 184, 0.24)'
        ctx.fillRect(18 + i * 20, 48, 16, 3)
      }
    }
    ctx.restore()
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'speed-blitz',
    initialLives: 4,
    onReset: () => {
      zombiesRef.current = []
      lockedIdRef.current = null
      aimAngleRef.current = 0
      muzzleFlashRef.current = 0
      damageFlashRef.current = 0
      killsRef.current = 0
      ultChargeRef.current = 0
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

      muzzleFlashRef.current = Math.max(0, muzzleFlashRef.current - simDt * 12)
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

      if (hits > 0) {
        damageFlashRef.current = 1
        fxRef.current.triggerShake(0.95)
        fxRef.current.triggerHitStop(0.045)
        actions.loseLife(hits)
      }
      drawFrame()
    },
    onKey: (char, actions) => {
      if (char === ' ') {
        triggerAirstrikeFlare(actions)
        drawFrame()
        return
      }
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

      const destroyedChar = target.text[target.typed]
      actions.registerHit()
      target.typed += 1
      muzzleFlashRef.current = 1

      const dx = target.x - cx
      const dy = target.y - cy
      const dist = Math.hypot(dx, dy) || 1
      const nx = dx / dist
      const ny = dy / dist
      aimAngleRef.current = Math.atan2(dy, dx)

      const incendiary = actions.getMetrics().combo >= 6
      const bulletColor = incendiary ? '#f97316' : '#fbbf24'
      fxRef.current.fireBullet({
        x: cx + nx * 24,
        y: cy + ny * 24,
        targetX: target.x,
        targetY: target.y,
        speed: 2150,
        color: bulletColor,
        caliber: incendiary ? 1.15 : 0.95
      })
      fxRef.current.destroyLetter(
        target.x,
        target.y - target.radius - 19,
        destroyedChar,
        bulletColor,
        14
      )

      if (target.typed >= target.text.length) {
        if (target.hp > 1) {
          target.hp -= 1
          target.typed = 0
          target.x += nx * 36
          target.y += ny * 36
          target.text = actions.nextWord({
            minLength: 5,
            maxLength: 8,
            excludeFirstLetters: active.map((z) => z.text[0] ?? ''),
            excludeWords: active.map((z) => z.text)
          })
          fxRef.current.burst(target.x, target.y, ['#fb923c', '#facc15', '#ffffff'], {
            count: 20,
            gravity: 0
          })
          fxRef.current.ring(target.x, target.y, '#fb923c', { startRadius: 12, expandSpeed: 185 })
          fxRef.current.triggerShake(0.4, -nx, -ny)
          fxRef.current.popup(target.x, target.y - 20, 'ARMOR CRACKED!', '#fb923c', true)
          actions.playSfx('powerup')
          drawFrame()
          return
        }

        killsRef.current += 1
        ultChargeRef.current = Math.min(ULT_CHARGE_MAX, ultChargeRef.current + 1)
        const bonus =
          target.kind === 'boss'
            ? 55
            : target.kind === 'brute'
              ? 35
              : target.kind === 'grenadier'
                ? 30
                : 15
        const heavy =
          target.kind === 'boss' || target.kind === 'brute' || target.kind === 'grenadier'
        const gained = actions.completeWord(target.text, bonus)

        fxRef.current.triggerShake(heavy ? 0.85 : 0.35, -nx, -ny)
        if (heavy) fxRef.current.triggerHitStop(0.042)
        fxRef.current.burst(
          target.x,
          target.y,
          target.kind === 'grenadier' || target.kind === 'boss'
            ? ['#facc15', '#fb923c']
            : ['#84cc16', '#38bdf8'],
          { count: heavy ? 26 : 14, gravity: 0 }
        )
        fxRef.current.ring(
          target.x,
          target.y,
          target.kind === 'grenadier' || target.kind === 'boss' ? '#facc15' : '#38bdf8',
          { startRadius: 10, expandSpeed: heavy ? 210 : 185 }
        )
        if (target.kind === 'boss') actions.reportBossKill()
        fxRef.current.popup(
          target.x,
          target.y - 16,
          target.kind === 'boss'
            ? `JUGGERNAUT DOWN +${gained}`
            : target.kind === 'grenadier'
              ? 'FRAG BLAST!'
              : `+${bonus}`,
          target.kind === 'grenadier' || target.kind === 'boss' ? '#facc15' : '#a3e635',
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
      footerHint="Crack 2-stage Juggernaut Bosses · 5 kills charge Spacebar Airstrike Flare · Golden Grenadiers restore +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
