/**
 * Reusable TypingZone Hero Character Renderer (`drawTypingZoneHero`).
 * Shared across Fire Leap, Skyline Parkour, and any future side-scrolling
 * or action games so the platform has one iconic, high-craft protagonist.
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

export function drawTypingZoneHero(
  ctx: CanvasRenderingContext2D,
  opts: HeroRenderOptions
): void {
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

  // Dynamic ground shadow scales with altitude
  if (alpha >= 0.9) {
    const shadowScale = Math.max(0.26, 1 - altitude / 240)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
    ctx.beginPath()
    ctx.ellipse(x, groundY + 2, 18 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, py)

  // Fast-slam downward energy cone
  if (slamming && inAir) {
    const aura = ctx.createLinearGradient(0, -72, 0, 6)
    aura.addColorStop(0, 'transparent')
    aura.addColorStop(1, `${accent}72`)
    ctx.fillStyle = aura
    ctx.beginPath()
    ctx.moveTo(-16, -66)
    ctx.lineTo(16, -66)
    ctx.lineTo(22, 2)
    ctx.lineTo(-22, 2)
    ctx.closePath()
    ctx.fill()
  }

  // Optional mid-air somersault rotation around character center
  if (inAir && flipAngle !== 0) {
    ctx.translate(0, -26)
    ctx.rotate(flipAngle)
    ctx.translate(0, 26)
  }

  const cycle = clock * 16
  const bob = inAir ? 0 : Math.abs(Math.sin(cycle)) * 3.5

  // Multi-wave flowing crimson scarf/cape
  const scarfY = sliding ? -20 : -40 - bob
  const w1 = Math.sin(clock * 14) * 5
  const w2 = Math.cos(clock * 14) * 7
  ctx.fillStyle = '#ef4444'
  ctx.beginPath()
  ctx.moveTo(-4, scarfY)
  ctx.quadraticCurveTo(-18, scarfY - 4 + w1, -36, scarfY + 4 + w2)
  ctx.lineTo(-32, scarfY + 11 + w2)
  ctx.quadraticCurveTo(-16, scarfY + 5 + w1, -4, scarfY + 6)
  ctx.closePath()
  ctx.fill()

  if (sliding) {
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.roundRect(-18, -22, 34, 14, 7)
    ctx.fill()
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(12, -13, 14, 9, 4)
    ctx.fill()
    ctx.fillStyle = bodyColor
    ctx.beginPath()
    ctx.arc(-8, -24, 9.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(-5, -27, 9, 4.5, 2)
    ctx.fill()
    ctx.restore()
    return
  }

  const legA = inAir ? 0.55 : Math.sin(cycle) * 0.72
  const legB = inAir ? -0.45 : -Math.sin(cycle) * 0.72

  const drawLeg = (hipAngle: number, shade: string) => {
    ctx.save()
    ctx.translate(-1, -20 - bob)
    ctx.rotate(hipAngle)
    ctx.fillStyle = shade
    ctx.beginPath()
    ctx.roundRect(-4.5, 0, 9, 13, 4)
    ctx.fill()
    ctx.translate(0, 11)
    ctx.rotate(hipAngle > 0 ? 0.25 : 0.65)
    ctx.beginPath()
    ctx.roundRect(-4, 0, 8, 12, 3.5)
    ctx.fill()
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.roundRect(-3, 9, 12, 5.5, 2.5)
    ctx.fill()
    ctx.restore()
  }

  drawLeg(legB, '#334155')

  // Athletic jacket torso + accent chest stripe
  ctx.save()
  ctx.translate(0, -39 - bob)
  ctx.rotate(inAir ? 0.12 : 0.18)
  ctx.fillStyle = bodyColor
  ctx.beginPath()
  ctx.roundRect(-9, 0, 18, 22, 7)
  ctx.fill()
  ctx.fillStyle = accent
  ctx.fillRect(2, 4, 5, 14)
  ctx.restore()

  drawLeg(legA, bodyColor)

  // Swinging arm + glove
  ctx.save()
  ctx.translate(2, -35 - bob)
  ctx.rotate(inAir ? -0.9 : -legA * 0.85)
  ctx.fillStyle = bodyColor
  ctx.beginPath()
  ctx.roundRect(-3.5, 0, 7, 15, 3.5)
  ctx.fill()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(0, 15, 3.8, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Hooded helmet + glowing visor + glass highlight
  ctx.save()
  ctx.translate(4, -48 - bob)
  ctx.fillStyle = bodyColor
  ctx.beginPath()
  ctx.arc(0, 0, 10.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.roundRect(1, -3.5, 9.5, 5, 2.5)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.24)'
  ctx.beginPath()
  ctx.ellipse(-2, -6, 5, 2.2, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.restore()
}
