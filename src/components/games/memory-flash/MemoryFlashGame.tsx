/**
 * Vault Heist (id: 'memory-flash') — Animated Stealth Vault Cracking on Canvas 2D.
 * Crack multi-tumbler subterranean bank vaults by memorizing holographic passcode
 * projections before security lasers sweep closed. Each correct keystroke spins
 * the titanium vault wheel and retracts a locking bolt; cracking vaults bursts
 * gold bullion & diamonds and climbs through deeper treasury floors!
 */

import { useCallback, useEffect, useRef } from 'react'
import vaultBgUrl from '../../../assets/images/vault_heist_bg_1797182597133.jpg'
import { fitCanvasToContainer, useGameEngine, type GameEngineActions } from '../../../engine'
import { drawCoverBackdrop, useBackdropImage } from '../../../engine/backdrop'
import GameShell from '../GameShell'
import { getGameMeta } from '../registry'

interface LootPiece {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vrot: number
  life: number
  maxLife: number
  kind: 'gold' | 'diamond' | 'spark'
}

interface FloatCallout {
  x: number
  y: number
  text: string
  life: number
  color: string
}

function computeFlashDuration(wordLength: number, level: number): number {
  const base = Math.max(0.75, 1.95 - (level - 1) * 0.13)
  return base + Math.max(0, wordLength - 4) * 0.1
}

export default function MemoryFlashGame({ onBack }: { onBack: () => void }) {
  const meta = getGameMeta('memory-flash')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bgImgRef = useBackdropImage(vaultBgUrl)

  const wordRef = useRef('')
  const typedRef = useRef(0)
  const revealLeftRef = useRef(0)
  const revealTotalRef = useRef(1.6)
  const peekLeftRef = useRef(0)
  const usedPeekRef = useRef(false)
  const startedBlindRef = useRef(false)
  const visibleRef = useRef(true)
  const missedIndexRef = useRef<number | null>(null)
  const pureStreakRef = useRef(0)
  const vaultsCrackedRef = useRef(0)
  const haulRef = useRef(0)
  const dialAngleRef = useRef(0)
  const targetDialRef = useRef(0)
  const alarmFlashRef = useRef(0)
  const unlockFlashRef = useRef(0)
  const lootRef = useRef<LootPiece[]>([])
  const calloutsRef = useRef<FloatCallout[]>([])
  const clockRef = useRef(0)

  const spawnVaultLoot = useCallback((cx: number, cy: number) => {
    for (let i = 0; i < 24; i += 1) {
      const a = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8
      const spd = 110 + Math.random() * 190
      const life = 0.8 + Math.random() * 0.55
      lootRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd + (Math.random() - 0.5) * 90,
        vy: Math.sin(a) * spd - 65,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 8,
        life,
        maxLife: life,
        kind: i % 3 === 0 ? 'diamond' : i % 5 === 0 ? 'spark' : 'gold'
      })
    }
  }, [])

  const loadNext = useCallback((actions: GameEngineActions) => {
    const level = actions.getMetrics().level
    const next = actions.nextWord({
      minLength: Math.min(7, 4 + Math.floor(level / 2)),
      maxLength: Math.min(10, 5 + level),
      excludeWords: wordRef.current ? [wordRef.current] : undefined
    })
    const duration = computeFlashDuration(next.length, level)

    wordRef.current = next
    typedRef.current = 0
    revealLeftRef.current = duration
    revealTotalRef.current = duration
    peekLeftRef.current = 0
    usedPeekRef.current = false
    startedBlindRef.current = false
    visibleRef.current = true
    missedIndexRef.current = null
  }, [])

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const { width, height, ctx } = fitCanvasToContainer(canvas)
    if (!ctx) return

    const t = clockRef.current
    const cx = width / 2
    const dialY = height * 0.44
    const dialR = Math.min(106, Math.min(width, height) * 0.24)
    const word = wordRef.current
    const typed = typedRef.current
    const visible = visibleRef.current
    const peeking = peekLeftRef.current > 0
    const showAll = visible || (peeking && missedIndexRef.current === null)

    ctx.clearRect(0, 0, width, height)

    // Subterranean bank treasury backdrop
    drawCoverBackdrop(ctx, bgImgRef.current, width, height, {
      fallbackTop: '#111827',
      fallbackBottom: '#030712',
      scrimTop: 0.25,
      scrimBottom: 0.62
    })

    // Volumetric dual-pass security laser beams with wall emitter diodes
    const laserAlpha = visible ? 0.18 : alarmFlashRef.current > 0.1 ? 0.65 : 0.34
    const laserColor = peeking ? '#22c55e' : '#ef4444'
    ctx.save()
    for (let i = 0; i < 4; i += 1) {
      const y1 = height * (0.14 + i * 0.2) + Math.sin(t * 1.4 + i) * 18
      const y2 = height * (0.28 + i * 0.17) + Math.cos(t * 1.2 + i * 1.5) * 22
      // Soft outer beam bloom
      ctx.strokeStyle = laserColor
      ctx.lineWidth = peeking ? 6.5 : 5
      ctx.globalAlpha = laserAlpha * 0.34
      ctx.beginPath()
      ctx.moveTo(0, y1)
      ctx.lineTo(width, y2)
      ctx.stroke()
      // Razor-sharp inner laser core
      ctx.strokeStyle = peeking ? '#bbf7d0' : '#fecaca'
      ctx.lineWidth = 1.2
      ctx.globalAlpha = Math.min(0.95, laserAlpha * 1.35)
      ctx.beginPath()
      ctx.moveTo(0, y1)
      ctx.lineTo(width, y2)
      ctx.stroke()
      // Wall emitter diodes
      ctx.fillStyle = laserColor
      ctx.globalAlpha = 0.85
      ctx.beginPath()
      ctx.arc(4, y1, 2.5, 0, Math.PI * 2)
      ctx.arc(width - 4, y2, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    // Emerald Thermal Scanner Sweep Wave when Spacebar peek is active
    if (peeking) {
      const scanY = ((t * 280) % (height + 80)) - 40
      const scanGrad = ctx.createLinearGradient(0, scanY - 36, 0, scanY + 36)
      scanGrad.addColorStop(0, 'rgba(34, 197, 94, 0)')
      scanGrad.addColorStop(0.5, 'rgba(34, 197, 94, 0.24)')
      scanGrad.addColorStop(1, 'rgba(34, 197, 94, 0)')
      ctx.fillStyle = scanGrad
      ctx.fillRect(0, scanY - 36, width, 72)
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.8)'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(0, scanY)
      ctx.lineTo(width, scanY)
      ctx.stroke()
    }

    // Subtle security CCTV corner HUD tag
    ctx.save()
    ctx.font = '700 9.5px "JetBrains Mono Variable", monospace'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const recBlink = Math.sin(t * 4.2) > 0
    ctx.fillStyle = recBlink ? '#ef4444' : 'rgba(239, 68, 68, 0.32)'
    ctx.beginPath()
    ctx.arc(20, 22, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(226, 232, 240, 0.65)'
    ctx.fillText('CAM-04 // VAULT B2', 29, 22)
    ctx.restore()

    // Golden unlock burst halo behind vault door
    if (unlockFlashRef.current > 0.02) {
      const halo = ctx.createRadialGradient(cx, dialY, dialR * 0.2, cx, dialY, dialR * 1.85)
      halo.addColorStop(0, `rgba(250, 204, 21, ${unlockFlashRef.current * 0.55})`)
      halo.addColorStop(1, 'rgba(250, 204, 21, 0)')
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(cx, dialY, dialR * 1.85, 0, Math.PI * 2)
      ctx.fill()
    }

    // Mechanical Titanium & Brass Vault Tumbler Wheel
    ctx.save()
    ctx.translate(cx, dialY)

    // Outer steel vault ring + specular brushed sheen + industrial bezel rivets
    const ringGrad = ctx.createRadialGradient(-22, -26, 10, 0, 0, dialR + 20)
    ringGrad.addColorStop(0, '#64748b')
    ringGrad.addColorStop(0.5, '#1e293b')
    ringGrad.addColorStop(0.85, '#0f172a')
    ringGrad.addColorStop(1, '#070b14')
    ctx.fillStyle = ringGrad
    ctx.beginPath()
    ctx.arc(0, 0, dialR + 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = alarmFlashRef.current > 0.1 ? '#ef4444' : '#f59e0b'
    ctx.lineWidth = 2.6
    ctx.stroke()

    // Inner recessed chrome ring & 12 bolted rivets
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.22)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.arc(0, 0, dialR + 4, 0, Math.PI * 2)
    ctx.stroke()
    for (let r = 0; r < 12; r += 1) {
      const ra = (Math.PI * 2 * r) / 12
      ctx.fillStyle = '#94a3b8'
      ctx.beginPath()
      ctx.arc(Math.cos(ra) * (dialR + 9), Math.sin(ra) * (dialR + 9), 2, 0, Math.PI * 2)
      ctx.fill()
    }

    // Retractable radial locking bolts (one per letter in the passcode!)
    const boltCount = Math.max(4, word.length)
    for (let i = 0; i < boltCount; i += 1) {
      const a = (Math.PI * 2 * i) / boltCount - Math.PI / 2
      const unlocked = i < typed
      const reach = unlocked ? dialR - 4 : dialR + 15
      ctx.save()
      ctx.rotate(a)
      ctx.fillStyle = unlocked ? '#22c55e' : '#94a3b8'
      ctx.beginPath()
      ctx.roundRect(reach - 18, -5, 20, 10, 3)
      ctx.fill()
      ctx.restore()
    }

    // Rotating spoked vault handle wheel
    ctx.save()
    ctx.rotate(dialAngleRef.current)
    ctx.strokeStyle = '#cbd5e1'
    ctx.lineWidth = 7
    ctx.beginPath()
    ctx.arc(0, 0, dialR * 0.62, 0, Math.PI * 2)
    ctx.stroke()
    for (let s = 0; s < 5; s += 1) {
      const a = (Math.PI * 2 * s) / 5
      ctx.strokeStyle = '#94a3b8'
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(Math.cos(a) * dialR * 0.72, Math.sin(a) * dialR * 0.72)
      ctx.stroke()
      ctx.fillStyle = '#f59e0b'
      ctx.beginPath()
      ctx.arc(Math.cos(a) * dialR * 0.72, Math.sin(a) * dialR * 0.72, 6, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#0f172a'
    ctx.strokeStyle = visible ? '#38bdf8' : peeking ? '#22c55e' : '#f59e0b'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(0, 0, dialR * 0.28, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // Progress arc around vault perimeter
    if (word.length > 0) {
      const frac = typed / word.length
      ctx.strokeStyle = '#22c55e'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(0, 0, dialR + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac)
      ctx.stroke()
    }

    ctx.restore()

    // Passcode Holographic Tumbler Tiles along lower foreground
    if (word) {
      const tileW = Math.min(54, Math.max(36, (width - 96) / Math.max(5, word.length) - 8))
      const tileH = 60
      const gap = 8
      const totalW = word.length * tileW + (word.length - 1) * gap
      const startX = cx - totalW / 2
      const tileY = height - 118

      for (let i = 0; i < word.length; i += 1) {
        const tx = startX + i * (tileW + gap)
        const isDone = i < typed
        const isCur = i === typed
        const isMiss = missedIndexRef.current === i
        const revealed = isDone || showAll || (peeking && isMiss)

        ctx.fillStyle = isDone
          ? 'rgba(16, 185, 129, 0.24)'
          : isMiss
            ? 'rgba(239, 68, 68, 0.28)'
            : 'rgba(10, 15, 28, 0.92)'
        ctx.strokeStyle = isDone
          ? '#22c55e'
          : isMiss
            ? '#ef4444'
            : isCur
              ? '#38bdf8'
              : 'rgba(148, 163, 184, 0.45)'
        ctx.lineWidth = isCur || isMiss ? 2.2 : 1.3
        ctx.beginPath()
        ctx.roundRect(tx, tileY, tileW, tileH, 10)
        ctx.fill()
        ctx.stroke()

        // Horizontal mechanical tumbler seam
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(tx + 3, tileY + tileH / 2)
        ctx.lineTo(tx + tileW - 3, tileY + tileH / 2)
        ctx.stroke()

        if (revealed) {
          ctx.font = '700 26px "JetBrains Mono Variable", monospace'
          ctx.textAlign = 'center'
          ctx.textBaseline = 'middle'
          ctx.fillStyle = isDone ? '#4ade80' : isMiss ? '#fca5a5' : peeking ? '#86efac' : '#f8fafc'
          ctx.fillText(word[i].toUpperCase(), tx + tileW / 2, tileY + tileH / 2 + 1)
        } else {
          // Locked shutter bars
          ctx.fillStyle = 'rgba(148, 163, 184, 0.35)'
          ctx.fillRect(tx + 10, tileY + 22, tileW - 20, 3)
          ctx.fillRect(tx + 10, tileY + 29, tileW - 20, 3)
          ctx.fillRect(tx + 10, tileY + 36, tileW - 20, 3)
        }
      }

      // Hologram exposure bar below tiles
      const barW = Math.min(340, totalW + 40)
      const ratio = visible ? revealLeftRef.current / Math.max(0.1, revealTotalRef.current) : 0
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
      ctx.beginPath()
      ctx.roundRect(cx - barW / 2, tileY + tileH + 14, barW, 6, 3)
      ctx.fill()
      ctx.fillStyle = visible ? '#38bdf8' : peeking ? '#22c55e' : '#f59e0b'
      ctx.beginPath()
      ctx.roundRect(cx - barW / 2, tileY + tileH + 14, barW * ratio, 6, 3)
      ctx.fill()

      ctx.font = '600 10px "JetBrains Mono Variable", monospace'
      ctx.textAlign = 'center'
      ctx.fillStyle = visible ? '#7dd3fc' : peeking ? '#86efac' : '#cbd5e1'
      ctx.fillText(
        visible
          ? `BLUEPRINT SCAN ${revealLeftRef.current.toFixed(1)}s — MEMORIZE PASSCODE`
          : peeking
            ? 'THERMAL SCANNER PEEK ACTIVE'
            : 'LASER LOCK ENGAGED — TYPE BLIND (SPACE TO THERMAL PEEK)',
        cx,
        tileY + tileH + 34
      )
    }

    // Gold bars & diamond loot particles
    for (const lp of lootRef.current) {
      ctx.save()
      ctx.translate(lp.x, lp.y)
      ctx.rotate(lp.rot)
      ctx.globalAlpha = Math.max(0, lp.life / lp.maxLife)
      if (lp.kind === 'gold') {
        ctx.fillStyle = '#facc15'
        ctx.strokeStyle = '#92400e'
        ctx.lineWidth = 1.2
        ctx.fillRect(-8, -4, 16, 8)
        ctx.strokeRect(-8, -4, 16, 8)
      } else if (lp.kind === 'diamond') {
        ctx.fillStyle = '#38bdf8'
        ctx.beginPath()
        ctx.moveTo(0, -7)
        ctx.lineTo(6, 0)
        ctx.lineTo(0, 7)
        ctx.lineTo(-6, 0)
        ctx.closePath()
        ctx.fill()
      } else {
        ctx.fillStyle = '#fef08a'
        ctx.beginPath()
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    // Floating callouts
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '700 15px "JetBrains Mono Variable", monospace'
    for (const c of calloutsRef.current) {
      ctx.save()
      ctx.globalAlpha = Math.max(0, c.life * 1.4)
      ctx.fillStyle = c.color
      ctx.fillText(c.text, c.x, c.y)
      ctx.restore()
    }

    // Top Vault Telemetry HUD
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.font = '700 12px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(
      `SECTOR B${vaultsCrackedRef.current + 1} · VAULTS: ${vaultsCrackedRef.current}`,
      20,
      16
    )
    ctx.font = '700 11px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#facc15'
    ctx.fillText(`HAUL: $${haulRef.current.toLocaleString()}`, 20, 34)

    // Top-right 5-pip Pure Stealth Shield Meter
    ctx.textAlign = 'right'
    ctx.font = '700 10px "JetBrains Mono Variable", monospace'
    ctx.fillStyle = '#7dd3fc'
    ctx.fillText(`STEALTH STREAK ${pureStreakRef.current}×`, width - 20, 16)
    for (let i = 0; i < 5; i += 1) {
      const filled =
        i < pureStreakRef.current % 5 ||
        (pureStreakRef.current > 0 && pureStreakRef.current % 5 === 0)
      ctx.fillStyle = filled ? '#22c55e' : 'rgba(148, 163, 184, 0.35)'
      ctx.beginPath()
      ctx.roundRect(width - 20 - (5 - i) * 18, 34, 14, 5, 2.5)
      ctx.fill()
    }
  }, [bgImgRef])

  const engine = useGameEngine({
    gameId: 'memory-flash',
    initialLives: 5,
    onReset: () => {
      wordRef.current = ''
      typedRef.current = 0
      revealLeftRef.current = 0
      peekLeftRef.current = 0
      usedPeekRef.current = false
      startedBlindRef.current = false
      visibleRef.current = true
      missedIndexRef.current = null
      pureStreakRef.current = 0
      vaultsCrackedRef.current = 0
      haulRef.current = 0
      dialAngleRef.current = 0
      targetDialRef.current = 0
      alarmFlashRef.current = 0
      unlockFlashRef.current = 0
      lootRef.current = []
      calloutsRef.current = []
      clockRef.current = 0
      drawFrame()
    },
    onStart: (actions) => {
      loadNext(actions)
      drawFrame()
    },
    onTick: (dt) => {
      clockRef.current += dt
      dialAngleRef.current += (targetDialRef.current - dialAngleRef.current) * Math.min(1, dt * 10)
      alarmFlashRef.current = Math.max(0, alarmFlashRef.current - dt * 2.4)
      unlockFlashRef.current = Math.max(0, unlockFlashRef.current - dt * 1.8)

      if (wordRef.current && revealLeftRef.current > 0) {
        revealLeftRef.current = Math.max(0, revealLeftRef.current - dt)
        if (revealLeftRef.current === 0) {
          visibleRef.current = false
          if (typedRef.current === 0) startedBlindRef.current = true
        }
      }

      if (peekLeftRef.current > 0) {
        peekLeftRef.current = Math.max(0, peekLeftRef.current - dt)
        if (peekLeftRef.current === 0) {
          missedIndexRef.current = null
        }
      }

      lootRef.current = lootRef.current
        .map((lp) => ({
          ...lp,
          x: lp.x + lp.vx * dt,
          y: lp.y + lp.vy * dt,
          vy: lp.vy + 460 * dt,
          rot: lp.rot + lp.vrot * dt,
          life: lp.life - dt
        }))
        .filter((lp) => lp.life > 0)

      calloutsRef.current = calloutsRef.current
        .map((c) => ({ ...c, y: c.y - 36 * dt, life: c.life - dt }))
        .filter((c) => c.life > 0)

      drawFrame()
    },
    onKey: (char, actions) => {
      const current = wordRef.current
      if (!current) return

      // Space activates 0.5s Thermal Scanner Peek without tripping the alarm
      if (char === ' ') {
        if (!visibleRef.current && peekLeftRef.current <= 0) {
          usedPeekRef.current = true
          peekLeftRef.current = 0.5
          actions.playSfx('beat', 1)
        }
        drawFrame()
        return
      }

      if (char !== current[typedRef.current]) {
        actions.registerMiss()
        usedPeekRef.current = true
        pureStreakRef.current = 0
        missedIndexRef.current = typedRef.current
        peekLeftRef.current = 0.65
        alarmFlashRef.current = 1
        actions.loseLife(1)
        drawFrame()
        return
      }

      actions.registerHit()
      typedRef.current += 1
      missedIndexRef.current = null
      targetDialRef.current += 0.68

      if (typedRef.current >= current.length) {
        const rect = canvasRef.current?.getBoundingClientRect()
        const cx = (rect?.width ?? 820) / 2
        const cy = (rect?.height ?? 480) * 0.44
        const isPureBlind = (startedBlindRef.current || !visibleRef.current) && !usedPeekRef.current
        const bonus = isPureBlind ? 35 : 12
        const gained = actions.completeWord(current, bonus)
        const cash = (isPureBlind ? 25000 : 12000) + vaultsCrackedRef.current * 5000

        vaultsCrackedRef.current += 1
        haulRef.current += cash
        unlockFlashRef.current = 1
        targetDialRef.current += Math.PI
        spawnVaultLoot(cx, cy)

        if (isPureBlind) {
          pureStreakRef.current += 1
          actions.playSfx('powerup')
          if (pureStreakRef.current % 5 === 0) {
            actions.gainLife(1, `${pureStreakRef.current}× Stealth Heist · +1 Shield`)
          }
          calloutsRef.current.push({
            x: cx,
            y: cy - 30,
            text: `STEALTH CRACK +$${cash.toLocaleString()} (+${gained})`,
            life: 1.15,
            color: '#facc15'
          })
        } else {
          pureStreakRef.current = 0
          calloutsRef.current.push({
            x: cx,
            y: cy - 30,
            text: `VAULT OPEN +$${cash.toLocaleString()}`,
            life: 1.0,
            color: '#4ade80'
          })
        }

        loadNext(actions)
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
      footerHint="Memorize the vault passcode before lasers lock · Space fires a thermal peek · 5× stealth cracks restore +1 shield"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
    </GameShell>
  )
}
