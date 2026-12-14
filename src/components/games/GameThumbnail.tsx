/**
 * Bespoke, theme-aware custom SVG miniature scenes for all 20 TypingZone games.
 * Every thumbnail mirrors the actual characters, vehicles, creatures, and arena
 * mechanics inside its game while adapting cleanly to all 8 app themes.
 */

import { useEffect, useRef, useState } from 'react'
import type { GameId } from '../../engine'
import dungeonQuestBg from '../../assets/images/dungeon_quest_bg_1797182594861.jpg'
import zombieOutbreakBg from '../../assets/images/zombie_outbreak_bg_1797182594768.jpg'
import aegisFleetBg from '../../assets/images/aegis_fleet_bg_1797212958587.jpg'
import vaultHeistBg from '../../assets/images/vault_heist_bg_1797182597133.jpg'
import viperSanctuaryBg from '../../assets/images/viper_sanctuary_bg_1797206758108.jpg'
import skyHopperBg from '../../assets/images/sky_hopper_bg_1797206759703.jpg'
import laneRushBg from '../../assets/images/lane_rush_bg_1797209859498.jpg'
import sniperWatchBg from '../../assets/images/sniper_watch_bg_1797209861132.jpg'
import raindropBasinBg from '../../assets/images/raindrop_basin_bg_1797214364107.jpg'
import skyscraperCityBg from '../../assets/images/skyscraper_city_bg_1797214367003.jpg'
import shadowStrikeDojoBg from '../../assets/images/shadow_strike_dojo_1797214366413.jpg'
import neonStageConcertBg from '../../assets/images/neon_stage_concert_1797214367067.jpg'

/**
 * Resilient thumbnail backdrop image:
 * - Decodes asynchronously so opening the 20-game hub never stalls the main thread.
 * - Retries up to 3 times on transient dev-server or WebView2 asset drops.
 * - Never leaks broken-image icons or raw alt text over the SVG artwork.
 */
function ThumbnailBackdrop({ src }: { src: string }) {
  const imgRef = useRef<HTMLImageElement>(null)
  const timerRef = useRef<number | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    setAttempt(0)
    setFailed(false)
    const el = imgRef.current
    setLoaded(Boolean(el && el.complete && el.naturalWidth > 0))
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [src])

  if (failed || !src) {
    return (
      <div
        aria-hidden="true"
        className="h-full w-full bg-gradient-to-br from-slate-900 via-slate-800/90 to-slate-950"
      />
    )
  }

  const effectiveSrc = attempt === 0 ? src : `${src}${src.includes('?') ? '&' : '?'}r=${attempt}`

  return (
    <div className="relative h-full w-full bg-gradient-to-br from-slate-900 via-slate-800/90 to-slate-950">
      <img
        ref={imgRef}
        src={effectiveSrc}
        alt=""
        aria-hidden="true"
        decoding="async"
        className={`h-full w-full object-cover transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (attempt < 3) {
            const delay = attempt === 0 ? 180 : attempt === 1 ? 450 : 900
            timerRef.current = window.setTimeout(() => {
              setAttempt((prev) => prev + 1)
            }, delay)
            return
          }
          setFailed(true)
        }}
      />
    </div>
  )
}

export default function GameThumbnail({ gameId }: { gameId: GameId }) {
  return (
    <div className="relative h-32 w-full overflow-hidden rounded-xl border border-line/55 bg-bg/90 select-none">
      {/* Subtle architectural grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            'linear-gradient(var(--c-line) 1px, transparent 1px), linear-gradient(90deg, var(--c-line) 1px, transparent 1px)',
          backgroundSize: '20px 20px'
        }}
      />

      {/* 1. Fire Leap — Cyber-runner leaping over volcanic fire pit & hunter drone */}
      {gameId === 'flame-jumper' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Parallax mountain ridges */}
          <path
            d="M0 94 L38 56 L82 82 L134 44 L184 78 L240 50 L240 94 Z"
            fill="var(--c-elevated)"
            opacity="0.85"
          />
          {/* Ground volcanic deck */}
          <rect x="0" y="94" width="240" height="26" fill="var(--c-surface)" />
          <line
            x1="0"
            y1="94"
            x2="240"
            y2="94"
            stroke="var(--c-accent)"
            strokeWidth="2"
            opacity="0.8"
          />

          {/* Roaring fire pit */}
          <ellipse cx="122" cy="94" rx="22" ry="4" fill="#292524" />
          <path d="M104 94 Q112 58 122 72 Q132 52 140 94 Z" fill="#ea580c" />
          <path d="M111 94 Q122 66 133 94 Z" fill="#facc15" />
          <circle cx="116" cy="56" r="2" fill="#fb923c" />
          <circle cx="129" cy="48" r="1.6" fill="#fde047" />

          {/* Hovering hunter drone */}
          <g transform="translate(188, 52)">
            <line
              x1="-14"
              y1="-11"
              x2="14"
              y2="-11"
              stroke="var(--c-sub)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <rect
              x="-15"
              y="-7"
              width="30"
              height="14"
              rx="6"
              fill="#1e293b"
              stroke="var(--c-error)"
              strokeWidth="1.6"
            />
            <circle cx="-6" cy="0" r="3.4" fill="var(--c-error)" />
            <circle cx="-7" cy="-1" r="1" fill="#ffffff" />
          </g>

          {/* Upgraded Realistic Human Parkour Runner leaping mid-air */}
          <g transform="translate(66, 66)">
            {/* Flowing accent headband tail */}
            <path d="M-2 -27 Q-12 -30 -22 -24 L-20 -21 Q-11 -26 -2 -24 Z" fill="var(--c-accent)" />
            {/* Back arm & back leg */}
            <path
              d="M2 -16 L-8 -9 L-14 -14"
              stroke="#1e293b"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <path
              d="M-1 -2 L-11 7 L-17 15"
              stroke="#111827"
              strokeWidth="4.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            {/* Athletic windbreaker torso */}
            <path d="M-4 -18 L6 -16 L4 -1 L-5 -2 Z" fill="#334155" />
            <path d="M1.5 -17 L4.5 -16.5 L3.5 -1.5 L1 -1.8 Z" fill="var(--c-accent)" />
            {/* Lead tucked leg & sculpted running shoe */}
            <path
              d="M1 -2 L11 4 L8 15"
              stroke="#1f2937"
              strokeWidth="4.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <rect x="5" y="13" width="11" height="4.2" rx="1.8" fill="#e2e8f0" />
            <rect x="6" y="16" width="10" height="1.5" fill="var(--c-accent)" />
            {/* Front pumping arm */}
            <path
              d="M4 -15 L12 -9 L18 -14"
              stroke="#475569"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx="18" cy="-14" r="1.9" fill="#dfa47e" />
            {/* Realistic human profile head + wind-swept dark hair */}
            <circle cx="4" cy="-24" r="5.6" fill="#dfa47e" />
            <path
              d="M9 -26 Q7 -32 -1 -31 Q-7 -30 -9 -25 Q-5 -24 -2 -26 Q4 -28 9 -26 Z"
              fill="#0f172a"
            />
            <rect x="-1.5" y="-26.5" width="10.5" height="1.7" rx="0.8" fill="var(--c-accent)" />
          </g>
        </svg>
      )}

      {/* 2. Viper — 100% rebuilt botanical courtyard ribbon-body emerald viper & ruby berry */}
      {gameId === 'neon-snake' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={viperSanctuaryBg} />
          <div className="absolute inset-0 bg-slate-950/30" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Inner slate sanctuary frame */}
            <rect
              x="28"
              y="18"
              width="184"
              height="84"
              rx="6"
              fill="#0d1216"
              fillOpacity="0.68"
              stroke="#d9b36c"
              strokeOpacity="0.55"
              strokeWidth="1.4"
            />

            {/* Soft cast shadow beneath continuous serpent */}
            <path
              d="M46 82 C62 52, 82 40, 102 64 C118 82, 136 74, 152 54"
              fill="none"
              stroke="rgba(0,0,0,0.48)"
              strokeWidth="15"
              strokeLinecap="round"
              transform="translate(2, 4)"
            />

            {/* Tapered organic serpent ribbon body */}
            <path
              d="M46 82 Q54 68 64 56"
              fill="none"
              stroke="#022c22"
              strokeWidth="8.5"
              strokeLinecap="round"
            />
            <path
              d="M64 56 Q84 38 104 66"
              fill="none"
              stroke="#022c22"
              strokeWidth="14"
              strokeLinecap="round"
            />
            <path
              d="M104 66 Q128 84 152 54"
              fill="none"
              stroke="#022c22"
              strokeWidth="16"
              strokeLinecap="round"
            />

            <path
              d="M46 82 Q54 68 64 56"
              fill="none"
              stroke="#059669"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            <path
              d="M64 56 Q84 38 104 66"
              fill="none"
              stroke="#10b981"
              strokeWidth="10.8"
              strokeLinecap="round"
            />
            <path
              d="M104 66 Q128 84 152 54"
              fill="none"
              stroke="#10b981"
              strokeWidth="12.6"
              strokeLinecap="round"
            />

            {/* Interlocking golden-jade dorsal scales */}
            {[
              [70, 52, -28],
              [90, 52, 34],
              [108, 69, 26],
              [130, 71, -24],
              [144, 61, -38]
            ].map(([cx, cy, rot], idx) => (
              <g key={idx} transform={`translate(${cx},${cy}) rotate(${rot})`}>
                <polygon points="5,0 0,-3.2 -5,0 0,3.2" fill="#064e3b" />
                <polygon points="2.6,0 0,-1.6 -2.6,0 0,1.6" fill="#fde047" opacity="0.82" />
              </g>
            ))}

            {/* Sculpted Viper Head with forked tongue & golden slit eyes */}
            <g transform="translate(155, 52) rotate(-18)">
              <path
                d="M11 0 L20 0 M20 0 L24 -3 M20 0 L24 3"
                stroke="#fb7185"
                strokeWidth="1.6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M13 0 C9 -8 1 -10 -7 -8 Q-11 0 -7 8 C1 10 9 8 13 0 Z"
                fill="#10b981"
                stroke="#022c22"
                strokeWidth="1.7"
              />
              <polygon points="3,0 -2,-3.5 -6,0 -2,3.5" fill="#fde047" opacity="0.75" />
              <ellipse cx="3.5" cy="-4.6" rx="2.8" ry="1.8" fill="#facc15" />
              <ellipse cx="3.8" cy="-4.6" rx="0.8" ry="1.6" fill="#09090b" />
              <ellipse cx="3.5" cy="4.6" rx="2.8" ry="1.8" fill="#facc15" />
              <ellipse cx="3.8" cy="4.6" rx="0.8" ry="1.6" fill="#09090b" />
            </g>

            {/* Glowing Ruby Temple Berry */}
            <g transform="translate(190, 48)">
              <circle cx="0" cy="0" r="14" fill="#f43f5e" opacity="0.26" />
              <circle cx="0" cy="0" r="8.2" fill="#f43f5e" stroke="#881337" strokeWidth="1.2" />
              <circle cx="-2.6" cy="-2.8" r="2.6" fill="#fda4af" opacity="0.78" />
              <path d="M0 -8 Q2 -12 4.5 -13" stroke="#78350f" strokeWidth="1.6" fill="none" />
              <ellipse
                cx="4.5"
                cy="-10"
                rx="4"
                ry="2"
                transform="rotate(-24 4.5 -10)"
                fill="#34d399"
              />
            </g>

            {/* Golden Starfruit Relic */}
            <g transform="translate(178, 82)">
              <circle
                cx="0"
                cy="0"
                r="10"
                fill="none"
                stroke="#facc15"
                strokeWidth="1.2"
                strokeDasharray="18 10"
              />
              <polygon
                points="0,-6.5 2,-2 6.5,0 2,2 0,6.5 -2,2 -6.5,0 -2,-2"
                fill="#fde047"
                stroke="#b45309"
                strokeWidth="0.9"
              />
            </g>
          </svg>
        </div>
      )}

      {/* 3. Brickstorm — Beveled crystal bricks, hover-paddle craft, plasma ball & capsule */}
      {gameId === 'brick-breaker' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Side bumper rails */}
          <rect x="0" y="0" width="5" height="120" fill="var(--c-elevated)" />
          <rect x="235" y="0" width="5" height="120" fill="var(--c-elevated)" />
          <rect x="4" y="0" width="1.2" height="120" fill="var(--c-accent)" opacity="0.6" />
          <rect x="234.8" y="0" width="1.2" height="120" fill="var(--c-accent)" opacity="0.6" />

          {/* Multi-tier beveled bricks */}
          {[
            { y: 12, color: '#e11d48', hi: '#fb7185', armor: true },
            { y: 27, color: '#f59e0b', hi: '#fcd34d', armor: false },
            { y: 42, color: '#06b6d4', hi: '#67e8f9', armor: false }
          ].map((row, r) =>
            Array.from({ length: 6 }).map((_, c) => {
              if (r === 2 && (c === 2 || c === 3)) return null
              const bx = 14 + c * 36
              return (
                <g key={`${r}-${c}`}>
                  <rect x={bx} y={row.y} width="32" height="11" rx="3" fill={row.color} />
                  <rect
                    x={bx + 2}
                    y={row.y + 1.5}
                    width="28"
                    height="2.6"
                    rx="1"
                    fill={row.hi}
                    opacity="0.65"
                  />
                  {row.armor && c === 3 && (
                    <path
                      d={`M${bx + 12} ${row.y} L${bx + 17} ${row.y + 6} L${bx + 14} ${row.y + 11}`}
                      stroke="#090d16"
                      strokeWidth="1.4"
                      fill="none"
                    />
                  )}
                </g>
              )
            })
          )}

          {/* Falling WIDE capsule */}
          <g transform="translate(174, 72)">
            <rect
              x="-16"
              y="-7"
              width="32"
              height="14"
              rx="7"
              fill="#0f172a"
              stroke="#10b981"
              strokeWidth="1.5"
            />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fill="#10b981"
              fontSize="7.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              WIDE
            </text>
          </g>

          {/* Plasma orb + comet trail */}
          <circle cx="88" cy="88" r="2.2" fill="var(--c-accent)" opacity="0.25" />
          <circle cx="96" cy="80" r="3" fill="var(--c-accent)" opacity="0.45" />
          <circle cx="105" cy="71" r="4" fill="var(--c-accent)" opacity="0.65" />
          <circle cx="114" cy="62" r="9" fill="var(--c-accent)" opacity="0.25" />
          <circle
            cx="114"
            cy="62"
            r="5"
            fill="#ffffff"
            stroke="var(--c-accent)"
            strokeWidth="1.8"
          />

          {/* Sculpted Hover Paddle Craft */}
          <g transform="translate(116, 100)">
            <rect
              x="-36"
              y="-5"
              width="72"
              height="11"
              rx="5.5"
              fill="#1e293b"
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <rect x="-35" y="-4" width="10" height="9" rx="4" fill="var(--c-accent)" />
            <rect x="25" y="-4" width="10" height="9" rx="4" fill="var(--c-accent)" />
            <rect x="-21" y="-3.2" width="42" height="3.5" rx="1.6" fill="var(--c-accent)" />
            <polygon points="-18,6 -12,6 -15,12" fill="var(--c-accent)" opacity="0.85" />
            <polygon points="12,6 18,6 15,12" fill="var(--c-accent)" opacity="0.85" />
          </g>
        </svg>
      )}

      {/* 4. Nova Dodge — Starfighter weaving past jagged molten asteroids toward orbital Star Core */}
      {gameId === 'dodge-storm' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Starfield dots */}
          {[
            [24, 18, 1.3],
            [62, 34, 1],
            [108, 16, 1.5],
            [164, 22, 1.1],
            [212, 30, 1.4],
            [34, 96, 1.2],
            [148, 98, 1],
            [218, 92, 1.5]
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill="var(--c-text)" opacity="0.45" />
          ))}

          {/* Jagged Molten Asteroid 1 with fiery comet tail */}
          <g transform="translate(52, 34)">
            <polygon points="0,-10 -34,-26 0,10" fill="#f97316" opacity="0.28" />
            <polygon
              points="11,-2 7,-10 -3,-11 -11,-4 -9,7 2,11 10,6"
              fill="#475569"
              stroke="#f97316"
              strokeWidth="1.6"
            />
            <circle cx="-3" cy="-2" r="2.6" fill="#1e293b" />
          </g>

          {/* Jagged Molten Asteroid 2 */}
          <g transform="translate(184, 30)">
            <polygon points="0,-8 30,-20 0,8" fill="#ef4444" opacity="0.28" />
            <polygon
              points="9,-1 5,-9 -4,-8 -10,-1 -6,8 4,9 9,4"
              fill="#475569"
              stroke="#f97316"
              strokeWidth="1.5"
            />
            <circle cx="2" cy="1" r="2.2" fill="#1e293b" />
          </g>

          {/* Jagged Molten Asteroid 3 */}
          <g transform="translate(68, 92)">
            <polygon
              points="7,0 4,-7 -5,-6 -8,1 -4,7 4,6"
              fill="#334155"
              stroke="#ef4444"
              strokeWidth="1.4"
            />
          </g>

          {/* Sculpted Twin-Wing Interceptor Starfighter */}
          <g transform="translate(114, 62) rotate(-12)">
            {/* Dual engine plumes */}
            <polygon points="-11,-7 -26,-5 -11,-3" fill="var(--c-accent)" opacity="0.85" />
            <polygon points="-11,3 -26,5 -11,7" fill="var(--c-accent)" opacity="0.85" />
            {/* Swept wings */}
            <polygon
              points="8,0 -8,-16 -14,-13 -9,-4 -9,4 -14,13 -8,16"
              fill="#334155"
              stroke="var(--c-accent)"
              strokeWidth="1.2"
            />
            {/* Sleek hull */}
            <path d="M19 0 Q7 -6 -11 -5.5 L-13 0 L-11 5.5 Q7 6 19 0 Z" fill="#e2e8f0" />
            {/* Canopy */}
            <ellipse cx="4" cy="0" rx="5.5" ry="2.6" fill="#0f172a" />
            <ellipse cx="4.8" cy="-0.5" rx="3.4" ry="1.1" fill="var(--c-accent)" />
          </g>

          {/* Radiant Orbital Star Core */}
          <g transform="translate(186, 82)">
            <circle cx="0" cy="0" r="18" fill="var(--c-accent)" opacity="0.16" />
            <ellipse
              cx="0"
              cy="0"
              rx="15"
              ry="6.5"
              transform="rotate(24)"
              fill="none"
              stroke="var(--c-accent)"
              strokeWidth="1.2"
              opacity="0.7"
            />
            <ellipse
              cx="0"
              cy="0"
              rx="15"
              ry="6.5"
              transform="rotate(-24)"
              fill="none"
              stroke="var(--c-accent)"
              strokeWidth="1.2"
              opacity="0.7"
            />
            <polygon
              points="0,-9 2.8,-2.8 9,0 2.8,2.8 0,9 -2.8,2.8 -9,0 -2.8,-2.8"
              fill="var(--c-accent)"
            />
            <circle cx="0" cy="0" r="2.6" fill="#ffffff" />
          </g>
        </svg>
      )}

      {/* 5. Raindrop — Stormy monsoon harbor with glossy teardrops & rippled basin */}
      {gameId === 'raindrops' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={raindropBasinBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-slate-950/30" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {[32, 74, 118, 168, 210].map((x, i) => (
              <line
                key={i}
                x1={x}
                y1={8 + i * 7}
                x2={x - 3}
                y2={22 + i * 7}
                stroke="#bae6fd"
                strokeWidth="1.1"
                opacity="0.45"
              />
            ))}
            <rect x="0" y="92" width="240" height="28" fill="#38bdf8" opacity="0.18" />
            <path
              d="M0 92 Q30 88 60 92 T120 92 T180 92 T240 92"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.6"
              opacity="0.75"
            />
            <ellipse
              cx="86"
              cy="103"
              rx="26"
              ry="5"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="1.2"
              opacity="0.55"
            />

            {/* Secondary raindrop */}
            <g transform="translate(72, 34)">
              <path
                d="M0 -18 C11 -4 11 11 0 11 C-11 11 -11 -4 0 -18 Z"
                fill="#0c192c"
                fillOpacity="0.86"
                stroke="#94a3b8"
                strokeWidth="1.2"
              />
              <rect
                x="-18"
                y="-5"
                width="36"
                height="15"
                rx="5"
                fill="#070b14"
                fillOpacity="0.94"
                stroke="#64748b"
                strokeWidth="1"
              />
              <text
                x="0"
                y="5"
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="600"
              >
                mist
              </text>
            </g>

            {/* Locked glowing raindrop */}
            <g transform="translate(154, 54)">
              <path
                d="M0 -22 C14 -4 14 14 0 14 C-14 14 -14 -4 0 -22 Z"
                fill="#0c2640"
                fillOpacity="0.86"
                stroke="var(--c-accent)"
                strokeWidth="1.6"
              />
              <ellipse
                cx="-4"
                cy="-3"
                rx="2"
                ry="4.5"
                transform="rotate(-18 -4 -3)"
                fill="#ffffff"
                opacity="0.35"
              />
              <rect
                x="-22"
                y="-6"
                width="44"
                height="17"
                rx="5"
                fill="#070b14"
                fillOpacity="0.95"
                stroke="var(--c-accent)"
                strokeWidth="1.5"
              />
              <text
                x="0"
                y="5.5"
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                <tspan fill="var(--c-accent)">ra</tspan>
                <tspan fill="#ffffff">in</tspan>
              </text>
            </g>
          </svg>
        </div>
      )}

      {/* 6. Apex Racer — Sculpted top-down sports cars on 3-lane highway */}
      {gameId === 'street-racer' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* 3-lane highway */}
          <rect x="64" y="0" width="112" height="120" fill="var(--c-surface)" />
          <line
            x1="64"
            y1="0"
            x2="64"
            y2="120"
            stroke="var(--c-accent)"
            strokeWidth="2"
            opacity="0.55"
          />
          <line
            x1="176"
            y1="0"
            x2="176"
            y2="120"
            stroke="var(--c-accent)"
            strokeWidth="2"
            opacity="0.55"
          />
          <line
            x1="101"
            y1="0"
            x2="101"
            y2="120"
            stroke="var(--c-line)"
            strokeWidth="1.6"
            strokeDasharray="10 10"
          />
          <line
            x1="139"
            y1="0"
            x2="139"
            y2="120"
            stroke="var(--c-line)"
            strokeWidth="1.6"
            strokeDasharray="10 10"
          />

          {/* Rival crimson sports car (left lane) */}
          <g transform="translate(82, 34)">
            <rect x="-9" y="-14" width="18" height="28" rx="6" fill="#dc2626" />
            <rect x="-6" y="-6" width="12" height="11" rx="3" fill="#0f172a" />
            <rect x="-8" y="10" width="16" height="2.6" fill="#18181b" />
          </g>

          {/* Rival blue sports car (right lane) */}
          <g transform="translate(158, 52)">
            <rect x="-9" y="-14" width="18" height="28" rx="6" fill="#2563eb" />
            <rect x="-6" y="-6" width="12" height="11" rx="3" fill="#0f172a" />
            <rect x="-8" y="10" width="16" height="2.6" fill="#18181b" />
          </g>

          {/* Player sculpted accent sports car (center lane) */}
          <g transform="translate(120, 82)">
            <rect x="-12" y="-13" width="3" height="8" fill="#090d16" />
            <rect x="9" y="-13" width="3" height="8" fill="#090d16" />
            <rect x="-12" y="5" width="3" height="8" fill="#090d16" />
            <rect x="9" y="5" width="3" height="8" fill="#090d16" />
            <path
              d="M-9 -17 Q0 -21 9 -17 L11 -6 L11 14 Q11 18 7 18 L-7 18 Q-11 18 -11 14 L-11 -6 Z"
              fill="var(--c-accent)"
            />
            <rect x="-1.8" y="-18" width="3.6" height="35" fill="#ffffff" opacity="0.3" />
            <rect x="-7" y="-8" width="14" height="13" rx="3.5" fill="#0f172a" />
            <rect x="-10" y="14" width="20" height="3" fill="#18181b" />
            <rect x="-7" y="17" width="4" height="1.8" fill="#ef4444" />
            <rect x="3" y="17" width="4" height="1.8" fill="#ef4444" />
          </g>

          <text
            x="16"
            y="26"
            fill="var(--c-accent)"
            fontSize="14"
            fontFamily="monospace"
            fontWeight="700"
          >
            1ST
          </text>
          <text x="16" y="40" fill="var(--c-sub)" fontSize="8.5" fontFamily="monospace">
            214 km/h
          </text>
        </svg>
      )}

      {/* 7. Shadow Strike — Moonlit torii shrine dojo with two martial artists clashing */}
      {gameId === 'cyber-duel' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={shadowStrikeDojoBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-slate-950/30" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Dojo deck */}
            <rect x="0" y="96" width="240" height="24" fill="#090b14" fillOpacity="0.92" />
            <line
              x1="0"
              y1="96"
              x2="240"
              y2="96"
              stroke="var(--c-accent)"
              strokeWidth="1.6"
              opacity="0.65"
            />

            {/* HP bars */}
            <rect x="14" y="12" width="68" height="5" rx="2.5" fill="#0f172a" />
            <rect x="14" y="12" width="54" height="5" rx="2.5" fill="var(--c-accent)" />
            <rect x="158" y="12" width="68" height="5" rx="2.5" fill="#0f172a" />
            <rect x="176" y="12" width="50" height="5" rx="2.5" fill="var(--c-error)" />

            {/* Realistic Human Martial Artist (left) */}
            <g transform="translate(76, 94)">
              <ellipse cx="0" cy="2" rx="18" ry="4" fill="#000000" opacity="0.55" />
              <path
                d="M-3 -45 Q-14 -48 -24 -42 L-22 -38 Q-12 -43 -3 -41 Z"
                fill="var(--c-accent)"
              />
              <path
                d="M-4 -18 L-10 -8 L-13 0"
                stroke="#0f172a"
                strokeWidth="4.6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M3 -18 L10 -8 L13 0"
                stroke="#1e293b"
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path d="M-7 -37 L7 -36 L5 -17 L-6 -17 Z" fill="#1e293b" />
              <rect x="-6.5" y="-21" width="12.5" height="3.5" rx="1" fill="var(--c-accent)" />
              <circle cx="1" cy="-43" r="5.5" fill="#dfa47e" />
              <path
                d="M6 -45 Q4 -50 -2 -49 Q-7 -48 -8 -43 Q-4 -43 -1 -45 Q3 -47 6 -45 Z"
                fill="#0f172a"
              />
              <rect x="-4.5" y="-45.2" width="10.5" height="1.8" fill="var(--c-accent)" />
              <path
                d="M8 -25 Q22 -34 38 -40 L39 -36 Q23 -30 9 -22 Z"
                fill="#f8fafc"
                stroke="var(--c-accent)"
                strokeWidth="0.9"
              />
            </g>

            {/* Crescent clash arc */}
            <path
              d="M114 46 A 24 24 0 0 1 118 82"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.92"
            />

            {/* Realistic Rival Martial Artist (right) */}
            <g transform="translate(164, 94) scale(-1, 1)">
              <ellipse cx="0" cy="2" rx="18" ry="4" fill="#000000" opacity="0.55" />
              <path d="M-3 -45 Q-14 -48 -24 -42 L-22 -38 Q-12 -43 -3 -41 Z" fill="var(--c-error)" />
              <path
                d="M-4 -18 L-10 -8 L-13 0"
                stroke="#1f121b"
                strokeWidth="4.6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M3 -18 L10 -8 L13 0"
                stroke="#271722"
                strokeWidth="4.8"
                strokeLinecap="round"
                fill="none"
              />
              <path d="M-7 -37 L7 -36 L5 -17 L-6 -17 Z" fill="#271722" />
              <rect x="-6.5" y="-21" width="12.5" height="3.5" rx="1" fill="var(--c-error)" />
              <circle cx="1" cy="-43" r="5.5" fill="#dfa47e" />
              <path
                d="M6 -45 Q4 -50 -2 -49 Q-7 -48 -8 -43 Q-4 -43 -1 -45 Q3 -47 6 -45 Z"
                fill="#0f172a"
              />
              <rect x="-4.5" y="-45.2" width="10.5" height="1.8" fill="var(--c-error)" />
              <path
                d="M8 -25 Q21 -33 36 -38 L37 -34 Q22 -29 9 -22 Z"
                fill="#fecdd3"
                stroke="var(--c-error)"
                strokeWidth="0.9"
              />
            </g>
          </svg>
        </div>
      )}

      {/* 8. Skyline Parkour — Cyber-runner flipping over rooftop HVAC obstacle */}
      {gameId === 'rooftop-runner' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Glowing moon */}
          <circle cx="198" cy="24" r="18" fill="var(--c-accent)" opacity="0.16" />
          <circle cx="198" cy="24" r="10" fill="var(--c-accent)" opacity="0.38" />
          {/* Skyline towers */}
          <rect x="12" y="42" width="32" height="50" fill="var(--c-elevated)" opacity="0.7" />
          <rect x="52" y="24" width="38" height="68" fill="var(--c-elevated)" opacity="0.85" />
          <rect x="102" y="48" width="28" height="44" fill="var(--c-elevated)" opacity="0.65" />
          <rect x="148" y="34" width="40" height="58" fill="var(--c-elevated)" opacity="0.8" />
          {/* Lit windows */}
          {[58, 68, 78].map((wx) =>
            [32, 44, 56].map((wy) => (
              <rect
                key={`${wx}-${wy}`}
                x={wx}
                y={wy}
                width="4"
                height="5"
                fill="var(--c-accent)"
                opacity="0.3"
              />
            ))
          )}
          {/* Rooftop parapet */}
          <rect x="0" y="92" width="240" height="28" fill="var(--c-surface)" />
          <line
            x1="0"
            y1="92"
            x2="240"
            y2="92"
            stroke="var(--c-accent)"
            strokeWidth="2"
            opacity="0.75"
          />

          {/* Realistic Human Parkour Runner mid-air vault */}
          <g transform="translate(78, 58) rotate(14)">
            <path d="M-2 -24 Q-12 -27 -21 -21 L-19 -18 Q-11 -23 -2 -21 Z" fill="var(--c-accent)" />
            <path
              d="M-1 -2 L-9 9 L-14 15"
              stroke="#111827"
              strokeWidth="4.2"
              strokeLinecap="round"
              fill="none"
            />
            <path d="M-4 -16 L5 -15 L4 -1 L-4 -2 Z" fill="#334155" />
            <path d="M1.5 -15.5 L4 -15 L3 -1.5 L1 -1.8 Z" fill="var(--c-accent)" />
            <path
              d="M2 -2 L11 4 L8 13"
              stroke="#1f2937"
              strokeWidth="4.4"
              strokeLinecap="round"
              fill="none"
            />
            <rect x="6" y="11" width="9" height="3.6" rx="1.5" fill="#e2e8f0" />
            <circle cx="3" cy="-22" r="5.2" fill="#dfa47e" />
            <path
              d="M8 -24 Q6 -29 -1 -28 Q-6 -27 -8 -22 Q-4 -22 -1 -24 Q3 -26 8 -24 Z"
              fill="#0f172a"
            />
          </g>

          {/* Rooftop HVAC obstacle + word badge */}
          <g transform="translate(164, 92)">
            <rect
              x="-15"
              y="-22"
              width="30"
              height="22"
              rx="4"
              fill="var(--c-elevated)"
              stroke="var(--c-error)"
              strokeWidth="1.5"
            />
            <rect x="-10" y="-16" width="20" height="3" fill="var(--c-line)" />
            <rect x="-10" y="-10" width="20" height="3" fill="var(--c-line)" />
            <rect
              x="-22"
              y="-42"
              width="44"
              height="16"
              rx="5"
              fill="var(--c-surface)"
              stroke="var(--c-accent)"
              strokeWidth="1.3"
            />
            <text
              x="0"
              y="-31"
              textAnchor="middle"
              fontSize="9"
              fontFamily="monospace"
              fontWeight="700"
            >
              <tspan fill="var(--c-accent)">va</tspan>
              <tspan fill="var(--c-text)">ult</tspan>
            </text>
          </g>
        </svg>
      )}

      {/* 9. Skyscraper — Golden-hour skyline with lattice crane lowering glass skyscraper floors */}
      {gameId === 'sky-tower' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={skyscraperCityBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-slate-950/35" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Industrial overhead crane girder */}
            <rect x="0" y="0" width="240" height="10" fill="#0f172a" />
            <rect x="0" y="9" width="240" height="2" fill="#f59e0b" />
            <rect x="108" y="6" width="24" height="7" rx="2" fill="#facc15" />
            <line x1="114" y1="13" x2="104" y2="30" stroke="#cbd5e1" strokeWidth="1.5" />
            <line x1="126" y1="13" x2="136" y2="30" stroke="#cbd5e1" strokeWidth="1.5" />

            {/* Suspended blueprint block */}
            <rect
              x="86"
              y="30"
              width="68"
              height="22"
              rx="5"
              fill="#070b14"
              fillOpacity="0.94"
              stroke="#facc15"
              strokeWidth="1.6"
            />
            <text
              x="120"
              y="44"
              textAnchor="middle"
              fontSize="10"
              fontFamily="monospace"
              fontWeight="700"
            >
              <tspan fill="var(--c-accent)">st</tspan>
              <tspan fill="#ffffff">eel</tspan>
            </text>

            {/* Stacked lit architectural skyscraper floors */}
            {[
              { y: 66, w: 82, active: true },
              { y: 83, w: 94, active: false },
              { y: 100, w: 108, active: false }
            ].map((blk, idx) => (
              <g key={idx}>
                <rect
                  x={120 - blk.w / 2}
                  y={blk.y}
                  width={blk.w}
                  height="14"
                  rx="3"
                  fill="#0f172a"
                  fillOpacity="0.94"
                  stroke={blk.active ? 'var(--c-accent)' : '#64748b'}
                  strokeWidth="1.2"
                />
                {[-24, -8, 8, 24].map((ox) => (
                  <rect
                    key={ox}
                    x={120 + ox - 3}
                    y={blk.y + 4}
                    width="6"
                    height="5"
                    fill={ox === -8 ? '#fbbf24' : '#38bdf8'}
                    opacity={blk.active ? 0.7 : 0.42}
                  />
                ))}
              </g>
            ))}
          </svg>
        </div>
      )}

      {/* 10. Cyber Siege — Global Server Defense Radar + DevOps CLI */}
      {gameId === 'code-terminal' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <rect x="0" y="0" width="240" height="120" fill="#050914" />
          {/* Concentric network topology ellipses */}
          <ellipse
            cx="120"
            cy="48"
            rx="86"
            ry="26"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1"
            opacity="0.28"
          />
          <ellipse
            cx="120"
            cy="48"
            rx="48"
            ry="15"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.25"
          />
          {/* Fiber links & incoming red DDoS threat */}
          <line x1="120" y1="48" x2="46" y2="34" stroke="#22d3ee" strokeWidth="1.3" opacity="0.6" />
          <line
            x1="120"
            y1="48"
            x2="194"
            y2="34"
            stroke="#f43f5e"
            strokeWidth="1.6"
            opacity="0.85"
          />
          <line
            x1="120"
            y1="48"
            x2="64"
            y2="66"
            stroke="#22d3ee"
            strokeWidth="1.2"
            opacity="0.55"
          />
          <line
            x1="120"
            y1="48"
            x2="178"
            y2="66"
            stroke="#fbbf24"
            strokeWidth="1.3"
            opacity="0.7"
          />
          <circle cx="162" cy="40" r="3.8" fill="#fb7185" />
          <circle
            cx="162"
            cy="40"
            r="7"
            fill="none"
            stroke="#fb7185"
            strokeWidth="1.2"
            opacity="0.5"
          />
          {/* Satellite nodes */}
          {[
            [46, 34, '#22d3ee'],
            [194, 34, '#f43f5e'],
            [64, 66, '#22d3ee'],
            [178, 66, '#fbbf24']
          ].map(([nx, ny, col], i) => (
            <circle
              key={i}
              cx={nx as number}
              cy={ny as number}
              r="4.5"
              fill="#091122"
              stroke={col as string}
              strokeWidth="1.6"
            />
          ))}
          {/* Central Production Core Hexagon */}
          <polygon
            points="120,36 131,42 131,54 120,60 109,54 109,42"
            fill="#0c2238"
            stroke="#38bdf8"
            strokeWidth="1.8"
          />
          <text
            x="120"
            y="51"
            textAnchor="middle"
            fill="#e0f2fe"
            fontSize="6.5"
            fontFamily="monospace"
            fontWeight="700"
          >
            CORE
          </text>
          {/* Active CLI prompt bar */}
          <rect
            x="16"
            y="84"
            width="208"
            height="24"
            rx="6"
            fill="#0b1224"
            stroke="#38bdf8"
            strokeWidth="1.3"
          />
          <text x="26" y="99" fontSize="10" fontFamily="monospace" fontWeight="600">
            <tspan fill="#38bdf8">$ kubectl </tspan>
            <tspan fill="#e2e8f0">rollout undo</tspan>
          </text>
        </svg>
      )}

      {/* 11. Wordfall — Descending words with altitude trails */}
      {gameId === 'falling-words' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <line
            x1="56"
            y1="0"
            x2="56"
            y2="20"
            stroke="var(--c-line)"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <rect
            x="32"
            y="20"
            width="48"
            height="20"
            rx="6"
            fill="var(--c-surface)"
            stroke="var(--c-line)"
            strokeWidth="1.2"
          />
          <text
            x="56"
            y="33"
            textAnchor="middle"
            fill="var(--c-sub)"
            fontSize="10"
            fontFamily="monospace"
          >
            orbit
          </text>

          <line
            x1="158"
            y1="0"
            x2="158"
            y2="42"
            stroke="var(--c-accent)"
            strokeWidth="1.4"
            strokeDasharray="3 3"
            opacity="0.65"
          />
          <rect
            x="132"
            y="42"
            width="52"
            height="22"
            rx="6"
            fill="var(--c-surface)"
            stroke="var(--c-accent)"
            strokeWidth="1.6"
          />
          <text
            x="158"
            y="56"
            textAnchor="middle"
            fontSize="10.5"
            fontFamily="monospace"
            fontWeight="700"
          >
            <tspan fill="var(--c-accent)">sp</tspan>
            <tspan fill="var(--c-text)">ark</tspan>
          </text>

          <rect
            x="66"
            y="70"
            width="48"
            height="20"
            rx="6"
            fill="var(--c-surface)"
            stroke="var(--c-error)"
            strokeWidth="1.3"
          />
          <text
            x="90"
            y="83"
            textAnchor="middle"
            fill="var(--c-error)"
            fontSize="10"
            fontFamily="monospace"
          >
            drift
          </text>

          <rect x="0" y="102" width="240" height="18" fill="var(--c-error)" opacity="0.14" />
          <line
            x1="0"
            y1="102"
            x2="240"
            y2="102"
            stroke="var(--c-error)"
            strokeWidth="1.5"
            opacity="0.7"
          />
        </svg>
      )}

      {/* 12. Zombie Outbreak — Top-down rainy street horde shooter */}
      {gameId === 'speed-blitz' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={zombieOutbreakBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-slate-950/35" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Flashlight cone from center survivor */}
            <polygon points="120,62 214,26 218,82" fill="#fef08a" opacity="0.2" />
            {/* Muzzle tracer shot */}
            <line x1="130" y1="60" x2="184" y2="48" stroke="#facc15" strokeWidth="2.4" />
            <circle cx="132" cy="60" r="4" fill="#fef08a" />
            {/* Realistic Top-Down Tactical Survivor with Carbine Rifle */}
            <g transform="translate(120, 62) rotate(-14)">
              <rect x="-10" y="-6" width="6" height="12" rx="2" fill="#334155" />
              <ellipse
                cx="-1"
                cy="0"
                rx="7"
                ry="11"
                fill="#1e3a5f"
                stroke="#38bdf8"
                strokeWidth="1.2"
              />
              <rect x="3" y="1" width="16" height="3.2" fill="#0f172a" />
              <circle cx="2" cy="0" r="5" fill="#dfa47e" />
              <path d="M1 -5 A5 5 0 1 0 1 5 Z" fill="#0f172a" />
            </g>
            {/* Approaching zombies */}
            <circle cx="186" cy="48" r="8" fill="#14532d" stroke="#4ade80" strokeWidth="1.6" />
            <circle cx="52" cy="44" r="8" fill="#14532d" stroke="#fbbf24" strokeWidth="1.8" />
            <circle cx="62" cy="88" r="7.5" fill="#3f6212" stroke="#ef4444" strokeWidth="1.5" />
            {/* Target word badge */}
            <rect
              x="160"
              y="61"
              width="52"
              height="16"
              rx="5"
              fill="#090d16"
              stroke="#facc15"
              strokeWidth="1.3"
            />
            <text
              x="186"
              y="72"
              textAnchor="middle"
              fontSize="9"
              fontFamily="monospace"
              fontWeight="700"
            >
              <tspan fill="#facc15">sh</tspan>
              <tspan fill="#f8fafc">oot</tspan>
            </text>
          </svg>
        </div>
      )}

      {/* 13. Vault Heist — Subterranean bank vault wheel & laser grid */}
      {gameId === 'memory-flash' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={vaultHeistBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-slate-950/35" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Security laser beams */}
            <line
              x1="0"
              y1="22"
              x2="240"
              y2="92"
              stroke="#f43f5e"
              strokeWidth="1.5"
              opacity="0.65"
            />
            <line
              x1="240"
              y1="26"
              x2="0"
              y2="96"
              stroke="#f43f5e"
              strokeWidth="1.2"
              opacity="0.5"
            />
            {/* Rotating titanium vault wheel */}
            <circle
              cx="120"
              cy="56"
              r="34"
              fill="#0f172a"
              fillOpacity="0.82"
              stroke="#fbbf24"
              strokeWidth="2.6"
            />
            <circle
              cx="120"
              cy="56"
              r="24"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="1.4"
              strokeDasharray="6 4"
            />
            <line x1="120" y1="30" x2="120" y2="82" stroke="#fbbf24" strokeWidth="2.4" />
            <line x1="94" y1="56" x2="146" y2="56" stroke="#fbbf24" strokeWidth="2.4" />
            <circle cx="120" cy="56" r="9" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.8" />
            {/* Holographic code badge */}
            <rect
              x="74"
              y="92"
              width="92"
              height="18"
              rx="5"
              fill="#090d16"
              fillOpacity="0.9"
              stroke="#38bdf8"
              strokeWidth="1.2"
            />
            <text
              x="120"
              y="104"
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
              letterSpacing="2"
            >
              <tspan fill="#38bdf8">V A</tspan>
              <tspan fill="#94a3b8"> • • •</tspan>
            </text>
          </svg>
        </div>
      )}

      {/* 14. Core Guard — Tactical radar & plasma turret firing laser at threat */}
      {gameId === 'core-defense' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <line
            x1="0"
            y1="60"
            x2="240"
            y2="60"
            stroke="var(--c-line)"
            strokeWidth="1"
            opacity="0.6"
          />
          <line
            x1="120"
            y1="0"
            x2="120"
            y2="120"
            stroke="var(--c-line)"
            strokeWidth="1"
            opacity="0.6"
          />
          <circle
            cx="120"
            cy="60"
            r="32"
            fill="none"
            stroke="var(--c-line)"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.65"
          />
          <circle
            cx="120"
            cy="60"
            r="52"
            fill="none"
            stroke="var(--c-line)"
            strokeWidth="1"
            opacity="0.4"
          />

          {/* Active plasma laser firing north */}
          <line
            x1="120"
            y1="60"
            x2="120"
            y2="24"
            stroke="var(--c-accent)"
            strokeWidth="4"
            opacity="0.4"
          />
          <line x1="120" y1="60" x2="120" y2="24" stroke="#ffffff" strokeWidth="1.4" />

          {/* Central plasma turret core */}
          <circle
            cx="120"
            cy="60"
            r="16"
            fill="var(--c-surface)"
            stroke="var(--c-accent)"
            strokeWidth="1.8"
          />
          <rect x="117.5" y="42" width="5" height="12" rx="2" fill="var(--c-accent)" />
          <circle cx="120" cy="60" r="6" fill="var(--c-accent)" />

          {/* Threat pods */}
          <rect
            x="98"
            y="10"
            width="44"
            height="18"
            rx="5"
            fill="var(--c-surface)"
            stroke="var(--c-accent)"
            strokeWidth="1.5"
          />
          <text
            x="120"
            y="22"
            textAnchor="middle"
            fontSize="9.5"
            fontFamily="monospace"
            fontWeight="700"
          >
            <tspan fill="var(--c-accent)">n</tspan>
            <tspan fill="var(--c-text)">ova</tspan>
          </text>

          <rect
            x="18"
            y="51"
            width="46"
            height="18"
            rx="5"
            fill="var(--c-surface)"
            stroke="var(--c-line)"
            strokeWidth="1.2"
          />
          <text
            x="41"
            y="63"
            textAnchor="middle"
            fill="var(--c-sub)"
            fontSize="9.5"
            fontFamily="monospace"
          >
            pulse
          </text>

          <rect
            x="180"
            y="51"
            width="38"
            height="18"
            rx="5"
            fill="var(--c-surface)"
            stroke="var(--c-error)"
            strokeWidth="1.3"
          />
          <text
            x="199"
            y="63"
            textAnchor="middle"
            fill="var(--c-error)"
            fontSize="9.5"
            fontFamily="monospace"
          >
            ion
          </text>
        </svg>
      )}

      {/* 15. Aegis Fleet — Naval Battleship Defense with arcing shells & missile intercept */}
      {gameId === 'anagram-burst' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={aegisFleetBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-slate-950/25" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Arcing naval artillery shell trajectory */}
            <path
              d="M66 74 Q124 22 184 72"
              fill="none"
              stroke="#facc15"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              opacity="0.85"
            />
            <circle cx="136" cy="48" r="2.8" fill="#fef08a" />

            {/* Allied Aegis Battleship (left) */}
            <g transform="translate(40, 82)">
              <polygon
                points="-28,10 26,10 34,0 16,-3 -24,-3"
                fill="#1e293b"
                stroke="#38bdf8"
                strokeWidth="1.3"
              />
              <rect
                x="-12"
                y="-14"
                width="16"
                height="11"
                fill="#334155"
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <line x1="-4" y1="-14" x2="-4" y2="-22" stroke="#94a3b8" strokeWidth="1.3" />
              <line x1="-10" y1="-21" x2="2" y2="-21" stroke="#38bdf8" strokeWidth="1.6" />
              <line x1="16" y1="-4" x2="28" y2="-11" stroke="#cbd5e1" strokeWidth="2.2" />
            </g>

            {/* Incoming Armored Dreadnought (right) */}
            <g transform="translate(186, 76)">
              <polygon
                points="-24,0 -16,8 22,8 26,-2 -19,-2"
                fill="#1e293b"
                stroke="#fb923c"
                strokeWidth="1.3"
              />
              <rect x="-8" y="-12" width="16" height="10" fill="#475569" />
              <rect x="-12" y="-18" width="24" height="3" rx="1" fill="#fb923c" />
            </g>

            {/* Airborne Anti-Ship Missile */}
            <g transform="translate(152, 28)">
              <polygon
                points="-10,0 -4,-2.5 8,-2.5 8,2.5 -4,2.5"
                fill="#f8fafc"
                stroke="#ef4444"
                strokeWidth="1"
              />
              <polygon points="8,-2 16,0 8,2" fill="#fb923c" opacity="0.85" />
            </g>

            {/* Steady Naval Word Plaque */}
            <rect
              x="150"
              y="92"
              width="72"
              height="18"
              rx="5"
              fill="#070b14"
              fillOpacity="0.95"
              stroke="#38bdf8"
              strokeWidth="1.2"
            />
            <text
              x="186"
              y="104"
              textAnchor="middle"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              <tspan fill="#fbbf24">s</tspan>
              <tspan fill="#ffffff">alvo</tspan>
            </text>
          </svg>
        </div>
      )}

      {/* 16. Sky Hopper — Floating sunlit sky-islands connected by glowing golden letter bridges */}
      {gameId === 'word-chain' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={skyHopperBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/10 to-slate-950/20" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Golden wind-bridge arc linking last letter -> first letter */}
            <path
              d="M84 68 Q122 24 156 64"
              fill="none"
              stroke="#fde047"
              strokeWidth="2"
              strokeDasharray="4 4"
            />
            <circle
              cx="121"
              cy="40"
              r="10"
              fill="#090d16"
              fillOpacity="0.86"
              stroke="#facc15"
              strokeWidth="1.4"
            />
            <text
              x="121"
              y="44"
              textAnchor="middle"
              fill="#fde047"
              fontSize="9.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              N
            </text>

            {/* Left floating sky island */}
            <g transform="translate(56, 70)">
              <polygon points="-38,4 38,4 22,28 -8,32 -28,22" fill="#475569" />
              <rect x="-40" y="-4" width="80" height="9" rx="4" fill="#22c55e" />
              <rect
                x="-26"
                y="10"
                width="52"
                height="16"
                rx="4"
                fill="#090d16"
                fillOpacity="0.9"
                stroke="#facc15"
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="21"
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                <tspan fill="#34d399">su</tspan>
                <tspan fill="#facc15">n</tspan>
              </text>
            </g>

            {/* Right floating sky island */}
            <g transform="translate(184, 66)">
              <polygon points="-38,4 38,4 24,28 -10,30 -28,20" fill="#475569" />
              <rect x="-40" y="-4" width="80" height="9" rx="4" fill="#22c55e" />
              <rect
                x="-28"
                y="10"
                width="56"
                height="16"
                rx="4"
                fill="#090d16"
                fillOpacity="0.86"
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <text
                x="0"
                y="21"
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="monospace"
                fontWeight="700"
              >
                <tspan fill="#facc15">n</tspan>
                <tspan fill="#cbd5e1">ova</tspan>
              </text>
            </g>

            {/* Realistic human runner leaping mid-air across the wind bridge */}
            <g transform="translate(106, 48) scale(0.76)">
              <path d="M-2 -24 Q-12 -27 -20 -21 L-18 -18 Q-10 -23 -2 -21 Z" fill="#facc15" />
              <path
                d="M-1 -2 L-10 8 L-15 14"
                stroke="#111827"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
              />
              <path d="M-4 -16 L5 -15 L4 -1 L-4 -2 Z" fill="#334155" />
              <path
                d="M1 -2 L10 4 L7 13"
                stroke="#1f2937"
                strokeWidth="4.5"
                strokeLinecap="round"
                fill="none"
              />
              <rect x="5" y="11" width="9" height="3.6" rx="1.5" fill="#e2e8f0" />
              <circle cx="3" cy="-22" r="5.2" fill="#dfa47e" />
              <path
                d="M8 -24 Q6 -29 -1 -28 Q-6 -27 -8 -22 Q-4 -22 -1 -24 Q3 -26 8 -24 Z"
                fill="#0f172a"
              />
            </g>
          </svg>
        </div>
      )}

      {/* 17. Lane Rush — Twilight steel harbor bridge, twin-barrel turret & real flying bullets */}
      {gameId === 'track-runner' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={laneRushBg} />
          <div className="absolute inset-0 bg-slate-950/45" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <line
              x1="36"
              y1="12"
              x2="36"
              y2="108"
              stroke="#ef4444"
              strokeWidth="1.8"
              opacity="0.7"
            />
            {[26, 60, 94].map((cy, idx) => (
              <g key={idx}>
                <rect
                  x="14"
                  y={cy - 12}
                  width="212"
                  height="24"
                  rx="6"
                  fill="#090d18"
                  fillOpacity="0.68"
                  stroke={idx === 1 ? 'var(--c-accent)' : '#475569'}
                  strokeOpacity={idx === 1 ? '0.85' : '0.4'}
                  strokeWidth="1"
                />
                <line
                  x1="40"
                  y1={cy - 5}
                  x2="220"
                  y2={cy - 5}
                  stroke="#94a3b8"
                  strokeOpacity="0.3"
                  strokeWidth="1"
                />
                <line
                  x1="40"
                  y1={cy + 5}
                  x2="220"
                  y2={cy + 5}
                  stroke="#94a3b8"
                  strokeOpacity="0.3"
                  strokeWidth="1"
                />
              </g>
            ))}

            {/* Twin-barrel armored rail turret on middle lane */}
            <g transform="translate(34, 60)">
              <rect x="4" y="-5" width="15" height="2.6" fill="#cbd5e1" />
              <rect x="4" y="2.4" width="15" height="2.6" fill="#cbd5e1" />
              <polygon
                points="10,-7 13,0 10,7 -7,9 -11,4 -11,-4 -7,-9"
                fill="#1e293b"
                stroke="var(--c-accent)"
                strokeWidth="1.4"
              />
              <circle cx="0" cy="0" r="2.8" fill="var(--c-accent)" />
            </g>

            {/* Small physical flying bullets with short tapered slipstream */}
            <g transform="translate(88, 56)">
              <line
                x1="-14"
                y1="0"
                x2="-2"
                y2="0"
                stroke="#fbbf24"
                strokeWidth="1.8"
                opacity="0.75"
              />
              <ellipse cx="2" cy="0" rx="4.5" ry="1.8" fill="#fbbf24" />
              <ellipse cx="3.5" cy="0" rx="2" ry="0.9" fill="#ffffff" />
            </g>
            <g transform="translate(114, 63)">
              <line
                x1="-14"
                y1="0"
                x2="-2"
                y2="0"
                stroke="#fbbf24"
                strokeWidth="1.8"
                opacity="0.75"
              />
              <ellipse cx="2" cy="0" rx="4.5" ry="1.8" fill="#fbbf24" />
              <ellipse cx="3.5" cy="0" rx="2" ry="0.9" fill="#ffffff" />
            </g>

            {/* Remaining target word plaques */}
            {[
              { x: 158, y: 26, text: 'dash', active: false },
              { x: 154, y: 60, text: 'lt', active: true },
              { x: 178, y: 94, text: 'rush', active: false }
            ].map((item, idx) => (
              <g key={idx}>
                <rect
                  x={item.x - 21}
                  y={item.y - 9}
                  width="42"
                  height="18"
                  rx="5"
                  fill="#0a0f1c"
                  stroke={item.active ? 'var(--c-accent)' : '#64748b'}
                  strokeWidth={item.active ? '1.5' : '1'}
                />
                <text
                  x={item.x}
                  y={item.y + 3.5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  <tspan fill={item.active ? '#fbbf24' : '#ffffff'}>{item.text[0]}</tspan>
                  <tspan fill="#cbd5e1">{item.text.slice(1)}</tspan>
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}

      {/* 18. Dungeon Quest — Torchlit RPG knight facing crimson dragon */}
      {gameId === 'boss-raid' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={dungeonQuestBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-slate-950/35" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Realistic Paladin Knight (left) */}
            <g transform="translate(64, 92)">
              <path d="M-4 -36 Q-18 -24 -22 -4 L-8 -6 Z" fill="#991b1b" />
              <path
                d="M-3 -14 L-8 0 M4 -14 L10 0"
                stroke="#64748b"
                strokeWidth="4.6"
                strokeLinecap="round"
              />
              <path
                d="M-7 -33 L8 -32 L6 -13 L-6 -13 Z"
                fill="#64748b"
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <path d="M-2 -42 Q-12 -46 -16 -38 Q-9 -39 -2 -38 Z" fill="#dc2626" />
              <circle cx="1" cy="-38" r="6" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />
              <rect x="1" y="-39" width="6.5" height="2" fill="#0f172a" />
              {/* Kite Shield & Claymore */}
              <path
                d="M7 -27 L16 -27 L16 -17 Q11.5 -10 7 -17 Z"
                fill="#1e3a8a"
                stroke="#fbbf24"
                strokeWidth="1.3"
              />
              <line
                x1="9"
                y1="-22"
                x2="34"
                y2="-42"
                stroke="#fde047"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>
            {/* Sword slash arc */}
            <path
              d="M108 42 A 24 24 0 0 1 114 82"
              fill="none"
              stroke="#facc15"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Crimson dragon monster (right) */}
            <g transform="translate(174, 88)">
              <path
                d="M-24 -26 Q-4 -54 22 -36 L14 -14 Z"
                fill="#991b1b"
                stroke="#fb7185"
                strokeWidth="1.5"
              />
              <circle cx="-6" cy="-26" r="14" fill="#7f1d1d" stroke="#f43f5e" strokeWidth="1.8" />
              <circle cx="-11" cy="-28" r="2.8" fill="#facc15" />
              <path d="M-24 -22 L-38 -18 L-26 -12" fill="#f97316" />
            </g>
            {/* Boss HP Bar */}
            <rect
              x="132"
              y="14"
              width="92"
              height="7"
              rx="3.5"
              fill="#0f172a"
              stroke="#fb7185"
              strokeWidth="1"
            />
            <rect x="133" y="15" width="60" height="5" rx="2.5" fill="#ef4444" />
          </svg>
        </div>
      )}

      {/* 19. Sniper Watch (id: mirror-mind) — Twilight coastal harbor airspace marksman shooter */}
      {gameId === 'mirror-mind' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={sniperWatchBg} />
          <div className="absolute inset-0 bg-slate-950/30" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Interceptor Jet flying across upper corridor */}
            <g transform="translate(76, 30)">
              <polygon points="-11,-2 -24,0 -11,2" fill="#fbbf24" opacity="0.85" />
              <polygon
                points="15,0 3,-4 -9,-11 -13,-9 -9,-2 -13,0 -9,2 -9,10 -5,9 3,3"
                fill="#334155"
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <ellipse cx="5" cy="-1" rx="4.5" ry="1.6" fill="#38bdf8" />
            </g>

            {/* Locked Heavy Gunship inside ballistic crosshair */}
            <g transform="translate(162, 46)">
              <line
                x1="-16"
                y1="-10"
                x2="16"
                y2="-10"
                stroke="#e2e8f0"
                strokeWidth="1.6"
                opacity="0.8"
              />
              <path
                d="M14 2 Q12 -6 2 -7 L-8 -6 L-10 4 L10 5 Z"
                fill="#1e293b"
                stroke="#38bdf8"
                strokeWidth="1.3"
              />
              <polygon
                points="-7,-2 -21,-4 -22,-8 -19,-8 -18,-1 -7,3"
                fill="#1e293b"
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <rect x="4" y="-5" width="7" height="5" rx="1" fill="#38bdf8" />
              {/* Precision Crosshair */}
              <circle cx="0" cy="0" r="18" fill="none" stroke="#38bdf8" strokeWidth="1.2" />
              <line x1="-23" y1="0" x2="-13" y2="0" stroke="#38bdf8" strokeWidth="1.2" />
              <line x1="13" y1="0" x2="23" y2="0" stroke="#38bdf8" strokeWidth="1.2" />
              <line x1="0" y1="-23" x2="0" y2="-13" stroke="#38bdf8" strokeWidth="1.2" />
              <line x1="0" y1="13" x2="0" y2="23" stroke="#38bdf8" strokeWidth="1.2" />
              {/* Shrinking target word plaque */}
              <rect
                x="-18"
                y="20"
                width="36"
                height="15"
                rx="4"
                fill="#090d18"
                stroke="#38bdf8"
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="30.5"
                textAnchor="middle"
                fontSize="9"
                fontFamily="monospace"
                fontWeight="700"
              >
                <tspan fill="#fbbf24">j</tspan>
                <tspan fill="#ffffff">et</tspan>
              </text>
            </g>

            {/* Real flying high-caliber sniper bullet mid-air */}
            <g transform="translate(141, 74) rotate(-52)">
              <line
                x1="-16"
                y1="0"
                x2="-2"
                y2="0"
                stroke="#fbbf24"
                strokeWidth="1.9"
                opacity="0.8"
              />
              <ellipse cx="2.5" cy="0" rx="5" ry="1.8" fill="#fbbf24" />
              <ellipse cx="4" cy="0" rx="2.2" ry="0.9" fill="#ffffff" />
            </g>

            {/* Bottom-center heavy tripod marksman rifle emplacement */}
            <g transform="translate(120, 114)">
              <path
                d="M-20 6 A20 18 0 0 1 20 6 Z"
                fill="#0f172a"
                stroke="#94a3b8"
                strokeWidth="1.2"
              />
              <g transform="rotate(-52)">
                <rect
                  x="-6"
                  y="-3.5"
                  width="15"
                  height="7"
                  rx="2"
                  fill="#334155"
                  stroke="#94a3b8"
                  strokeWidth="1"
                />
                <rect x="8" y="-1.6" width="18" height="3.2" fill="#cbd5e1" />
                <rect x="24" y="-2.5" width="5" height="5" fill="#475569" />
              </g>
            </g>
          </svg>
        </div>
      )}

      {/* 20. Neon Stage — Cyberpunk Concert Arena with 3D Synthwave Rhythm Highway */}
      {gameId === 'pulse-cadence' && (
        <div className="relative h-full w-full">
          <ThumbnailBackdrop src={neonStageConcertBg} />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/25 to-slate-950/35" />
          <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" aria-hidden="true">
            {/* Flanking EQ bars */}
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <rect
                  x="14"
                  y={34 + i * 12}
                  width={16 + (i % 3) * 8}
                  height="7"
                  rx="2"
                  fill={i < 2 ? '#facc15' : '#ec4899'}
                  opacity="0.88"
                />
                <rect
                  x={226 - (16 + ((i + 1) % 3) * 8)}
                  y={34 + i * 12}
                  width={16 + ((i + 1) % 3) * 8}
                  height="7"
                  rx="2"
                  fill={i < 2 ? '#facc15' : '#38bdf8'}
                  opacity="0.88"
                />
              </g>
            ))}
            {/* 3D perspective rhythm highway */}
            <polygon
              points="88,26 152,26 196,120 44,120"
              fill="#0d0822"
              fillOpacity="0.86"
              stroke="#ec4899"
              strokeWidth="1.8"
            />
            <line
              x1="120"
              y1="26"
              x2="120"
              y2="120"
              stroke="#94a3b8"
              strokeWidth="1"
              opacity="0.35"
            />
            {/* Incoming beat bar + Hit Bar */}
            <line x1="76" y1="62" x2="164" y2="62" stroke="#ec4899" strokeWidth="3.2" />
            <rect
              x="54"
              y="88"
              width="132"
              height="12"
              rx="6"
              fill="#facc15"
              fillOpacity="0.24"
              stroke="#facc15"
              strokeWidth="2"
            />
            {[74, 104, 136, 166].map((cx, idx) => (
              <circle
                key={idx}
                cx={cx}
                cy="94"
                r="4.2"
                fill={['#ec4899', '#38bdf8', '#a855f7', '#facc15'][idx]}
              />
            ))}
            {/* Stage lyric banner */}
            <rect
              x="84"
              y="34"
              width="72"
              height="20"
              rx="6"
              fill="#070514"
              fillOpacity="0.94"
              stroke="#38bdf8"
              strokeWidth="1.4"
            />
            <text
              x="120"
              y="48"
              textAnchor="middle"
              fontSize="11"
              fontFamily="monospace"
              fontWeight="700"
            >
              <tspan fill="#38bdf8">ne</tspan>
              <tspan fill="#ffffff">on</tspan>
            </text>
          </svg>
        </div>
      )}
    </div>
  )
}
