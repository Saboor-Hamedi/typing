import { useId } from 'react'
import type { TestSample } from '../../types'

interface WpmChartProps {
  samples: TestSample[]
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

export default function WpmChart({
  samples,
  height = 180,
  showRaw = true,
  xUnit = 's'
}: WpmChartProps) {
  const gradientId = useId().replace(/:/g, '')
  const W = 640
  const H = height

  const safeSamples = samples.length ? samples : [{ t: 1, wpm: 0, raw: 0, errors: 0 }]
  const maxT = Math.max(1, safeSamples[safeSamples.length - 1]?.t ?? 1)
  const maxY =
    Math.max(
      20,
      ...safeSamples.map((s) => Math.max(s.wpm, showRaw ? s.raw : 0))
    ) * 1.15

  const px = (t: number) => (t / maxT) * W
  const py = (v: number) => H - (v / maxY) * H

  const wpmPoints = safeSamples.map((s) => [px(s.t), py(s.wpm)] as [number, number])
  const rawPoints = safeSamples.map((s) => [px(s.t), py(s.raw)] as [number, number])

  const wpmPath = smoothPath(wpmPoints)
  const rawPath = smoothPath(rawPoints)
  const areaPath = `${wpmPath} L${W},${H} L0,${H} Z`
  const grid = [0.25, 0.5, 0.75, 1]

  return (
    <div className="w-full">
      <div className="mb-3 flex items-center justify-between text-[11px] text-sub">
        <span className="font-semibold tracking-wide text-text">performance</span>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-4 rounded-full bg-accent" /> wpm
          </span>
          {showRaw && (
            <span className="flex items-center gap-1.5">
              <span className="h-[2px] w-4 rounded-full bg-sub/50" /> raw
            </span>
          )}
        </div>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height={H}
        preserveAspectRatio="none"
        className="overflow-visible"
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
            y1={H - g * H}
            x2={W}
            y2={H - g * H}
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

        <text x={4} y={12} fill="var(--c-sub)" fontSize={11} fontFamily="var(--font-mono)">
          {Math.round(maxY)}
        </text>
        <text x={4} y={H - 4} fill="var(--c-sub)" fontSize={11} fontFamily="var(--font-mono)">
          0
        </text>
        <text
          x={W - 4}
          y={H - 4}
          textAnchor="end"
          fill="var(--c-sub)"
          fontSize={11}
          fontFamily="var(--font-mono)"
        >
          {maxT.toFixed(0)}
          {xUnit}
        </text>
      </svg>
    </div>
  )
}
