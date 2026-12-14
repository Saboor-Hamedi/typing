/**
 * Reads live CSS theme variables from the document root so Canvas 2D games
 * stay 100% faithful to all TypingZone themes and fonts.
 *
 * Performance:
 * - `readCanvasPalette()` caches the parsed palette by `data-theme` so 60fps
 *   render loops never trigger `getComputedStyle()` style recalculations.
 * - `fitCanvasToContainer()` caches canvas layout dimensions via `WeakMap` +
 *   `ResizeObserver` so 60fps render loops never call `getBoundingClientRect()`
 *   or force synchronous layout reflows.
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

const FALLBACK_PALETTE: CanvasPalette = {
  bg: '#0a0b0e',
  surface: '#101218',
  elevated: '#161922',
  line: '#232734',
  text: '#e9ebf1',
  sub: '#8b91a3',
  accent: '#f2c14e',
  error: '#ff5f6d'
}

let cachedThemeKey: string | null = null
let cachedPalette: CanvasPalette | null = null

export function readCanvasPalette(): CanvasPalette {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return FALLBACK_PALETTE
  }
  const themeKey = document.documentElement?.dataset?.theme ?? null
  if (themeKey !== null && cachedPalette && cachedThemeKey === themeKey) {
    return cachedPalette
  }
  const style = getComputedStyle(document.documentElement)
  const get = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback
  const palette: CanvasPalette = {
    bg: get('--c-bg', FALLBACK_PALETTE.bg),
    surface: get('--c-surface', FALLBACK_PALETTE.surface),
    elevated: get('--c-elevated', FALLBACK_PALETTE.elevated),
    line: get('--c-line', FALLBACK_PALETTE.line),
    text: get('--c-text', FALLBACK_PALETTE.text),
    sub: get('--c-sub', FALLBACK_PALETTE.sub),
    accent: get('--c-accent', FALLBACK_PALETTE.accent),
    error: get('--c-error', FALLBACK_PALETTE.error)
  }
  if (themeKey !== null) {
    cachedThemeKey = themeKey
    cachedPalette = palette
  }
  return palette
}

interface CanvasMetricsCache {
  width: number
  height: number
  ctx: CanvasRenderingContext2D | null
  observer: ResizeObserver | null
}

const canvasCache = new WeakMap<HTMLCanvasElement, CanvasMetricsCache>()

function measureCanvas(canvas: HTMLCanvasElement): { width: number; height: number } {
  const width = Math.max(
    300,
    Math.floor(canvas.clientWidth || canvas.getBoundingClientRect().width)
  )
  const height = Math.max(
    240,
    Math.floor(canvas.clientHeight || canvas.getBoundingClientRect().height)
  )
  return { width, height }
}

/** Resizes a canvas cleanly to its container with HiDPI sharpness and zero per-frame layout reflow. */
export function fitCanvasToContainer(canvas: HTMLCanvasElement): {
  width: number
  height: number
  ctx: CanvasRenderingContext2D | null
} {
  let entry = canvasCache.get(canvas)
  if (!entry) {
    const initial = measureCanvas(canvas)
    const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d')
    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver((entries) => {
        const box = entries[0]?.contentRect
        if (!box || !entry) return
        entry.width = Math.max(300, Math.floor(box.width))
        entry.height = Math.max(240, Math.floor(box.height))
      })
      observer.observe(canvas)
    }
    entry = { width: initial.width, height: initial.height, ctx, observer }
    canvasCache.set(canvas, entry)
  } else if (entry.width <= 300 && canvas.clientWidth > 300) {
    // Recover if initial measurement occurred before layout settled
    const updated = measureCanvas(canvas)
    entry.width = updated.width
    entry.height = updated.height
  }

  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const targetW = Math.round(entry.width * dpr)
  const targetH = Math.round(entry.height * dpr)
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
  }
  if (entry.ctx) {
    entry.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  return { width: entry.width, height: entry.height, ctx: entry.ctx }
}
