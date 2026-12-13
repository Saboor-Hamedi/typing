/**
 * Reusable TypingZone Hero Character Renderer (`drawTypingZoneHero`).
 * Shared across Fire Leap, Skyline Parkour, and side-scrolling action games so
 * the platform has one iconic, detailed, expressive protagonist: an armored
 * cyber-runner with shaded parka jacket, glowing angular visor helmet, dual-tail
 * crimson scarf, articulated legs with illuminated sprint soles, and jump jet glow.
 */

export interface HeroRenderOptions {
  x: number
  groundY: number
  altitude: number
  accent: string
  bodyColor: string
  clock: number
  sliding?: boolean
  slamming?: boolean
  flipAngle?: number
  alpha?: number
}

export function drawTypingZoneHero(ctx: CanvasRenderingContext2D, opts: HeroRenderOptions): void {
  const {
    x,
    groundY,
    altitude,
    accent,
    bodyColor,
    clock,
    sliding = false,
    slamming = false,
    flipAngle = 0,
    alpha = 1
  } = opts

  const py = groundY - altitude
  const inAir = altitude > 2

  // Dynamic soft ground contact shadow that scales with altitude
  if (alpha >= 0.85) {
    const shadowScale = Math.max(0.24, 1 - altitude / 250)
    const shadowGrad = ctx.createRadialGradient(x, groundY + 2, 2, x, groundY + 2, 22 * shadowScale)
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.36)')
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = shadowGrad
    ctx.beginPath()
    ctx.ellipse(x, groundY + 2, 22 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, py)

  // Fast-slam plasma dive cone
  if (slamming && inAir) {
    const aura = ctx.createLinearGradient(0, -78, 0, 8)
    aura.addColorStop(0, 'transparent')
    aura.addColorStop(0.55, `${accent}38`)
    aura.addColorStop(1, `${accent}95`)
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.moveTo(-18, -74)
    ctx.lineTo(18, -74)
    ctx.lineTo(25, 4)
    ctx.lineTo(-25, 4)
    ctx.closePath()
    ctx.fill()
  }

  // Optional mid-air parkour somersault rotation around character center
  if (inAir && flipAngle !== 0) {
    ctx.translate(0, -28)
    ctx.rotate(flipAngle)
    ctx.translate(0, 28)
  }

  const cycle = clock * 15
  const bob = inAir ? 0 : Math.abs(Math.sin(cycle)) * 3.2
  const darkArmor = '#1e293b'
  const midArmor = '#334155'
  const highlight = 'rgba(255, 255, 255, 0.28)'

  // Dual-ribbon flowing crimson scarf (back ribbon + front ribbon with specular sheen)
  const scarfY = sliding ? -20 : -41 - bob
  const w1 = Math.sin(clock * 13.5) * 5.5
  const w2 = Math.cos(clock * 13.5) * 7.5
  const w3 = Math.sin(clock * 13.5 - 1.1) * 6

  // Secondary lower scarf tail
  ctx.fillStyle = '#b91c1c'
  ctx.beginPath()
  ctx.moveTo(-3, scarfY + 3)
  ctx.quadraticCurveTo(-18, scarfY + 3 + w3, -34, scarfY + 12 + w2 * 0.85)
  ctx.lineTo(-29, scarfY + 17 + w2 * 0.85)
  ctx.quadraticCurveTo(-15, scarfY + 9 + w3, -3, scarfY + 8)
  ctx.closePath()
  ctx.fill()

  // Main upper scarf tail
  const scarfGrad = ctx.createLinearGradient(-4, scarfY, -40, scarfY + 8)
  scarfGrad.addColorStop(0, '#ef4444')
  scarfGrad.addColorStop(0.65, '#f43f5e')
  scarfGrad.addColorStop(1, '#991b1b')
  ctx.fillStyle = scarfGrad
  ctx.beginPath()
  ctx.moveTo(-4, scarfY - 1)
  ctx.quadraticCurveTo(-20, scarfY - 6 + w1, -40, scarfY + 3 + w2)
  ctx.lineTo(-35, scarfY + 10 + w2)
  ctx.quadraticCurveTo(-18, scarfY + 3 + w1, -4, scarfY + 6)
  ctx.closePath()
  ctx.fill()

  // Low tactical slide pose
  if (sliding) {
    // Trailing leg
    ctx.fillStyle = midArmor
    ctx.beginPath()
    ctx.roundRect(-24, -13, 20, 8, 4)
    ctx.fill()

    // Forward armored jacket body
    ctx.fillStyle = darkArmor
    ctx.beginPath()
    ctx.roundRect(-16, -24, 30, 15, 7)
    ctx.fill()
    ctx.strokeStyle = bodyColor
    ctx.lineWidth = 1.4
    ctx.stroke()

    // Accent jacket stripe
    ctx.fillStyle = accent
    ctx.fillRect(-6, -22, 14, 3.5)

    // Extended forward boot with glowing sole
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.roundRect(10, -14, 17, 10, 4.5)
    ctx.fill()
    ctx.fillStyle = accent
    ctx.fillRect(14, -6, 12, 3)

    // Helmet + angular visor
    ctx.save()
    ctx.translate(-9, -27)
    drawHelmet(ctx, bodyColor, darkArmor, accent, highlight, -0.15)
    ctx.restore()

    ctx.restore()
    return
  }

  const legA = inAir ? 0.58 : Math.sin(cycle) * 0.78
  const legB = inAir ? -0.52 : -Math.sin(cycle) * 0.78

  const drawLeg = (hipAngle: number, thighColor: string, shinColor: string, isFront: boolean) => {
    ctx.save()
    ctx.translate(-1, -21 - bob)
    ctx.rotate(hipAngle)

    // Thigh + knee pad
    ctx.fillStyle = thighColor
    ctx.beginPath()
    ctx.roundRect(-4.8, 0, 9.6, 13.5, 4.2)
    ctx.fill()

    // Shin & cyber-sprint boot
    ctx.translate(0, 11.5)
    const kneeBend = inAir ? (isFront ? 0.45 : 0.85) : hipAngle > 0 ? 0.22 : 0.78
    ctx.rotate(kneeBend)

    ctx.fillStyle = shinColor
    ctx.beginPath()
    ctx.roundRect(-4.2, 0, 8.4, 12.5, 3.8)
    ctx.fill()

    // Knee cap accent
    if (isFront) {
      ctx.fillStyle = accent
      ctx.beginPath()
      ctx.roundRect(1.5, -1, 3.5, 4.5, 1.5)
      ctx.fill()
    }

    // Boot chassis + glowing energy sole
    ctx.fillStyle = darkArmor
    ctx.beginPath()
    ctx.roundRect(-4, 9, 13.5, 6.2, 2.8)
    ctx.fill()
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(-3.5, 13, 12.5, 2.4, 1.2)
    ctx.fill()

    // Mid-air thruster puff under boot sole
    if (inAir && isFront) {
      const jet = ctx.createLinearGradient(0, 15, -6, 25)
      jet.addColorStop(0, `${accent}cc`)
      jet.addColorStop(1, 'transparent')
      ctx.fillStyle = jet
      ctx.beginPath()
      ctx.moveTo(-2, 15)
      ctx.lineTo(7, 15)
      ctx.lineTo(1, 25 + Math.sin(clock * 40) * 3)
      ctx.closePath()
      ctx.fill()
    }

    ctx.restore()
  }

  // Back arm (pumping behind torso)
  ctx.save()
  ctx.translate(-2, -36 - bob)
  ctx.rotate(inAir ? 0.85 : legA * 0.9)
  ctx.fillStyle = midArmor
  ctx.beginPath()
  ctx.roundRect(-3.2, 0, 6.4, 14, 3)
  ctx.fill()
  ctx.restore()

  // Back leg
  drawLeg(legB, midArmor, darkArmor, false)

  // Layered athletic cyber-parka torso
  ctx.save()
  ctx.translate(0, -40 - bob)
  ctx.rotate(inAir ? 0.14 : 0.22)

  // Compact thruster backpack
  ctx.fillStyle = midArmor
  ctx.beginPath()
  ctx.roundRect(-13.5, 3, 6.5, 13.5, 3)
  ctx.fill()
  ctx.fillStyle = accent
  ctx.fillRect(-12, 6, 2.5, 7)

  // Main torso jacket
  ctx.fillStyle = darkArmor
  ctx.strokeStyle = bodyColor
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.roundRect(-8.5, 0, 18.5, 22.5, 7)
  ctx.fill()
  ctx.stroke()

  // Upper chest armor plate + bright energy chevron
  ctx.fillStyle = bodyColor
  ctx.beginPath()
  ctx.roundRect(-5.5, 2, 14, 10, 4)
  ctx.fill()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.roundRect(1.5, 4, 6.2, 15, 2)
  ctx.fill()

  // Belt buckle
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(-8, 17, 17.5, 3.2)
  ctx.fillStyle = accent
  ctx.fillRect(1, 17.4, 5, 2.4)
  ctx.restore()

  // Front leg
  drawLeg(legA, bodyColor, midArmor, true)

  // Front pumping arm + gauntlet glove
  ctx.save()
  ctx.translate(2, -36 - bob)
  ctx.rotate(inAir ? -1.05 : -legA * 0.95)
  ctx.fillStyle = bodyColor
  ctx.beginPath()
  ctx.roundRect(-3.6, 0, 7.2, 11.5, 3.4)
  ctx.fill()
  ctx.translate(0, 10)
  ctx.rotate(-0.48)
  ctx.fillStyle = darkArmor
  ctx.beginPath()
  ctx.roundRect(-3.2, 0, 6.4, 8.5, 3)
  ctx.fill()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(0.5, 8.5, 3.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Scarf collar wrap around neck
  ctx.fillStyle = '#ef4444'
  ctx.beginPath()
  ctx.roundRect(-5.5, -42.5 - bob, 14, 5.5, 2.5)
  ctx.fill()

  // Sculpted cyber-runner helmet + glowing angular visor
  ctx.save()
  ctx.translate(4.5, -50 - bob)
  drawHelmet(ctx, bodyColor, darkArmor, accent, highlight, inAir ? -0.05 : 0.08)
  ctx.restore()

  ctx.restore()
}

function drawHelmet(
  ctx: CanvasRenderingContext2D,
  bodyColor: string,
  darkArmor: string,
  accent: string,
  highlight: string,
  tilt: number
) {
  ctx.rotate(tilt)

  // Rear aerodynamic helmet fin
  ctx.fillStyle = darkArmor
  ctx.beginPath()
  ctx.moveTo(-6, -8)
  ctx.lineTo(-14, -12)
  ctx.lineTo(-10, -2)
  ctx.closePath()
  ctx.fill()

  // Main helmet dome
  ctx.fillStyle = bodyColor
  ctx.beginPath()
  ctx.arc(0, 0, 11, 0, Math.PI * 2)
  ctx.fill()

  // Chin guard / jaw contour
  ctx.fillStyle = darkArmor
  ctx.beginPath()
  ctx.moveTo(-2, 4)
  ctx.lineTo(10.5, 2)
  ctx.quadraticCurveTo(9, 10, 1, 10.5)
  ctx.lineTo(-5, 8)
  ctx.closePath()
  ctx.fill()

  // Recessed visor bay + glowing accent visor strip
  ctx.fillStyle = '#090d16'
  ctx.beginPath()
  ctx.roundRect(-1, -5.2, 12.2, 7.2, 3)
  ctx.fill()

  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.roundRect(1.5, -3.6, 9.2, 4.2, 2)
  ctx.fill()

  // Crisp visor glass glint
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha *= 0.85
  ctx.beginPath()
  ctx.roundRect(3, -3.1, 4.2, 1.4, 0.7)
  ctx.fill()
  ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.85)

  // Dome top specular highlight
  ctx.fillStyle = highlight
  ctx.beginPath()
  ctx.ellipse(-2.5, -6.5, 5.2, 2.2, -0.32, 0, Math.PI * 2)
  ctx.fill()
}
