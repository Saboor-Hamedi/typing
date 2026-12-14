/**
 * Shared Realistic Character & Enemy Rig Library (`characterRigs.ts`).
 *
 * Uses anatomical multi-joint limb kinematics (`drawTaperedLimb`, `drawHumanHead`)
 * so fighters, medieval knights, dungeon monsters, and top-down tactical units
 * share consistent realistic proportions, shading, and dynamic combat animation.
 */

import { drawHumanHead, drawTaperedLimb } from './heroSprite'

/* ── 1. MARTIAL ARTIST RIG (Shadow Strike / Cyber Duel) ─────────────────── */

export interface MartialArtistRigOptions {
  x: number
  floorY: number
  facing: 1 | -1
  primaryColor: string
  giColor: string
  trimColor: string
  strike: number
  recoil: number
  clock: number
}

export function drawMartialArtistRig(
  ctx: CanvasRenderingContext2D,
  opts: MartialArtistRigOptions
): void {
  const { x, floorY, facing, primaryColor, giColor, trimColor, strike, recoil, clock } = opts
  const bob = Math.sin(clock * 5.2 + (facing === 1 ? 0 : Math.PI)) * 2.2
  const lunge = Math.sin(Math.min(1, strike) * Math.PI) * 76 * facing
  const knock = recoil * -28 * facing
  const fx = x + lunge + knock
  const isKicking = strike > 0.45

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)'
  ctx.beginPath()
  ctx.ellipse(fx, floorY + 3, 28 + strike * 10, 6.5, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.translate(fx, floorY + bob)
  ctx.scale(facing, 1)

  const lean = strike * 0.28 - recoil * 0.22
  const hipX = 0
  const hipY = -44
  const shX = hipX + Math.sin(lean) * 32
  const shY = hipY - Math.cos(lean) * 32

  const hakamaDark = '#0f172a'
  const hakamaFront = '#1e293b'
  const skinMid = '#dfa47e'
  const skinShadow = '#be815c'

  // Flowing waist obi sash ribbon behind back
  const wave1 = Math.sin(clock * 9.5 + facing) * 5
  const wave2 = Math.cos(clock * 9.5 + facing) * 7
  ctx.fillStyle = primaryColor
  ctx.beginPath()
  ctx.moveTo(-6, hipY + 1)
  ctx.quadraticCurveTo(-20, hipY + 12 + wave1 * 0.5, -28, hipY + 26 + wave2 * 0.5)
  ctx.lineTo(-20, hipY + 28 + wave2 * 0.5)
  ctx.quadraticCurveTo(-13, hipY + 14 + wave1 * 0.5, -2, hipY + 5)
  ctx.closePath()
  ctx.fill()

  // Back leg (planted athletic martial-arts stance)
  const backKneeX = hipX - 10 - strike * 6
  const backKneeY = hipY + 21
  const backAnkleX = backKneeX - 11 - strike * 6
  const backAnkleY = -4
  drawTaperedLimb(ctx, hipX - 3, hipY, backKneeX, backKneeY, 7.6, 5.8, hakamaDark)
  drawTaperedLimb(ctx, backKneeX, backKneeY, backAnkleX, backAnkleY, 5.2, 3.4, '#334155')
  // Split-toe tabi boot
  ctx.fillStyle = '#090d16'
  ctx.beginPath()
  ctx.roundRect(backAnkleX - 5, backAnkleY - 2, 16, 6.5, 2.5)
  ctx.fill()
  ctx.fillStyle = primaryColor
  ctx.fillRect(backAnkleX - 4, backAnkleY - 3, 9, 2.2)

  // Back guard arm
  const backElbowX = shX - 12
  const backElbowY = shY + 14
  const backHandX = backElbowX + 10
  const backHandY = backElbowY + 6
  drawTaperedLimb(ctx, shX - 3, shY + 3, backElbowX, backElbowY, 5.2, 4.1, giColor)
  drawTaperedLimb(ctx, backElbowX, backElbowY, backHandX, backHandY, 3.8, 2.8, skinShadow)

  // Layered Martial Arts Gi Torso (anatomically tapered broad shoulders -> waist)
  ctx.save()
  ctx.translate(hipX, hipY)
  ctx.rotate(lean)

  const giGrad = ctx.createLinearGradient(-12, -34, 13, 2)
  giGrad.addColorStop(0, '#0f172a')
  giGrad.addColorStop(0.5, giColor)
  giGrad.addColorStop(1, '#334155')
  ctx.fillStyle = giGrad
  ctx.beginPath()
  ctx.moveTo(-11, -33)
  ctx.quadraticCurveTo(0, -36, 11.5, -32)
  ctx.lineTo(9, -2)
  ctx.quadraticCurveTo(0, 3, -9.5, -2)
  ctx.closePath()
  ctx.fill()

  // Crisscross kimono lapel trim
  ctx.strokeStyle = trimColor
  ctx.lineWidth = 2.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-5, -32)
  ctx.lineTo(5.5, -10)
  ctx.moveTo(6.5, -31)
  ctx.lineTo(-1, -18)
  ctx.stroke()

  // Tied martial arts obi belt
  ctx.fillStyle = primaryColor
  ctx.beginPath()
  ctx.roundRect(-9.5, -8, 19, 6, 2)
  ctx.fill()
  ctx.fillStyle = '#090d16'
  ctx.globalAlpha = 0.25
  ctx.fillRect(-9.5, -4, 19, 2)
  ctx.globalAlpha = 1
  ctx.restore()

  // Front leg (athletic forward stance or dynamic high roundhouse kick on strike!)
  if (isKicking) {
    const kickKneeX = hipX + 19
    const kickKneeY = hipY - 4
    const kickFootX = kickKneeX + 26
    const kickFootY = kickKneeY - 12
    drawTaperedLimb(ctx, hipX + 3, hipY, kickKneeX, kickKneeY, 7.6, 5.4, hakamaFront)
    drawTaperedLimb(ctx, kickKneeX, kickKneeY, kickFootX, kickFootY, 5, 3.2, '#475569')
    ctx.fillStyle = primaryColor
    ctx.beginPath()
    ctx.arc(kickFootX, kickFootY, 4.5, 0, Math.PI * 2)
    ctx.fill()
  } else {
    const frontKneeX = hipX + 13 + strike * 5
    const frontKneeY = hipY + 20
    const frontAnkleX = frontKneeX + 6 + strike * 4
    const frontAnkleY = -4
    drawTaperedLimb(ctx, hipX + 3, hipY, frontKneeX, frontKneeY, 7.8, 5.8, hakamaFront)
    drawTaperedLimb(ctx, frontKneeX, frontKneeY, frontAnkleX, frontAnkleY, 5.2, 3.4, '#475569')
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.roundRect(frontAnkleX - 4, frontAnkleY - 2, 16.5, 6.5, 2.5)
    ctx.fill()
    ctx.fillStyle = primaryColor
    ctx.fillRect(frontAnkleX - 3, frontAnkleY - 3, 9, 2.2)
  }

  // Realistic human side-profile head (scaled slightly larger for fighting arena presence)
  ctx.save()
  ctx.translate(shX + 2, shY - 14)
  ctx.scale(1.22, 1.22)
  drawHumanHead(ctx, 0, 0, strike * 0.08 - recoil * 0.14, clock, primaryColor)
  ctx.restore()

  // Front striking arm + realistic curved steel katana with luminous edge
  const armExt = strike > 0.12 ? 1 : 0
  const fElbowX = shX + (armExt ? 15 : 8)
  const fElbowY = shY + (armExt ? 4 : 15)
  const fHandX = fElbowX + (armExt ? 18 : 13)
  const fHandY = fElbowY + (armExt ? -4 : -3)
  drawTaperedLimb(ctx, shX + 3, shY + 3, fElbowX, fElbowY, 5.4, 4.1, giColor)
  drawTaperedLimb(ctx, fElbowX, fElbowY, fHandX, fHandY, 3.9, 2.9, skinMid)
  // Wrapped forearm bracer
  drawTaperedLimb(
    ctx,
    (fElbowX + fHandX) * 0.5,
    (fElbowY + fHandY) * 0.5,
    fHandX,
    fHandY,
    3.9,
    3.2,
    primaryColor
  )

  // Katana hilt + curved steel blade
  ctx.save()
  ctx.translate(fHandX, fHandY)
  ctx.rotate(strike > 0.12 ? 0.35 + strike * 0.85 : -0.78 + Math.sin(clock * 4) * 0.05)
  ctx.fillStyle = '#1e293b'
  ctx.fillRect(-3, -2, 6, 15)
  ctx.fillStyle = '#facc15'
  ctx.fillRect(-6.5, -3.5, 13, 3)
  // Curved blade steel + energy edge
  const bladeGrad = ctx.createLinearGradient(0, -4, 0, -56)
  bladeGrad.addColorStop(0, '#cbd5e1')
  bladeGrad.addColorStop(0.65, '#f8fafc')
  bladeGrad.addColorStop(1, primaryColor)
  ctx.fillStyle = bladeGrad
  ctx.beginPath()
  ctx.moveTo(-2.5, -3.5)
  ctx.quadraticCurveTo(-5, -30, -1, -56)
  ctx.lineTo(3, -50)
  ctx.quadraticCurveTo(0, -28, 2.5, -3.5)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  ctx.restore()
}

/* ── 2. MEDIEVAL KNIGHT & MONSTER RIGS (Dungeon Quest / Boss Raid) ──────── */

export interface KnightRigOptions {
  x: number
  floorY: number
  lunge: number
  hit: number
  shieldFlash: number
  bladeColor: string
  bladeGlow: string
  manaFull: boolean
  clock: number
}

export function drawMedievalKnightRig(ctx: CanvasRenderingContext2D, opts: KnightRigOptions): void {
  const { x, floorY, lunge, hit, shieldFlash, bladeColor, bladeGlow, manaFull, clock } = opts
  const bob = Math.sin(clock * 5) * 2.2
  const advance = Math.sin(Math.min(1, lunge) * Math.PI) * 140
  const recoil = hit * 18
  const kx = x + advance - recoil

  // Floor contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)'
  ctx.beginPath()
  ctx.ellipse(kx, floorY + 4, 34, 8.5, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.translate(kx, floorY + bob)

  // Mana ultimate aura
  if (manaFull) {
    const aura = ctx.createRadialGradient(0, -52, 8, 0, -52, 68)
    aura.addColorStop(0, 'rgba(250, 204, 21, 0.34)')
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)')
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.arc(0, -52, 68, 0, Math.PI * 2)
    ctx.fill()
  }

  // Flowing crimson paladin cloak
  const capeWave = Math.sin(clock * 7.2) * 6 + lunge * 18
  const capeGrad = ctx.createLinearGradient(-8, -74, -44, -8)
  capeGrad.addColorStop(0, '#991b1b')
  capeGrad.addColorStop(1, '#450a0a')
  ctx.fillStyle = capeGrad
  ctx.beginPath()
  ctx.moveTo(-6, -74)
  ctx.quadraticCurveTo(-32 - capeWave, -44, -44 - capeWave, -6)
  ctx.lineTo(-14, -12)
  ctx.closePath()
  ctx.fill()

  const lean = lunge * 0.22 - hit * 0.14
  const hipX = 0
  const hipY = -42
  const shX = hipX + Math.sin(lean) * 32
  const shY = hipY - Math.cos(lean) * 32

  // Articulated armored legs (steel cuisses + poleyn knee cops + greaves + sabatons)
  const backKneeX = -10 - lunge * 6
  const backKneeY = -21
  drawTaperedLimb(ctx, -4, hipY, backKneeX, backKneeY, 6.8, 5.2, '#334155')
  drawTaperedLimb(ctx, backKneeX, backKneeY, backKneeX - 7, -3, 5, 3.8, '#475569')
  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.roundRect(backKneeX - 11, -5, 16, 7, 2.5)
  ctx.fill()

  const frontKneeX = 11 + lunge * 8
  const frontKneeY = -21
  drawTaperedLimb(ctx, 4, hipY, frontKneeX, frontKneeY, 7, 5.4, '#64748b')
  drawTaperedLimb(ctx, frontKneeX, frontKneeY, frontKneeX + 5, -3, 5.2, 4, '#94a3b8')
  ctx.fillStyle = '#334155'
  ctx.beginPath()
  ctx.roundRect(frontKneeX + 1, -5, 17, 7, 2.5)
  ctx.fill()

  // Layered steel cuirass & gold waist tassets
  ctx.save()
  ctx.translate(hipX, hipY)
  ctx.rotate(lean)
  const plateGrad = ctx.createLinearGradient(-13, -34, 15, 4)
  plateGrad.addColorStop(0, hit > 0.2 ? '#ef4444' : '#e2e8f0')
  plateGrad.addColorStop(0.5, '#64748b')
  plateGrad.addColorStop(1, '#1e293b')
  ctx.fillStyle = plateGrad
  ctx.beginPath()
  ctx.moveTo(-13, -34)
  ctx.quadraticCurveTo(0, -37, 14, -33)
  ctx.lineTo(10, -2)
  ctx.quadraticCurveTo(0, 4, -10, -2)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  // Gold heraldic trim & belt
  ctx.fillStyle = '#f59e0b'
  ctx.beginPath()
  ctx.moveTo(2, -26)
  ctx.lineTo(8, -16)
  ctx.lineTo(2, -6)
  ctx.lineTo(-4, -16)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#78350f'
  ctx.fillRect(-10.5, -5, 21, 5)
  ctx.fillStyle = '#facc15'
  ctx.fillRect(-2, -5.5, 6, 6)
  ctx.restore()

  // Sculpted Sallet / Paladin Visored Helm + crimson plume
  ctx.save()
  ctx.translate(shX + 2, shY - 12)
  ctx.rotate(lean * 0.5)
  // Plume
  ctx.fillStyle = '#dc2626'
  ctx.beginPath()
  ctx.moveTo(-3, -12)
  ctx.quadraticCurveTo(-24 - capeWave * 0.3, -18, -30 - capeWave * 0.3, -2)
  ctx.quadraticCurveTo(-15, -6, -3, -5)
  ctx.closePath()
  ctx.fill()
  // Steel helm dome & beveled visor
  const helmGrad = ctx.createLinearGradient(-10, -14, 12, 10)
  helmGrad.addColorStop(0, '#f8fafc')
  helmGrad.addColorStop(0.55, '#94a3b8')
  helmGrad.addColorStop(1, '#334155')
  ctx.fillStyle = helmGrad
  ctx.beginPath()
  ctx.moveTo(-8, -10)
  ctx.bezierCurveTo(-2, -16, 10, -12, 13, -1)
  ctx.lineTo(14.5, 4)
  ctx.lineTo(6, 10)
  ctx.lineTo(-7, 9)
  ctx.bezierCurveTo(-12, 3, -12, -5, -8, -10)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 1.4
  ctx.stroke()
  // Visor eye slit + subtle glow
  ctx.fillStyle = '#090d16'
  ctx.fillRect(2, -3.5, 11.5, 3.6)
  ctx.fillStyle = manaFull ? '#facc15' : '#38bdf8'
  ctx.fillRect(5, -2.5, 7, 1.7)
  ctx.restore()

  // Armored Sword Arm + Upgradeable Claymore
  const swing =
    lunge > 0.05 ? -0.95 + Math.sin(lunge * Math.PI) * 2.15 : -0.35 + Math.sin(clock * 4) * 0.06
  ctx.save()
  ctx.translate(shX + 6, shY + 4)
  // Pauldron shoulder plate
  ctx.fillStyle = '#cbd5e1'
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.ellipse(-2, -1, 8.5, 6.5, 0.25, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.rotate(swing)
  drawTaperedLimb(ctx, 0, 0, 6, 14, 4.8, 3.8, '#64748b')
  // Hilt & gold crossguard
  ctx.fillStyle = '#78350f'
  ctx.fillRect(3, 6, 5.5, 13)
  ctx.fillStyle = '#f59e0b'
  ctx.fillRect(-5, 3, 21, 4.2)
  // Tapered double-edged greatsword blade
  ctx.shadowColor = bladeGlow
  ctx.shadowBlur = manaFull ? 18 : 10
  ctx.fillStyle = bladeColor
  ctx.beginPath()
  ctx.moveTo(1.5, 3)
  ctx.lineTo(2.5, -56)
  ctx.lineTo(5.8, -68)
  ctx.lineTo(9, -56)
  ctx.lineTo(10, 3)
  ctx.closePath()
  ctx.fill()
  ctx.shadowBlur = 0
  // Central fuller highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(5.8, 0)
  ctx.lineTo(5.8, -55)
  ctx.stroke()
  ctx.restore()

  // Raised Heraldic Kite Shield (shimmers gold on Parry!)
  ctx.save()
  ctx.translate(shX + 18, shY + 18)
  ctx.fillStyle = shieldFlash > 0.1 ? '#fef08a' : '#1e3a8a'
  ctx.strokeStyle = shieldFlash > 0.1 ? '#facc15' : '#fbbf24'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(-11, -16)
  ctx.lineTo(11, -16)
  ctx.lineTo(11, 3)
  ctx.quadraticCurveTo(0, 20, -11, 3)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Shield cross crest
  ctx.fillStyle = '#fbbf24'
  ctx.fillRect(-1.6, -12, 3.2, 24)
  ctx.fillRect(-7.5, -4, 15, 3.2)
  ctx.restore()

  ctx.restore()
}

export interface MonsterRigOptions {
  x: number
  floorY: number
  kind: 'goblin' | 'skeleton' | 'minotaur' | 'dragon'
  lunge: number
  hit: number
  danger: boolean
  enraged: boolean
  clock: number
}

export function drawDungeonMonsterRig(
  ctx: CanvasRenderingContext2D,
  opts: MonsterRigOptions
): void {
  const { x, floorY, kind, lunge, hit, danger, enraged, clock } = opts
  const bob = Math.sin(clock * 4.4 + 1.2) * 3.2
  const advance = Math.sin(Math.min(1, lunge) * Math.PI) * 125
  const recoil = hit * 22
  const mx = x - advance + recoil

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
  ctx.beginPath()
  ctx.ellipse(mx, floorY + 5, kind === 'dragon' ? 56 : 40, 10, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.translate(mx, floorY + bob)

  // Telegraph danger / enraged aura
  if (danger || enraged) {
    const aura = ctx.createRadialGradient(0, -56, 12, 0, -56, 88)
    aura.addColorStop(0, danger ? 'rgba(239, 68, 68, 0.44)' : 'rgba(249, 115, 22, 0.25)')
    aura.addColorStop(1, 'rgba(239, 68, 68, 0)')
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.arc(0, -56, 88, 0, Math.PI * 2)
    ctx.fill()
  }

  const flash = hit > 0.2

  if (kind === 'goblin') {
    const skin = flash ? '#ffffff' : '#4d7c0f'
    const skinLit = flash ? '#ffffff' : '#65a30d'
    // Articulated hunched legs
    drawTaperedLimb(ctx, -6, -28, -14, -13, 5.5, 4, '#365314')
    drawTaperedLimb(ctx, -14, -13, -18, -2, 4, 3, skin)
    drawTaperedLimb(ctx, 8, -28, 15, -12, 5.5, 4, '#365314')
    drawTaperedLimb(ctx, 15, -12, 12, -2, 4, 3, skin)
    // Hunched muscular torso + strapped leather vest
    drawTaperedLimb(ctx, 6, -30, -8, -56, 15, 13, '#78350f', '#451a03')
    // Pointed goblin ears & furrowed fierce head
    ctx.fillStyle = skinLit
    ctx.beginPath()
    ctx.moveTo(4, -68)
    ctx.lineTo(30, -80)
    ctx.lineTo(10, -58)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(-10, -64, 15, 13, -0.15, 0, Math.PI * 2)
    ctx.fill()
    // Glowing fierce eyes
    ctx.fillStyle = danger ? '#ef4444' : '#facc15'
    ctx.beginPath()
    ctx.ellipse(-17, -66, 3.4, 2.2, 0.2, 0, Math.PI * 2)
    ctx.ellipse(-9, -65, 3, 2, -0.2, 0, Math.PI * 2)
    ctx.fill()
    // Sinewy weapon arm + serrated steel cleaver
    const cleaverWave = Math.sin(clock * 6) * 5
    drawTaperedLimb(ctx, -10, -52, -26, -42, 4.8, 3.6, skinLit)
    ctx.fillStyle = '#cbd5e1'
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(-26, -44)
    ctx.lineTo(-60, -70 - cleaverWave)
    ctx.lineTo(-50, -38 - cleaverWave * 0.4)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  } else if (kind === 'skeleton') {
    const bone = flash ? '#ffffff' : '#e2e8f0'
    // Tattered necromancer royal cloak
    ctx.fillStyle = '#1e1b4b'
    ctx.beginPath()
    ctx.moveTo(10, -76)
    ctx.lineTo(38, -4)
    ctx.lineTo(-10, -8)
    ctx.closePath()
    ctx.fill()
    // Articulated skeletal legs
    drawTaperedLimb(ctx, -8, -34, -14, -2, 3.6, 2.8, bone)
    drawTaperedLimb(ctx, 8, -34, 14, -2, 3.6, 2.8, bone)
    // Spine + curved anatomical ribcage
    drawTaperedLimb(ctx, 0, -72, 0, -34, 4, 3.2, '#cbd5e1')
    ctx.strokeStyle = bone
    ctx.lineWidth = 3.6
    for (let ry = -66; ry <= -40; ry += 8) {
      ctx.beginPath()
      ctx.moveTo(-16, ry)
      ctx.quadraticCurveTo(0, ry - 4, 16, ry)
      ctx.stroke()
    }
    // Horned skull with articulated jaw
    ctx.fillStyle = bone
    ctx.beginPath()
    ctx.arc(0, -86, 15.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.roundRect(-8, -77, 16, 8, 3)
    ctx.fill()
    ctx.strokeStyle = '#94a3b8'
    ctx.lineWidth = 4.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-11, -94)
    ctx.quadraticCurveTo(-24, -110, -14, -117)
    ctx.moveTo(11, -94)
    ctx.quadraticCurveTo(24, -110, 14, -117)
    ctx.stroke()
    // Glowing eye sockets
    ctx.fillStyle = danger ? '#ef4444' : '#38bdf8'
    ctx.beginPath()
    ctx.arc(-6.5, -87, 3.6, 0, Math.PI * 2)
    ctx.arc(4.5, -87, 3.6, 0, Math.PI * 2)
    ctx.fill()
    // Skeletal arm & crescent battle-axe
    drawTaperedLimb(ctx, -14, -64, -30, -48, 3.8, 3, bone)
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 4.5
    ctx.beginPath()
    ctx.moveTo(-18, -12)
    ctx.lineTo(-38, -94)
    ctx.stroke()
    ctx.fillStyle = '#cbd5e1'
    ctx.beginPath()
    ctx.arc(-40, -82, 18, Math.PI * 0.45, Math.PI * 1.55)
    ctx.fill()
  } else if (kind === 'minotaur') {
    const hide = flash ? '#ffffff' : '#1e1b4b'
    // Thick armored legs
    drawTaperedLimb(ctx, -14, -36, -20, -2, 10, 7, '#0f172a')
    drawTaperedLimb(ctx, 14, -36, 20, -2, 10, 7, '#0f172a')
    // Broad sculpted muscular torso
    drawTaperedLimb(ctx, 0, -34, 0, -86, 24, 30, hide, enraged ? '#ef4444' : '#f97316')
    // Glowing obsidian magma fissures
    ctx.strokeStyle = '#fb923c'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(-12, -78)
    ctx.lineTo(0, -56)
    ctx.lineTo(13, -72)
    ctx.stroke()
    // Bovine horned head
    ctx.fillStyle = '#312e81'
    ctx.beginPath()
    ctx.ellipse(-4, -104, 19, 17, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#fef3c7'
    ctx.lineWidth = 6.5
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-16, -110)
    ctx.quadraticCurveTo(-40, -116, -34, -136)
    ctx.moveTo(12, -110)
    ctx.quadraticCurveTo(36, -116, 30, -136)
    ctx.stroke()
    ctx.fillStyle = '#ef4444'
    ctx.fillRect(-14, -107, 7, 3.8)
    ctx.fillRect(0, -107, 7, 3.8)
    // Heavy iron warhammer
    drawTaperedLimb(ctx, -24, -76, -38, -54, 8, 6.5, hide)
    ctx.strokeStyle = '#78350f'
    ctx.lineWidth = 5.5
    ctx.beginPath()
    ctx.moveTo(-22, -24)
    ctx.lineTo(-48, -86)
    ctx.stroke()
    ctx.fillStyle = '#64748b'
    ctx.beginPath()
    ctx.roundRect(-62, -94, 28, 20, 4)
    ctx.fill()
  } else {
    // Winged Crimson Dragon with beating articulated wings & glowing maw
    const wingFlap = Math.sin(clock * 6.4) * 19
    // Leathery wing membrane
    ctx.fillStyle = '#7f1d1d'
    ctx.strokeStyle = '#ef4444'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(12, -78)
    ctx.lineTo(68, -138 - wingFlap)
    ctx.lineTo(78, -68 - wingFlap * 0.4)
    ctx.quadraticCurveTo(48, -66, 24, -46)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Dragon hind legs & tail
    drawTaperedLimb(ctx, 18, -28, 52, -10 + Math.sin(clock * 5) * 6, 9, 3, '#7f1d1d')
    drawTaperedLimb(ctx, -10, -32, -16, -2, 10, 6, '#7f1d1d')
    drawTaperedLimb(ctx, 14, -32, 22, -2, 10, 6, '#991b1b')

    // Scaled dragon chest + golden armored belly plates
    ctx.fillStyle = flash ? '#ffffff' : '#991b1b'
    ctx.beginPath()
    ctx.ellipse(4, -56, 32, 40, 0.14, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f59e0b'
    ctx.beginPath()
    ctx.ellipse(-10, -52, 13, 28, 0.1, 0, Math.PI * 2)
    ctx.fill()

    // Sinuous draconic neck & fierce horned head
    drawTaperedLimb(ctx, -2, -82, -26, -104, 13, 9.5, flash ? '#ffffff' : '#b91c1c')
    ctx.fillStyle = flash ? '#ffffff' : '#b91c1c'
    ctx.beginPath()
    ctx.moveTo(-22, -114)
    ctx.lineTo(-56, -104)
    ctx.lineTo(-48, -94)
    ctx.lineTo(-20, -96)
    ctx.closePath()
    ctx.fill()

    // Swept horns & fiery slitted eye
    ctx.strokeStyle = '#fde68a'
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-24, -110)
    ctx.lineTo(-8, -134)
    ctx.stroke()
    ctx.fillStyle = '#fde047'
    ctx.beginPath()
    ctx.arc(-34, -106, 3.8, 0, Math.PI * 2)
    ctx.fill()

    if (danger) {
      const fire = ctx.createRadialGradient(-56, -100, 2, -56, -100, 24)
      fire.addColorStop(0, '#ffffff')
      fire.addColorStop(0.4, '#facc15')
      fire.addColorStop(1, 'rgba(239, 68, 68, 0)')
      ctx.fillStyle = fire
      ctx.beginPath()
      ctx.arc(-56, -100, 24, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  ctx.restore()
}

/* ── 3. TOP-DOWN SURVIVOR & UNDEAD RIGS (Zombie Outbreak / Speed Blitz) ─── */

export interface TopDownSurvivorOptions {
  x: number
  y: number
  aimAngle: number
  muzzleFlash: number
  damageFlash: number
}

export function drawTopDownSurvivorRig(
  ctx: CanvasRenderingContext2D,
  opts: TopDownSurvivorOptions
): void {
  const { x, y, aimAngle, muzzleFlash, damageFlash } = opts
  const kick = muzzleFlash * 3.5

  ctx.save()
  ctx.translate(x, y)

  // Subtle tactical defensive perimeter ring
  ctx.strokeStyle = damageFlash > 0.1 ? 'rgba(239, 68, 68, 0.72)' : 'rgba(56, 189, 248, 0.24)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(0, 0, 32, 0, Math.PI * 2)
  ctx.stroke()

  ctx.rotate(aimAngle)

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
  ctx.beginPath()
  ctx.ellipse(-2, 3, 15, 17, 0, 0, Math.PI * 2)
  ctx.fill()

  // Tactical field backpack
  ctx.fillStyle = '#334155'
  ctx.strokeStyle = '#0f172a'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.roundRect(-15, -9, 9, 18, 3)
  ctx.fill()
  ctx.stroke()

  // Articulated left support arm & right trigger arm holding rifle
  drawTaperedLimb(ctx, 0, -13, 13 - kick, -2, 4.4, 3.2, '#1e293b')
  drawTaperedLimb(ctx, 0, 12, 9 - kick, 5, 4.4, 3.2, '#1e293b')
  // Hands gripping forend & pistol grip
  ctx.fillStyle = '#dfa47e'
  ctx.beginPath()
  ctx.arc(14 - kick, -1, 2.7, 0, Math.PI * 2)
  ctx.arc(8 - kick, 5, 2.7, 0, Math.PI * 2)
  ctx.fill()

  // Detailed tactical carbine rifle (stock, receiver, barrel, flashlight mount)
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(2 - kick, 1, 22, 4.4)
  ctx.fillStyle = '#64748b'
  ctx.fillRect(19 - kick, 2, 11, 2.4)
  ctx.fillStyle = '#38bdf8'
  ctx.fillRect(16 - kick, -0.4, 5, 1.8)

  // Star-shaped tactical muzzle flash
  if (muzzleFlash > 0.1) {
    ctx.save()
    ctx.translate(32 - kick, 3.2)
    ctx.fillStyle = '#fef08a'
    ctx.beginPath()
    const r = 9 * muzzleFlash
    ctx.moveTo(r * 1.4, 0)
    ctx.lineTo(0, -r * 0.55)
    ctx.lineTo(-r * 0.3, 0)
    ctx.lineTo(0, r * 0.55)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  // Broad anatomical shoulders & tactical plate carrier
  ctx.fillStyle = '#1e3a5f'
  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.ellipse(-2, 0, 9.5, 15.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Realistic human head from above (sculpted hair crown + subtle nose/cap brim)
  ctx.fillStyle = '#dfa47e'
  ctx.beginPath()
  ctx.arc(2.5, 0, 7.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(0.5, 0, 7.4, Math.PI * 0.32, Math.PI * 1.68)
  ctx.closePath()
  ctx.fill()
  // Tactical cap brim
  ctx.fillStyle = '#1e293b'
  ctx.beginPath()
  ctx.ellipse(6.5, 0, 3.2, 5.2, 0, -Math.PI * 0.5, Math.PI * 0.5)
  ctx.fill()

  ctx.restore()
}

export interface TopDownZombieOptions {
  x: number
  y: number
  angle: number
  radius: number
  kind: 'walker' | 'sprinter' | 'brute' | 'grenadier'
  hitFlash: number
  wobble: number
  clock: number
}

export function drawTopDownZombieRig(
  ctx: CanvasRenderingContext2D,
  opts: TopDownZombieOptions
): void {
  const { x, y, angle, radius, kind, hitFlash, wobble, clock } = opts
  const sway = Math.sin(clock * (kind === 'sprinter' ? 12 : 6) + wobble) * 0.2
  const reachL = Math.sin(clock * (kind === 'sprinter' ? 11 : 5) + wobble) * 3.5
  const reachR = -reachL

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle + sway)

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)'
  ctx.beginPath()
  ctx.ellipse(-2, 4, radius + 3, radius * 0.9, 0, 0, Math.PI * 2)
  ctx.fill()

  const flash = hitFlash > 0.2
  const skin = flash
    ? '#ffffff'
    : kind === 'sprinter'
      ? '#84cc16'
      : kind === 'brute'
        ? '#64748b'
        : kind === 'grenadier'
          ? '#eab308'
          : '#65a30d'
  const jacket =
    kind === 'brute'
      ? '#0f172a'
      : kind === 'grenadier'
        ? '#78350f'
        : kind === 'sprinter'
          ? '#7f1d1d'
          : '#334155'

  // Articulated reaching undead arms (asymmetrical organic shamble)
  const armW = kind === 'brute' ? 4.8 : 3.4
  drawTaperedLimb(
    ctx,
    1,
    -radius * 0.72,
    radius + 7 + reachL,
    -radius * 0.42,
    armW,
    armW * 0.7,
    skin
  )
  drawTaperedLimb(ctx, 1, radius * 0.72, radius + 7 + reachR, radius * 0.42, armW, armW * 0.7, skin)

  // Broad hunched shoulders & tattered jacket / riot armor
  ctx.fillStyle = jacket
  ctx.beginPath()
  ctx.ellipse(-2, 0, radius * 0.68, radius * 1.06, 0, 0, Math.PI * 2)
  ctx.fill()
  if (kind === 'brute') {
    ctx.strokeStyle = '#94a3b8'
    ctx.lineWidth = 1.6
    ctx.stroke()
  } else if (kind === 'grenadier') {
    // Glowing golden frag-grenade rig on shoulders
    ctx.fillStyle = '#facc15'
    ctx.beginPath()
    ctx.arc(-2, -radius * 0.58, 3.2, 0, Math.PI * 2)
    ctx.arc(-2, radius * 0.58, 3.2, 0, Math.PI * 2)
    ctx.fill()
  }

  // Head & sparse hair/scalp contour
  ctx.fillStyle = skin
  ctx.beginPath()
  ctx.arc(3.5, 0, radius * 0.54, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)'
  ctx.beginPath()
  ctx.arc(1.5, 0, radius * 0.46, Math.PI * 0.4, Math.PI * 1.6)
  ctx.closePath()
  ctx.fill()

  // Piercing undead eyes
  ctx.fillStyle = kind === 'grenadier' ? '#fef08a' : '#ef4444'
  ctx.beginPath()
  ctx.arc(7.5, -3.2, 1.7, 0, Math.PI * 2)
  ctx.arc(7.5, 3.2, 1.7, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}
