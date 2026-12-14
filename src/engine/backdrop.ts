/**
 * Lightweight Canvas 2D backdrop loader and aspect-cover renderer.
 * Preloads generated game-world art once and gracefully falls back to a rich
 * gradient while loading so no broken frames ever appear.
 */

import { useEffect, useRef } from 'react'

export function useBackdropImage(src: string) {
  const imgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    const img = new Image()
    img.src = src
    img.onload = () => {
      imgRef.current = img
    }
    if (img.complete && img.naturalWidth > 0) {
      imgRef.current = img
    }
    return () => {
      img.onload = null
    }
  }, [src])

  return imgRef
}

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
  }
) {
  const fallbackTop = options?.fallbackTop ?? '#0f172a'
  const fallbackBottom = options?.fallbackBottom ?? '#020617'
  const scrimTop = options?.scrimTop ?? 0.32
  const scrimBottom = options?.scrimBottom ?? 0.58
  const panX = options?.panX ?? 0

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

  // Measured atmospheric scrim so characters and typed words maintain crisp contrast
  const scrim = ctx.createLinearGradient(0, 0, 0, height)
  scrim.addColorStop(0, `rgba(6, 9, 16, ${scrimTop})`)
  scrim.addColorStop(0.55, `rgba(6, 9, 16, ${(scrimTop + scrimBottom) * 0.4})`)
  scrim.addColorStop(1, `rgba(6, 9, 16, ${scrimBottom})`)
  ctx.fillStyle = scrim
  ctx.fillRect(0, 0, width, height)
}
