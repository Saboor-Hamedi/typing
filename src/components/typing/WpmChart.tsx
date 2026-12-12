import { useEffect, useId, useRef, useState } from 'react'
import type { TestSample } from '../../types'

interface WpmChartProps {
  samples: TestSample[]
  /** Explicit height in px. Omit to use the responsive default. */
  height?: number
  showRaw?: boolean
  xUnit?: string
}

function smoothPath(points: [number, number][]): string {
  if (!points.length) return ''
  if (points.length === 1) return `M${points[0][0]},${points[0][1]}`
  let d = `M${points[0][0]},${points[0][1]}`
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]
    const [x1, y1] = points[i]
    const mx = (x0 + x1) / 2
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`
  }
  return d
}

const PAD_TOP = 8
const PAD_BOTTOM = 18

/**
 * Renders at the container's real pixel width so nothing is stretched.
 * The previous version used a fixed 640-wide viewBox with
 * preserveAspectRatio="none", which squashed the axis labels horizontally on
 * narrow screens. Height also scales down with width so the results panel
 * stays on one page without scrolling.
 */
export default function WpmChart({ samples, height, showRaw = true, xUnit = 's' }: WpmChartProps) {
  const gradientId = useId().replace(/:/g, '')
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [viewportH, setViewportH] = useState(0)

  useEffect(() => {
    const el = wrapRef.current
    const measure = () => {
      if (el) setWidth(el.clientWidth)
      setViewportH(window.innerHeight)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    if (el) observer.observe(el)
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])

  const W = Math.max(240, Math.round(width || 640))
  // Height responds to both axis: narrow screens and short viewports both shrink
  // the plot so the results panel stays on a single page without scrolling.
  const shortViewport = viewportH > 0 && viewportH < 700
  const H =
    height ??
    (shortViewport
      ? W < 420
        ? 78
        : W < 640
          ? 96
          : 120
      : W < 360
        ? 92
        : W < 420
          ? 104
          : W < 640
            ? 128
            : 160)
  const plotH = Math.max(40, H - PAD_TOP - PAD_BOTTOM)
  const baseline = PAD_TOP + plotH
  const labelSize = W < 420 ? 9 : 11

  const safeSamples = samples.length ? samples : [{ t: 1, wpm: 0, raw: 0, errors: 0 }]
  const maxT = Math.max(1, safeSamples[safeSamples.length - 1]?.t ?? 1)
  const maxY =
    Math.max(20, ...safeSamples.map((s) => Math.max(s.wpm, showRaw ? s.raw : 0))) * 1.15

  const px = (t: number) => (t / maxT) * W
  const py = (v: number) => baseline - (v / maxY) * plotH

  const wpmPoints = safeSamples.map((s) => [px(s.t), py(s.wpm)] as [number, number])
  const rawPoints = safeSamples.map((s) => [px(s.t), py(s.raw)] as [number, number])

  const wpmPath = smoothPath(wpmPoints)
  const rawPath = smoothPath(rawPoints)
  const areaPath = `${wpmPath} L${W},${baseline} L0,${baseline} Z`
  const grid = [0.25, 0.5, 0.75, 1]

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between text-[10px] text-sub sm:mb-3 sm:text-[11px]">
        <span className="font-semibold tracking-wide text-text">performance</span>
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-3 rounded-full bg-accent sm:w-4" /> wpm
          </span>
          {showRaw && (
            <span className="flex items-center gap-1.5">
              <span className="h-[2px] w-3 rounded-full bg-sub/50 sm:w-4" /> raw
            </span>
          )}
        </div>
      </div>

      <div ref={wrapRef} className="w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          height={H}
          role="img"
          aria-label="Words per minute over time"
        >
          <defs>
            <linearGradient id={`area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--c-accent)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--c-accent)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {grid.map((g) => (
            <line
              key={g}
              x1={0}
              y1={baseline - g * plotH}
              x2={W}
              y2={baseline - g * plotH}
              stroke="var(--c-line)"
              strokeWidth={1}
              strokeDasharray="4 6"
            />
          ))}

          <path d={areaPath} fill={`url(#area-${gradientId})`} />
          {showRaw && (
            <path
              d={rawPath}
              fill="none"
              stroke="var(--c-sub)"
              strokeOpacity={0.45}
              strokeWidth={1.5}
              strokeDasharray="5 5"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path
            d={wpmPath}
            fill="none"
            stroke="var(--c-accent)"
            strokeWidth={2.5}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          <text
            x={2}
            y={PAD_TOP + labelSize}
            fill="var(--c-sub)"
            fontSize={labelSize}
            fontFamily="var(--font-mono)"
          >
            {Math.round(maxY)}
          </text>
          <text
            x={2}
            y={H - 4}
            fill="var(--c-sub)"
            fontSize={labelSize}
            fontFamily="var(--font-mono)"
          >
            0
          </text>
          <text
            x={W - 2}
            y={H - 4}
            textAnchor="end"
            fill="var(--c-sub)"
            fontSize={labelSize}
            fontFamily="var(--font-mono)"
          >
            {maxT.toFixed(0)}
            {xUnit}
          </text>
        </svg>
      </div>
    </div>
  )
}