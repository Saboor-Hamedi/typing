import { useEffect, useState } from 'react'

const HAND_FINGERS = [
  { id: 'left-pinky', hand: 'left', home: 'a', keys: ['`', '1', 'q', 'a', 'z', 'tab', 'capslock', 'shiftleft'], spread: -1.5 },
  { id: 'left-ring', hand: 'left', home: 's', keys: ['2', 'w', 's', 'x'], spread: -0.5 },
  { id: 'left-middle', hand: 'left', home: 'd', keys: ['3', 'e', 'd', 'c'], spread: 0.4 },
  { id: 'left-index', hand: 'left', home: 'f', keys: ['4', '5', 'r', 't', 'f', 'g', 'v', 'b'], spread: 1.1 },
  { id: 'right-index', hand: 'right', home: 'j', keys: ['6', '7', 'y', 'u', 'h', 'j', 'n', 'm'], spread: -1.1 },
  { id: 'right-middle', hand: 'right', home: 'k', keys: ['8', 'i', 'k', ','], spread: -0.4 },
  { id: 'right-ring', hand: 'right', home: 'l', keys: ['9', 'o', 'l', '.'], spread: 0.5 },
  { id: 'right-pinky', hand: 'right', home: ';', keys: ['0', '-', '=', 'p', '[', ']', '\\', ';', "'", '/', 'backspace', 'enter', 'shiftright'], spread: 1.5 }
]

const CODE_TO_LABEL = {
  backquote: '`', minus: '-', equal: '=', bracketleft: '[', bracketright: ']', backslash: '\\',
  semicolon: ';', quote: "'", comma: ',', period: '.', slash: '/', space: ' ',
  backspace: 'backspace', enter: 'enter', tab: 'tab', capslock: 'capslock', shiftleft: 'shiftleft', shiftright: 'shiftright'
}

const keyLabel = (code) => CODE_TO_LABEL[code] || code?.replace(/^key/, '').replace(/^digit/, '')

function roundedFingerPath(root, tip, width, curve) {
  const dx = tip.x - root.x
  const dy = tip.y - root.y
  const length = Math.max(1, Math.hypot(dx, dy))
  const nx = -dy / length
  const ny = dx / length
  const rootHalf = width * 0.58
  const tipHalf = width * 0.43
  const c1 = { x: root.x + dx * 0.34 + nx * curve, y: root.y + dy * 0.34 + ny * curve }
  const c2 = { x: root.x + dx * 0.68 + nx * curve * 0.35, y: root.y + dy * 0.68 + ny * curve * 0.35 }
  const d1 = { x: root.x + dx * 0.34 - nx * curve, y: root.y + dy * 0.34 - ny * curve }
  const d2 = { x: root.x + dx * 0.68 - nx * curve * 0.35, y: root.y + dy * 0.68 - ny * curve * 0.35 }
  const a = { x: root.x + nx * rootHalf, y: root.y + ny * rootHalf }
  const b = { x: root.x - nx * rootHalf, y: root.y - ny * rootHalf }
  const c = { x: tip.x - nx * tipHalf, y: tip.y - ny * tipHalf }
  const d = { x: tip.x + nx * tipHalf, y: tip.y + ny * tipHalf }
  const cap = { x: tip.x + dx / length * tipHalf * 0.55, y: tip.y + dy / length * tipHalf * 0.55 }
  return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${c.x} ${c.y} Q ${cap.x} ${cap.y}, ${d.x} ${d.y} C ${d2.x} ${d2.y}, ${d1.x} ${d1.y}, ${b.x} ${b.y} Q ${root.x} ${root.y + width * .48}, ${a.x} ${a.y} Z`
}

function nailAt(root, tip, radius) {
  const angle = (Math.atan2(tip.y - root.y, tip.x - root.x) * 180) / Math.PI + 90
  return { angle, rx: radius * .48, ry: radius * .67 }
}

export default function KeyboardHandsOverlay({ boardRef, activeKeys, expectedChar }) {
  const [layout, setLayout] = useState(null)

  useEffect(() => {
    const measure = () => {
      const board = boardRef.current
      if (!board) return
      const rect = board.getBoundingClientRect()
      const points = {}
      board.querySelectorAll('[data-key]').forEach((el) => {
        const box = el.getBoundingClientRect()
        points[el.dataset.key] = {
          x: box.left - rect.left + box.width / 2,
          y: box.top - rect.top + box.height / 2,
          width: box.width,
          height: box.height
        }
      })
      if (points.a && points.f && points.j && points[';'] && points.space && points.r) {
        setLayout({ width: rect.width, height: rect.height, points })
      }
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    if (boardRef.current && observer) observer.observe(boardRef.current)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [boardRef])

  if (!layout) return null
  const { width, height, points } = layout
  const unit = points.f.width
  const rowStep = Math.max(28, points.f.y - points.r.y)
  const activeCode = Object.keys(activeKeys || {}).find((code) => activeKeys[code])
  const targetLabel = expectedChar !== undefined ? expectedChar.toLowerCase() : keyLabel(activeCode)
  const skin = '#bd8d76'
  const light = '#e1b7a0'
  const shade = '#8d6153'
  const wristBottom = height + 36

  const renderHand = (side) => {
    const left = side === 'left'
    const fingers = HAND_FINGERS.filter((finger) => finger.hand === side)
    const outerKey = points[fingers[0].home]
    const indexKey = points[fingers[3].home]
    const centerX = (outerKey.x + indexKey.x) / 2
    const palmTop = Math.max(outerKey.y, indexKey.y) + rowStep * 0.5
    const palmBottom = height + unit * 0.3
    const palmWidth = unit * 1.7
    const wristOuter = centerX + (left ? -palmWidth : palmWidth)
    const wristInner = centerX + (left ? palmWidth : -palmWidth)
    const outerEdge = outerKey.x + (left ? -unit * 0.63 : unit * 0.63)
    const innerEdge = indexKey.x + (left ? unit * 0.63 : -unit * 0.63)
    const palm = [
      `M ${outerEdge} ${palmTop}`,
      `Q ${centerX} ${palmTop - unit * .48} ${innerEdge} ${palmTop}`,
      `C ${innerEdge + (left ? unit * .4 : -unit * .4)} ${palmTop + rowStep * .55} ${wristInner} ${palmBottom - unit * .35} ${wristInner} ${wristBottom}`,
      `Q ${centerX} ${wristBottom + unit * .2} ${wristOuter} ${wristBottom}`,
      `C ${wristOuter} ${palmBottom - unit * .25} ${outerEdge + (left ? -unit * .42 : unit * .42)} ${palmTop + rowStep * .58} ${outerEdge} ${palmTop} Z`
    ].join(' ')

    return <g key={side} className={`vk-hand vk-hand-${side}`}>
      {/* One connected palm and wrist silhouette */}
      <path d={palm} fill="url(#vk-skin)" stroke={shade} strokeWidth="1.7" strokeLinejoin="round" />
      <path d={`M ${wristOuter + (left ? unit * .28 : -unit * .28)} ${palmBottom - unit * .1} Q ${centerX} ${palmBottom + unit * .05} ${wristInner + (left ? -unit * .28 : unit * .28)} ${palmBottom - unit * .1}`} fill="none" stroke={light} strokeWidth="2" opacity=".58" strokeLinecap="round" />

      {/* Fingers overlap the palm at the knuckles so the hand reads as one shape. */}
      {fingers.map((finger, i) => {
        const key = points[finger.home]
        const tip = finger.keys.includes(targetLabel) && points[targetLabel] ? points[targetLabel] : key
        const rootY = palmTop + rowStep * .55
        const root = { x: key.x + finger.spread * unit * .08, y: rootY }
        const fingerWidth = unit * (i === 1 || i === 2 ? .39 : .35)
        const path = roundedFingerPath(root, tip, fingerWidth, finger.spread * unit * .08)
        const nail = nailAt(root, tip, fingerWidth)
        const active = finger.keys.includes(targetLabel)
        return <g key={finger.id} className={active ? 'vk-hand-finger is-pressing' : 'vk-hand-finger'}>
          <path d={path} fill={active ? '#d6a28a' : 'url(#vk-skin)'} stroke={shade} strokeWidth="1.35" strokeLinejoin="round" />
          <path d={`M ${root.x - fingerWidth * .33} ${root.y + rowStep * .16} Q ${root.x} ${root.y + rowStep * .2} ${root.x + fingerWidth * .33} ${root.y + rowStep * .16}`} fill="none" stroke={shade} strokeWidth="1" opacity=".72" strokeLinecap="round" />
          <ellipse cx={tip.x} cy={tip.y} rx={nail.rx} ry={nail.ry} transform={`rotate(${nail.angle} ${tip.x} ${tip.y})`} fill="#e8c8b7" stroke="#a87968" strokeWidth=".9" />
          <path d={`M ${tip.x - nail.rx * .45} ${tip.y - nail.ry * .2} Q ${tip.x} ${tip.y - nail.ry * .55} ${tip.x + nail.rx * .45} ${tip.y - nail.ry * .2}`} fill="none" stroke="#f4ddd0" strokeWidth=".8" strokeLinecap="round" />
        </g>
      })}

      {/* The thumb grows from the inner edge of the palm and bends onto its half of Space. */}
      {(() => {
        const thumbBase = {
          x: left ? points.f.x + unit * .68 : points.j.x - unit * .68,
          y: palmTop + rowStep * .68
        }
        const thumbTip = {
          x: points.space.x + (left ? -1 : 1) * points.space.width * .245,
          y: points.space.y
        }
        const thumbPath = roundedFingerPath(thumbBase, thumbTip, unit * .46, left ? -unit * .3 : unit * .3)
        const nail = nailAt(thumbBase, thumbTip, unit * .42)
        const thumbActive = targetLabel === ' '
        return <g className={thumbActive ? 'vk-hand-finger is-pressing vk-thumb' : 'vk-hand-finger vk-thumb'}>
          <path d={thumbPath} fill={thumbActive ? '#d6a28a' : 'url(#vk-skin)'} stroke={shade} strokeWidth="1.45" strokeLinejoin="round" />
          <ellipse cx={thumbTip.x} cy={thumbTip.y} rx={nail.rx} ry={nail.ry} transform={`rotate(${nail.angle} ${thumbTip.x} ${thumbTip.y})`} fill="#e8c8b7" stroke="#a87968" strokeWidth=".9" />
        </g>
      })()}
    </g>
  }

  return <svg className="vk-hands-overlay" width={width} height={height + 42} viewBox={`0 0 ${width} ${height + 42}`} aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="vk-skin" x1="0" y1="0" x2="0.9" y2="1">
        <stop offset="0" stopColor="#e0b29a" />
        <stop offset=".48" stopColor="#c8957d" />
        <stop offset="1" stopColor="#ad7966" />
      </linearGradient>
    </defs>
    {renderHand('left')}
    {renderHand('right')}
  </svg>
}
