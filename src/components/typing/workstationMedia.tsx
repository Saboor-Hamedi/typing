import { useState } from 'react'
import { Monitor } from 'lucide-react'
import type { ComputerStyle, KeyboardStyle } from '../../types'
import { getComputerPreset } from '../../lib/workstation'
import { cn } from '../../lib/utils'

import crt84Img from '../../assets/images/computer_crt_studio_1797235972965.jpg'
import beige95Img from '../../assets/images/computer_beige_classic_1797235971960.jpg'
import studioProImg from '../../assets/images/computer_studio_oled_1797235973107.jpg'
import cyberDeckImg from '../../assets/images/computer_cyber_deck_1797235974282.jpg'
import minimalBookImg from '../../assets/images/computer_aerobook_laptop_1797235975660.jpg'
import einkFolioImg from '../../assets/images/computer_eink_paperslate_1797235973275.jpg'

export const COMPUTER_IMAGES: Record<ComputerStyle, string> = {
  'crt-84': crt84Img,
  'beige-95': beige95Img,
  'studio-pro': studioProImg,
  'cyber-deck': cyberDeckImg,
  'minimal-book': minimalBookImg,
  'eink-folio': einkFolioImg
}

export function ComputerThumb({
  styleId,
  className,
  imgClassName,
  eager = false
}: {
  styleId: ComputerStyle
  className?: string
  imgClassName?: string
  eager?: boolean
}) {
  const [failed, setFailed] = useState(false)
  const preset = getComputerPreset(styleId)
  const src = COMPUTER_IMAGES[styleId]

  if (failed || !src) {
    return (
      <span
        className={cn(
          'flex h-full w-full items-center justify-center',
          className
        )}
        style={{
          background: `linear-gradient(135deg, ${preset.swatches[0]} 0%, ${preset.swatches[1]} 100%)`
        }}
        aria-hidden="true"
      >
        <Monitor size={16} style={{ color: preset.swatches[2] }} />
      </span>
    )
  }

  return (
    <span className={cn('relative block h-full w-full overflow-hidden bg-bg', className)}>
      <img
        src={src}
        alt={`${preset.name} — ${preset.subtitle}`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={cn('h-full w-full object-cover object-center', imgClassName)}
      />
    </span>
  )
}

interface KeyboardVisualPalette {
  caseBg: string
  caseBorder: string
  plateBg: string
  alphaBg: string
  alphaBorder: string
  modBg: string
  accentBg: string
  glow: string
  keyRadius: number
}

const KEYBOARD_PALETTES: Record<KeyboardStyle, KeyboardVisualPalette> = {
  'phosphor-mech': {
    caseBg: '#1c2128',
    caseBorder: '#343d4b',
    plateBg: '#0c1612',
    alphaBg: '#17221d',
    alphaBorder: '#284035',
    modBg: '#1d2722',
    accentBg: '#6df2a7',
    glow: 'rgba(109, 242, 167, 0.28)',
    keyRadius: 2.2
  },
  'retro-ibm': {
    caseBg: '#d8d0be',
    caseBorder: '#aba18d',
    plateBg: '#7a7262',
    alphaBg: '#f3ede0',
    alphaBorder: '#c4ba9f',
    modBg: '#cfc6b3',
    accentBg: '#c85a32',
    glow: 'rgba(196, 186, 159, 0.22)',
    keyRadius: 1.6
  },
  'alu-low': {
    caseBg: '#cfd6e0',
    caseBorder: '#9aa4b2',
    plateBg: '#1b1f27',
    alphaBg: '#262b35',
    alphaBorder: '#394150',
    modBg: '#1f242d',
    accentBg: '#f2c14e',
    glow: 'rgba(242, 193, 78, 0.2)',
    keyRadius: 1.2
  },
  'tokyo-pbt': {
    caseBg: '#181f2e',
    caseBorder: '#313d56',
    plateBg: '#101622',
    alphaBg: '#263147',
    alphaBorder: '#3b4a68',
    modBg: '#1d2638',
    accentBg: '#f47272',
    glow: 'rgba(244, 114, 114, 0.26)',
    keyRadius: 2.4
  },
  'terminal-brass': {
    caseBg: '#14151a',
    caseBorder: '#9b752b',
    plateBg: '#b98b32',
    alphaBg: '#1c1e24',
    alphaBorder: '#353842',
    modBg: '#262830',
    accentBg: '#f5d07a',
    glow: 'rgba(245, 208, 122, 0.28)',
    keyRadius: 1.6
  },
  'transparent-ice': {
    caseBg: '#1b283b',
    caseBorder: '#60a5fa',
    plateBg: '#101a28',
    alphaBg: 'rgba(147, 197, 253, 0.22)',
    alphaBorder: 'rgba(191, 219, 254, 0.45)',
    modBg: 'rgba(196, 181, 253, 0.26)',
    accentBg: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.34)',
    keyRadius: 2.6
  }
}

/**
 * Crisp miniature hardware illustration of each mechanical / low-profile keyboard deck.
 */
export function KeyboardPreviewArt({
  styleId,
  className
}: {
  styleId: KeyboardStyle
  className?: string
}) {
  const p = KEYBOARD_PALETTES[styleId]
  return (
    <div
      className={cn(
        'relative flex aspect-[16/8] w-full items-center justify-center overflow-hidden rounded-lg p-1.5',
        className
      )}
      style={{
        background: `radial-gradient(circle at 50% 85%, ${p.glow}, rgba(8, 10, 14, 0.92) 78%)`
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 132 54" className="h-full w-full drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)]">
        {/* Outer chassis */}
        <rect
          x="3"
          y="4"
          width="126"
          height="46"
          rx="5"
          fill={p.caseBg}
          stroke={p.caseBorder}
          strokeWidth="1.5"
        />
        {/* Recessed switch plate */}
        <rect x="7" y="8" width="118" height="38" rx="3" fill={p.plateBg} />

        {/* Row 1 (number row) */}
        <rect x="9" y="10" width="9" height="7" rx={p.keyRadius} fill={p.accentBg} />
        {Array.from({ length: 10 }).map((_, i) => (
          <rect
            key={`r1-${i}`}
            x={19.5 + i * 9}
            y="10"
            width="7.8"
            height="7"
            rx={p.keyRadius}
            fill={p.alphaBg}
            stroke={p.alphaBorder}
            strokeWidth="0.6"
          />
        ))}
        <rect x="109.5" y="10" width="13.5" height="7" rx={p.keyRadius} fill={p.modBg} />

        {/* Row 2 (QWERTY) */}
        <rect x="9" y="19" width="12.5" height="7" rx={p.keyRadius} fill={p.modBg} />
        {Array.from({ length: 10 }).map((_, i) => (
          <rect
            key={`r2-${i}`}
            x={23 + i * 9}
            y="19"
            width="7.8"
            height="7"
            rx={p.keyRadius}
            fill={p.alphaBg}
            stroke={p.alphaBorder}
            strokeWidth="0.6"
          />
        ))}
        <rect x="113" y="19" width="10" height="7" rx={p.keyRadius} fill={p.modBg} />

        {/* Row 3 (Home row) */}
        <rect x="9" y="28" width="15" height="7" rx={p.keyRadius} fill={p.modBg} />
        {Array.from({ length: 9 }).map((_, i) => (
          <rect
            key={`r3-${i}`}
            x={25.5 + i * 9}
            y="28"
            width="7.8"
            height="7"
            rx={p.keyRadius}
            fill={p.alphaBg}
            stroke={p.alphaBorder}
            strokeWidth="0.6"
          />
        ))}
        <rect x="106.5" y="28" width="16.5" height="7" rx={p.keyRadius} fill={p.accentBg} />

        {/* Row 4 (Spacebar row) */}
        <rect x="9" y="37" width="11" height="7" rx={p.keyRadius} fill={p.modBg} />
        <rect x="21.5" y="37" width="11" height="7" rx={p.keyRadius} fill={p.modBg} />
        <rect
          x="34"
          y="37"
          width="54"
          height="7"
          rx={p.keyRadius}
          fill={p.alphaBg}
          stroke={p.alphaBorder}
          strokeWidth="0.6"
        />
        <rect x="89.5" y="37" width="10" height="7" rx={p.keyRadius} fill={p.modBg} />
        <rect x="101" y="37" width="10" height="7" rx={p.keyRadius} fill={p.modBg} />
        <rect x="112.5" y="37" width="10.5" height="7" rx={p.keyRadius} fill={p.modBg} />
      </svg>
    </div>
  )
}
