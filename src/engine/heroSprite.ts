/**
 * Realistic Athletic Human Parkour Runner Renderer (`drawTypingZoneHero`).
 * Shared across Fire Leap, Skyline Parkour, and Sky Hopper so TypingZone has
 * an authentic, anatomically proportioned human protagonist with multi-joint
 * kinematics, natural side-profile head & wind-swept hair, layered athletic
 * jacket, tapered legs/arms, detailed running shoes, and lifelike jump/slide poses.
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

/**
 * Draw a tapered anatomical limb segment between two points (x1, y1) -> (x2, y2).
 */
export function drawTaperedLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  fill: string | CanvasGradient,
  stroke?: string
) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len

  ctx.beginPath()
  ctx.moveTo(x1 + nx * r1, y1 + ny * r1)
  ctx.lineTo(x2 + nx * r2, y2 + ny * r2)
  ctx.arc(x2, y2, r2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false)
  ctx.lineTo(x1 - nx * r1, y1 - ny * r1)
  ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 0.8
    ctx.stroke()
  }
}

/**
 * Draw a realistic sculpted athletic sneaker at ankle position (ax, ay).
 */
function drawRunningShoe(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  angle: number,
  accent: string,
  isFront: boolean
) {
  ctx.save()
  ctx.translate(ax, ay)
  ctx.rotate(angle)

  // Upper mesh body
  ctx.fillStyle = isFront ? '#e2e8f0' : '#94a3b8'
  ctx.beginPath()
  ctx.moveTo(-4, -2.5)
  ctx.lineTo(3.5, -2.5)
  ctx.quadraticCurveTo(9.5, -1.5, 11.5, 2.2)
  ctx.lineTo(11.2, 4.2)
  ctx.lineTo(-4.8, 4.2)
  ctx.quadraticCurveTo(-5.8, 1, -4, -2.5)
  ctx.closePath()
  ctx.fill()

  // Heel counter & accent side stripe
  ctx.fillStyle = isFront ? '#1e293b' : '#0f172a'
  ctx.beginPath()
  ctx.roundRect(-4.6, -2.2, 4.2, 5.2, 1.5)
  ctx.fill()

  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.moveTo(0.2, 0.2)
  ctx.lineTo(6.5, 1.4)
  ctx.lineTo(5.8, 2.9)
  ctx.lineTo(-0.4, 1.8)
  ctx.closePath()
  ctx.fill()

  // Cushioned curved midsole
  ctx.fillStyle = '#f8fafc'
  ctx.beginPath()
  ctx.roundRect(-5, 3.3, 16.5, 2.1, 1)
  ctx.fill()

  // Dark rubber tread
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(-4.6, 5, 15.6, 1.1)

  ctx.restore()
}

/**
 * Draw a realistic human side-profile head with jawline, nose, ear, eye, and wind-swept hair.
 */
export function drawHumanHead(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  tilt: number,
  clock: number,
  accent: string
) {
  ctx.save()
  ctx.translate(hx, hy)
  ctx.rotate(tilt)

  const wind = Math.sin(clock * 16) * 1.4

  // Athletic neck
  ctx.fillStyle = '#d49a74'
  ctx.beginPath()
  ctx.moveTo(-3.2, 5.5)
  ctx.lineTo(2.4, 5.5)
  ctx.lineTo(1.8, 11.5)
  ctx.lineTo(-3.6, 11)
  ctx.closePath()
  ctx.fill()

  // Neck cast shadow under jaw
  ctx.fillStyle = 'rgba(88, 42, 22, 0.32)'
  ctx.beginPath()
  ctx.moveTo(-2.5, 5.8)
  ctx.lineTo(2.4, 5.8)
  ctx.lineTo(1.6, 8.2)
  ctx.lineTo(-2.6, 7.6)
  ctx.closePath()
  ctx.fill()

  // Sculpted human cranium + jawline + subtle nose bridge (facing right)
  const skinGrad = ctx.createLinearGradient(-5, -6, 7, 7)
  skinGrad.addColorStop(0, '#efc09b')
  skinGrad.addColorStop(0.65, '#dfa47e')
  skinGrad.addColorStop(1, '#c3845e')
  ctx.fillStyle = skinGrad
  ctx.beginPath()
  ctx.moveTo(-1, -7.2)
  ctx.bezierCurveTo(4.5, -7.2, 7.2, -4.5, 7.4, -1.2)
  // Nose bridge & tip
  ctx.lineTo(8.7, 0.8)
  ctx.lineTo(7.4, 1.8)
  // Lips & determined chin
  ctx.lineTo(7.3, 3.6)
  ctx.quadraticCurveTo(6.8, 6.4, 3.5, 6.8)
  // Jawline back to ear
  ctx.quadraticCurveTo(-1.5, 6.6, -4.6, 3.2)
  ctx.bezierCurveTo(-7.2, 0.5, -7, -6.5, -1, -7.2)
  ctx.closePath()
  ctx.fill()

  // Subtle ear
  ctx.fillStyle = '#d39570'
  ctx.beginPath()
  ctx.ellipse(-2.6, 0.8, 1.6, 2.3, -0.15, 0, Math.PI * 2)
  ctx.fill()

  // Focused eye & dark brow
  ctx.fillStyle = '#1e1b18'
  ctx.beginPath()
  ctx.moveTo(3.4, -2.5)
  ctx.lineTo(6.5, -2.1)
  ctx.lineWidth = 1.2
  ctx.strokeStyle = '#1e1b18'
  ctx.stroke()

  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.ellipse(5.2, -0.8, 1.4, 0.9, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(5.6, -0.8, 0.72, 0, Math.PI * 2)
  ctx.fill()

  // Subtle mouth line
  ctx.strokeStyle = 'rgba(124, 62, 42, 0.65)'
  ctx.lineWidth = 0.85
  ctx.beginPath()
  ctx.moveTo(5.2, 3.6)
  ctx.lineTo(7.1, 3.5)
  ctx.stroke()

  // Clean athletic sweatband (no anime tail ribbons — reads unmistakably as a real human runner)
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.moveTo(-6.2, -3.5)
  ctx.quadraticCurveTo(0, -5.0, 6.4, -3.5)
  ctx.lineTo(6.2, -2.3)
  ctx.quadraticCurveTo(0, -3.6, -6.0, -2.2)
  ctx.closePath()
  ctx.fill()

  // Natural sculpted short athletic dark hair
  ctx.fillStyle = '#1e2430'
  ctx.beginPath()
  ctx.moveTo(6.2, -3.8)
  ctx.bezierCurveTo(5.6, -8.2, 1.2, -10.0, -3.8, -8.8)
  ctx.bezierCurveTo(-7.8, -7.8, -8.6, -3.2, -7.2, 0.8)
  ctx.quadraticCurveTo(-5.8, 2.2, -4.0, 2.2)
  ctx.lineTo(-3.2, -0.6)
  ctx.quadraticCurveTo(-2.6, -3.4, 0.4, -4.2)
  ctx.quadraticCurveTo(3.6, -4.8, 6.2, -3.8)
  ctx.closePath()
  ctx.fill()

  // Natural hair crown highlight
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(-2.6, -7.6)
  ctx.quadraticCurveTo(1.2, -8.2, 4.2, -6.2)
  ctx.stroke()
  void wind

  ctx.restore()
}

export function drawTypingZoneHero(ctx: CanvasRenderingContext2D, opts: HeroRenderOptions): void {
  const {
    x,
    groundY,
    altitude,
    accent,
    clock,
    sliding = false,
    slamming = false,
    flipAngle = 0,
    alpha = 1
  } = opts

  const py = groundY - altitude
  const inAir = altitude > 2

  // Realistic soft ground contact shadow scaled by height (zero-allocation layered ellipses)
  if (alpha >= 0.85) {
    const shadowScale = Math.max(0.24, 1 - altitude / 240)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
    ctx.beginPath()
    ctx.ellipse(x, groundY + 2, 28 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)'
    ctx.beginPath()
    ctx.ellipse(x, groundY + 2, 16 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, py)
  // Slightly larger human scale (1.22x) so facial features, jersey & limbs read crisply on HD canvases
  ctx.scale(1.22, 1.22)

  // Aerodynamic wind-shear lines on fast-slam dive
  if (slamming && inAir) {
    const windGrad = ctx.createLinearGradient(0, -76, 0, 6)
    windGrad.addColorStop(0, 'transparent')
    windGrad.addColorStop(0.6, `${accent}30`)
    windGrad.addColorStop(1, `${accent}88`)
    ctx.strokeStyle = windGrad
    ctx.lineWidth = 2
    for (const ox of [-15, 0, 15]) {
      ctx.beginPath()
      ctx.moveTo(ox, -72)
      ctx.lineTo(ox * 1.15, 4)
      ctx.stroke()
    }
  }

  // Optional mid-air parkour vault/flip rotation
  if (inAir && flipAngle !== 0) {
    ctx.translate(0, -32)
    ctx.rotate(flipAngle)
    ctx.translate(0, 32)
  }

  // High-contrast realistic athletic sportswear (dark running tights, crisp light-tech jersey, natural skin)
  const pantsDark = '#111827'
  const pantsFront = '#1e293b'
  const jacketBack = '#cbd5e1'
  const jacketMain = '#e2e8f0'
  const jacketLight = '#f8fafc'
  const shirtInner = '#ffffff'
  const skinMid = '#e6ad86'
  const skinShadow = '#c68a62'

  // ── LOW PARKOUR / BASEBALL SLIDE POSE ──────────────────────────────────────
  if (sliding) {
    // Hip at (-4, -10), shoulders leaning back at (-18, -21)
    const hipX = -4
    const hipY = -10
    const shX = -17
    const shY = -20

    // Trailing bent back leg tucked under hip
    drawTaperedLimb(ctx, hipX, hipY, hipX - 11, -5, 4.8, 3.6, pantsDark)
    drawTaperedLimb(ctx, hipX - 11, -5, hipX - 20, -6.5, 3.4, 2.5, pantsDark)
    drawRunningShoe(ctx, hipX - 20, -6.5, -0.45, accent, false)

    // Back stabilizing arm reaching toward ground behind runner
    drawTaperedLimb(ctx, shX, shY, shX - 9, -11, 3.3, 2.5, jacketBack)
    drawTaperedLimb(ctx, shX - 9, -11, shX - 14, -3.5, 2.4, 2, skinShadow)

    // Reclined athletic jacket torso
    const torsoGrad = ctx.createLinearGradient(shX, shY - 6, hipX, hipY + 5)
    torsoGrad.addColorStop(0, jacketLight)
    torsoGrad.addColorStop(1, jacketMain)
    drawTaperedLimb(ctx, shX, shY, hipX, hipY, 6.8, 5.4, torsoGrad, 'rgba(15,23,42,0.5)')

    // Jacket accent piping
    ctx.strokeStyle = accent
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(shX + 3, shY - 3)
    ctx.lineTo(hipX + 2, hipY - 2)
    ctx.stroke()

    // Extended lead leg sliding forward heel-first
    drawTaperedLimb(ctx, hipX + 1, hipY, hipX + 15, -8.5, 5.1, 3.7, pantsFront)
    drawTaperedLimb(ctx, hipX + 15, -8.5, hipX + 28, -5.8, 3.5, 2.6, pantsFront)
    drawRunningShoe(ctx, hipX + 28, -5.8, -0.55, accent, true)

    // Front balancing arm tucked forward across chest
    drawTaperedLimb(ctx, shX + 2, shY + 1, shX + 10, -14, 3.4, 2.6, jacketMain)
    drawTaperedLimb(ctx, shX + 10, -14, shX + 19, -17, 2.5, 2, skinMid)

    // Human head tucked forward looking ahead
    drawHumanHead(ctx, shX + 3, shY - 11, 0.14, clock, accent)

    ctx.restore()
    return
  }

  // ── SPRINT & HURDLE-JUMP KINEMATICS ────────────────────────────────────────
  const stride = clock * 14.5
  const bob = inAir ? 0 : Math.abs(Math.sin(stride)) * 3.8
  const lean = inAir ? 0.2 : 0.28 // natural athletic forward sprint lean

  const hipX = 0
  const hipY = -28 - bob
  const shX = hipX + Math.sin(lean) * 21
  const shY = hipY - Math.cos(lean) * 21

  // Compute realistic hip & knee angles for front/back legs
  const phaseA = Math.sin(stride)
  const phaseB = Math.sin(stride + Math.PI)

  const computeLeg = (phase: number, isFront: boolean) => {
    if (inAir) {
      // Classic parkour hurdle jump pose (front knee driven high, rear leg swept back)
      const thighAng = isFront ? -0.95 : 0.65
      const kneeAng = isFront ? 1.48 : 0.85
      const shoeAng = isFront ? 0.35 : 0.55
      return { thighAng, kneeAng, shoeAng }
    }
    const thighAng = -phase * 0.78 - 0.08
    // Knee flexes strongly during swing recovery, extends on ground push-off
    const kneeAng = phase > 0 ? 0.24 + (1 - phase) * 0.42 : 0.45 + Math.abs(phase) * 0.92
    const shoeAng = Math.max(-0.35, Math.min(0.45, thighAng + kneeAng * 0.45))
    return { thighAng, kneeAng, shoeAng }
  }

  const renderLeg = (phase: number, isFront: boolean) => {
    const { thighAng, kneeAng, shoeAng } = computeLeg(phase, isFront)
    const thighLen = 14.5
    const shinLen = 14.2
    const kneeX = hipX - Math.sin(thighAng) * thighLen
    const kneeY = hipY + Math.cos(thighAng) * thighLen
    const shinWorldAng = thighAng + kneeAng
    const ankleX = kneeX - Math.sin(shinWorldAng) * shinLen
    const ankleY = kneeY + Math.cos(shinWorldAng) * shinLen

    const shortsCol = isFront ? pantsFront : pantsDark
    const legSkin = isFront ? skinMid : skinShadow
    const outline = 'rgba(15, 23, 42, 0.55)'

    // Athletic running shorts (upper thigh) + visible bare knee & muscular calf + white crew sock
    const shortEndX = hipX + (kneeX - hipX) * 0.72
    const shortEndY = hipY + (kneeY - hipY) * 0.72
    const sockStartX = kneeX + (ankleX - kneeX) * 0.68
    const sockStartY = kneeY + (ankleY - kneeY) * 0.68

    // Bare lower thigh + knee + calf
    drawTaperedLimb(ctx, shortEndX, shortEndY, kneeX, kneeY, 4.3, 3.6, legSkin, outline)
    drawTaperedLimb(ctx, kneeX, kneeY, sockStartX, sockStartY, 3.6, 2.8, legSkin, outline)
    // Athletic running shorts over upper thigh
    drawTaperedLimb(ctx, hipX, hipY, shortEndX, shortEndY, 5.5, 4.7, shortsCol, outline)
    // Crisp white athletic ankle/crew sock
    drawTaperedLimb(
      ctx,
      sockStartX,
      sockStartY,
      ankleX,
      ankleY,
      2.8,
      2.5,
      isFront ? '#f8fafc' : '#cbd5e1',
      outline
    )

    drawRunningShoe(ctx, ankleX, ankleY, shoeAng, accent, isFront)
  }

  const renderArm = (phase: number, isFront: boolean) => {
    // Arms counter-swing opposite to legs, with natural ~90deg athletic elbow bend
    const upperAng = inAir ? (isFront ? -0.95 : 0.75) : phase * 0.72 + 0.06
    const elbowBend = inAir ? (isFront ? -1.1 : -0.75) : -1.25 - Math.max(0, -phase) * 0.3
    const upperLen = 11.2
    const foreLen = 10.4

    const ax = shX + (isFront ? -0.8 : 0.6)
    const ay = shY + 2.5
    const elbowX = ax - Math.sin(upperAng) * upperLen
    const elbowY = ay + Math.cos(upperAng) * upperLen
    const foreWorldAng = upperAng + elbowBend
    const handX = elbowX - Math.sin(foreWorldAng) * foreLen
    const handY = elbowY + Math.cos(foreWorldAng) * foreLen

    const sleeveEndX = ax + (elbowX - ax) * 0.56
    const sleeveEndY = ay + (elbowY - ay) * 0.56
    const armSkin = isFront ? skinMid : skinShadow
    const outline = 'rgba(15, 23, 42, 0.52)'

    // Short-sleeve jersey shoulder + bare muscular bicep/forearm + runner's fist
    drawTaperedLimb(ctx, sleeveEndX, sleeveEndY, elbowX, elbowY, 3.1, 2.7, armSkin, outline)
    drawTaperedLimb(
      ctx,
      ax,
      ay,
      sleeveEndX,
      sleeveEndY,
      3.9,
      3.4,
      isFront ? jacketMain : jacketBack,
      outline
    )
    drawTaperedLimb(ctx, elbowX, elbowY, handX, handY, 2.6, 1.9, armSkin, outline)

    // Sculpted closed runner hand
    ctx.fillStyle = armSkin
    ctx.strokeStyle = outline
    ctx.lineWidth = 0.7
    ctx.beginPath()
    ctx.arc(handX, handY, 2.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }

  // 1. Back arm & back leg (behind torso for true depth)
  renderArm(phaseA, false)
  renderLeg(phaseB, false)

  // 2. Sculpted Athletic Human Torso (windbreaker jacket over light base tee)
  ctx.save()
  ctx.translate(hipX, hipY)
  ctx.rotate(lean)

  // Subtle fluttering open-jacket hem tail behind back
  const hemWave = Math.sin(clock * 15) * 1.6
  ctx.fillStyle = jacketBack
  ctx.beginPath()
  ctx.moveTo(-5.5, -5)
  ctx.lineTo(-10.5, 2 + hemWave)
  ctx.lineTo(-4.5, 3 + hemWave * 0.5)
  ctx.closePath()
  ctx.fill()

  // Main athletic torso silhouette (broad shoulders tapering cleanly to waist)
  const torsoGrad = ctx.createLinearGradient(-7, -21, 8, 2)
  torsoGrad.addColorStop(0, jacketBack)
  torsoGrad.addColorStop(0.55, jacketMain)
  torsoGrad.addColorStop(1, jacketLight)
  ctx.fillStyle = torsoGrad
  ctx.beginPath()
  ctx.moveTo(-6.8, -21.5)
  ctx.quadraticCurveTo(0, -23.5, 6.8, -20.8)
  ctx.lineTo(5.6, -2.5)
  ctx.quadraticCurveTo(0, 1.5, -5.6, -2)
  ctx.closePath()
  ctx.fill()

  // Open front athletic shirt V-glimpse + crisp jacket zipper/accent stripe
  ctx.fillStyle = shirtInner
  ctx.beginPath()
  ctx.moveTo(2.4, -21)
  ctx.lineTo(6.6, -20.4)
  ctx.lineTo(5.8, -4)
  ctx.lineTo(3.2, -4.5)
  ctx.closePath()
  ctx.fill()

  // Accent racing stripe along chest/shoulder seam
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.moveTo(1.2, -21.2)
  ctx.lineTo(3.4, -21)
  ctx.lineTo(3.6, -3)
  ctx.lineTo(1.6, -3)
  ctx.closePath()
  ctx.fill()

  // Raised windbreaker collar
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.roundRect(-4.5, -24.2, 9.8, 4.2, 2)
  ctx.fill()

  // Waist hem band
  ctx.fillStyle = '#0f172a'
  ctx.fillRect(-5.6, -3.5, 11.4, 2.8)

  ctx.restore()

  // 3. Front leg (closest to camera)
  renderLeg(phaseA, true)

  // 4. Realistic Human Head (positioned above neck along lean vector)
  drawHumanHead(ctx, shX + 1.2, shY - 10.5, inAir ? -0.06 : 0.06, clock, accent)

  // 5. Front arm (over torso for authentic 3D layering)
  renderArm(phaseB, true)

  ctx.restore()
}
