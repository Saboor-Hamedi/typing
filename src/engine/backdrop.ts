/**
 * Lightweight Canvas 2D backdrop loader and cinematic aspect-cover renderer.
 * Preloads generated game-world art once, caches scrim & vignette gradients per
 * canvas context for zero per-frame allocations, and gracefully falls back to
 * a rich atmospheric gradient while loading.
 */

import { useEffect, useRef, useState } from 'react'

export function useBackdropImage(src: string) {
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    const img = new Image()
    img.decoding = 'async'
    img.src = src
    img.onload = () => {
      if (cancelled) return
      imgRef.current = img
      setReady(true)
      window.requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    }
    if (img.complete && img.naturalWidth > 0) {
      imgRef.current = img
      setReady(true)
      window.requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
    }
    return () => {
      cancelled = true
      img.onload = null
    }
  }, [src])

  return imgRef
}

interface ScrimCache {
  key: string
  scrim: CanvasGradient
  vignette: CanvasGradient
}

const scrimCache = new WeakMap<CanvasRenderingContext2D, ScrimCache>()

export function drawCoverBackdrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  width: number,
  height: number,
  options?: {
    fallbackTop?: string
    fallbackBottom?: string
    scrimTop?: number
    scrimBottom?: number
    panX?: number
    vignetteStrength?: number
  }
) {
  const fallbackTop = options?.fallbackTop ?? '#0f172a'
  const fallbackBottom = options?.fallbackBottom ?? '#020617'
  const scrimTop = options?.scrimTop ?? 0.32
  const scrimBottom = options?.scrimBottom ?? 0.58
  const panX = options?.panX ?? 0
  const vignetteStrength = options?.vignetteStrength ?? 0.34

  if (img && img.complete && img.naturalWidth > 0) {
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight) * 1.04
    const drawW = img.naturalWidth * scale
    const drawH = img.naturalHeight * scale
    const dx = (width - drawW) / 2 + panX
    const dy = (height - drawH) / 2
    ctx.drawImage(img, dx, dy, drawW, drawH)
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, height)
    grad.addColorStop(0, fallbackTop)
    grad.addColorStop(1, fallbackBottom)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, height)
  }

  // Reuse cached atmospheric scrim & radial lens vignette per context + dimensions
  const key = `${width}x${height}:${scrimTop}:${scrimBottom}:${vignetteStrength}`
  let cached = scrimCache.get(ctx)
  if (!cached || cached.key !== key) {
    const scrim = ctx.createLinearGradient(0, 0, 0, height)
    scrim.addColorStop(0, `rgba(6, 9, 16, ${scrimTop})`)
    scrim.addColorStop(0.55, `rgba(6, 9, 16, ${(scrimTop + scrimBottom) * 0.4})`)
    scrim.addColorStop(1, `rgba(6, 9, 16, ${scrimBottom})`)

    const cx = width * 0.5
    const cy = height * 0.48
    const outerR = Math.hypot(width, height) * 0.62
    const vignette = ctx.createRadialGradient(cx, cy, outerR * 0.42, cx, cy, outerR)
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)')
    vignette.addColorStop(1, `rgba(2, 5, 12, ${vignetteStrength})`)

    cached = { key, scrim, vignette }
    scrimCache.set(ctx, cached)
  }

  ctx.fillStyle = cached.scrim
  ctx.fillRect(0, 0, width, height)

  if (vignetteStrength > 0) {
    ctx.fillStyle = cached.vignette
    ctx.fillRect(0, 0, width, height)
  }
}
