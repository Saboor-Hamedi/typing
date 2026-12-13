/**
 * Reads live CSS theme variables from the document root so Canvas 2D games
 * stay 100% faithful to all 8 TypingZone themes and fonts.
 */

export interface CanvasPalette {
  bg: string
  surface: string
  elevated: string
  line: string
  text: string
  sub: string
  accent: string
  error: string
}

export function readCanvasPalette(): CanvasPalette {
  if (typeof window === 'undefined') {
    return {
      bg: '#0a0b0e',
      surface: '#101218',
      elevated: '#161922',
      line: '#232734',
      text: '#e9ebf1',
      sub: '#8b91a3',
      accent: '#f2c14e',
      error: '#ff5f6d'
    }
  }
  const style = getComputedStyle(document.documentElement)
  const get = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  return {
    bg: get('--c-bg', '#0a0b0e'),
    surface: get('--c-surface', '#101218'),
    elevated: get('--c-elevated', '#161922'),
    line: get('--c-line', '#232734'),
    text: get('--c-text', '#e9ebf1'),
    sub: get('--c-sub', '#8b91a3'),
    accent: get('--c-accent', '#f2c14e'),
    error: get('--c-error', '#ff5f6d')
  }
}

/** Resizes a canvas cleanly to its container with devicePixelRatio sharpness. */
export function fitCanvasToContainer(canvas: HTMLCanvasElement): {
  width: number
  height: number
  ctx: CanvasRenderingContext2D | null
} {
  const rect = canvas.getBoundingClientRect()
  const width = Math.max(300, Math.floor(rect.width))
  const height = Math.max(240, Math.floor(rect.height))
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
    canvas.width = width * dpr
    canvas.height = height * dpr
  }
  const ctx = canvas.getContext('2d')
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { width, height, ctx }
}
