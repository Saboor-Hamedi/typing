/**
 * Bespoke, theme-aware custom SVG miniature scenes for all 20 TypingZone games.
 * Every thumbnail mirrors the actual characters, vehicles, creatures, and arena
 * mechanics inside its game while adapting cleanly to all 8 app themes.
 */

import type { GameId } from '../../engine'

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
          <path d="M0 94 L38 56 L82 82 L134 44 L184 78 L240 50 L240 94 Z" fill="var(--c-elevated)" opacity="0.85" />
          {/* Ground volcanic deck */}
          <rect x="0" y="94" width="240" height="26" fill="var(--c-surface)" />
          <line x1="0" y1="94" x2="240" y2="94" stroke="var(--c-accent)" strokeWidth="2" opacity="0.8" />

          {/* Roaring fire pit */}
          <ellipse cx="122" cy="94" rx="22" ry="4" fill="#292524" />
          <path d="M104 94 Q112 58 122 72 Q132 52 140 94 Z" fill="#ea580c" />
          <path d="M111 94 Q122 66 133 94 Z" fill="#facc15" />
          <circle cx="116" cy="56" r="2" fill="#fb923c" />
          <circle cx="129" cy="48" r="1.6" fill="#fde047" />

          {/* Hovering hunter drone */}
          <g transform="translate(188, 52)">
            <line x1="-14" y1="-11" x2="14" y2="-11" stroke="var(--c-sub)" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="-15" y="-7" width="30" height="14" rx="6" fill="#1e293b" stroke="var(--c-error)" strokeWidth="1.6" />
            <circle cx="-6" cy="0" r="3.4" fill="var(--c-error)" />
            <circle cx="-7" cy="-1" r="1" fill="#ffffff" />
          </g>

          {/* Upgraded TypingZone Cyber-Runner leaping mid-air */}
          <g transform="translate(64, 62)">
            {/* Dual crimson scarf */}
            <path d="M-3 -14 Q-16 -20 -32 -12 L-28 -6 Q-14 -12 -3 -9 Z" fill="#ef4444" />
            <path d="M-3 -10 Q-14 -8 -25 -1 L-21 3 Q-12 -3 -3 -6 Z" fill="#b91c1c" />
            {/* Legs in mid-air leap */}
            <path d="M-2 2 L-11 12 L-5 19" stroke="#334155" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <path d="M2 2 L11 9 L14 17" stroke="var(--c-text)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <rect x="10" y="15" width="9" height="4" rx="1.5" fill="var(--c-accent)" />
            {/* Armored torso */}
            <rect x="-7" y="-14" width="14" height="17" rx="5" fill="#1e293b" stroke="var(--c-text)" strokeWidth="1.2" />
            <rect x="0" y="-11" width="4.5" height="11" rx="1.5" fill="var(--c-accent)" />
            {/* Helmet + angular visor */}
            <circle cx="2" cy="-21" r="7.5" fill="var(--c-text)" />
            <rect x="2" y="-24" width="7.5" height="4.5" rx="2" fill="#090d16" />
            <rect x="3.5" y="-23" width="5.5" height="2.6" rx="1.2" fill="var(--c-accent)" />
          </g>
        </svg>
      )}

      {/* 2. Viper — Tapered emerald-jade snake with dorsal diamonds & 3D shaded apple */}
      {gameId === 'neon-snake' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Subtle tile pattern */}
          <rect x="18" y="18" width="28" height="28" fill="var(--c-surface)" opacity="0.55" />
          <rect x="74" y="18" width="28" height="28" fill="var(--c-surface)" opacity="0.55" />
          <rect x="130" y="18" width="28" height="28" fill="var(--c-surface)" opacity="0.55" />
          <rect x="46" y="46" width="28" height="28" fill="var(--c-surface)" opacity="0.55" />
          <rect x="102" y="46" width="28" height="28" fill="var(--c-surface)" opacity="0.55" />
          <rect x="158" y="46" width="28" height="28" fill="var(--c-surface)" opacity="0.55" />

          {/* Ground shadow */}
          <path d="M28 84 Q60 36 98 68 T156 62" fill="none" stroke="rgba(0,0,0,0.34)" strokeWidth="18" strokeLinecap="round" transform="translate(0, 5)" />

          {/* Tapered viper body (dark forest contour + emerald body) */}
          <path d="M26 84 Q42 66 56 54" fill="none" stroke="#052e16" strokeWidth="11" strokeLinecap="round" />
          <path d="M56 54 Q78 36 100 66" fill="none" stroke="#052e16" strokeWidth="16" strokeLinecap="round" />
          <path d="M100 66 Q128 88 156 58" fill="none" stroke="#052e16" strokeWidth="19" strokeLinecap="round" />

          <path d="M26 84 Q42 66 56 54" fill="none" stroke="#10b981" strokeWidth="7.5" strokeLinecap="round" />
          <path d="M56 54 Q78 36 100 66" fill="none" stroke="#10b981" strokeWidth="12.5" strokeLinecap="round" />
          <path d="M100 66 Q128 88 156 58" fill="none" stroke="#10b981" strokeWidth="15.5" strokeLinecap="round" />

          {/* Dorsal diamond scales */}
          {[
            [62, 50, -32],
            [82, 50, 32],
            [102, 68, 36],
            [126, 74, -18],
            [144, 66, -34]
          ].map(([cx, cy, rot], idx) => (
            <g key={idx} transform={`translate(${cx},${cy}) rotate(${rot})`}>
              <polygon points="6,0 0,-4 -6,0 0,4" fill="#064e3b" />
              <polygon points="3,0 0,-2 -3,0 0,2" fill="#6ee7b7" />
            </g>
          ))}

          {/* Sculpted Viper Head + tongue + amber slit eyes */}
          <g transform="translate(160, 56) rotate(-14)">
            <path d="M14 0 L24 0 M24 0 L29 -4 M24 0 L29 4" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path d="M16 0 C12 -9 2 -13 -8 -10 Q-14 0 -8 10 C2 13 12 9 16 0 Z" fill="#059669" stroke="#052e16" strokeWidth="2" />
            <polygon points="5,0 -2,-4.5 -8,0 -2,4.5" fill="#064e3b" />
            <ellipse cx="4" cy="-5.8" rx="3.4" ry="2.2" fill="#fbbf24" />
            <ellipse cx="4.5" cy="-5.8" rx="0.9" ry="1.9" fill="#09090b" />
            <ellipse cx="4" cy="5.8" rx="3.4" ry="2.2" fill="#fbbf24" />
            <ellipse cx="4.5" cy="5.8" rx="0.9" ry="1.9" fill="#09090b" />
          </g>

          {/* 3D Shaded Apple */}
          <g transform="translate(204, 52)">
            <ellipse cx="0" cy="12" rx="10" ry="3.5" fill="rgba(0,0,0,0.3)" />
            <circle cx="0" cy="0" r="11" fill="#ef4444" />
            <circle cx="-3.5" cy="-3.5" r="4" fill="#fca5a5" opacity="0.65" />
            <path d="M0 -10 Q2 -16 5 -17" stroke="#78350f" strokeWidth="2" strokeLinecap="round" fill="none" />
            <ellipse cx="6" cy="-13" rx="5" ry="2.4" transform="rotate(-25 6 -13)" fill="#22c55e" />
          </g>
        </svg>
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
                  <rect x={bx + 2} y={row.y + 1.5} width="28" height="2.6" rx="1" fill={row.hi} opacity="0.65" />
                  {row.armor && c === 3 && (
                    <path d={`M${bx + 12} ${row.y} L${bx + 17} ${row.y + 6} L${bx + 14} ${row.y + 11}`} stroke="#090d16" strokeWidth="1.4" fill="none" />
                  )}
                </g>
              )
            })
          )}

          {/* Falling WIDE capsule */}
          <g transform="translate(174, 72)">
            <rect x="-16" y="-7" width="32" height="14" rx="7" fill="#0f172a" stroke="#10b981" strokeWidth="1.5" />
            <text x="0" y="3" textAnchor="middle" fill="#10b981" fontSize="7.5" fontFamily="monospace" fontWeight="700">
              WIDE
            </text>
          </g>

          {/* Plasma orb + comet trail */}
          <circle cx="88" cy="88" r="2.2" fill="var(--c-accent)" opacity="0.25" />
          <circle cx="96" cy="80" r="3" fill="var(--c-accent)" opacity="0.45" />
          <circle cx="105" cy="71" r="4" fill="var(--c-accent)" opacity="0.65" />
          <circle cx="114" cy="62" r="9" fill="var(--c-accent)" opacity="0.25" />
          <circle cx="114" cy="62" r="5" fill="#ffffff" stroke="var(--c-accent)" strokeWidth="1.8" />

          {/* Sculpted Hover Paddle Craft */}
          <g transform="translate(116, 100)">
            <rect x="-36" y="-5" width="72" height="11" rx="5.5" fill="#1e293b" stroke="#94a3b8" strokeWidth="1.2" />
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
            [24, 18, 1.3], [62, 34, 1], [108, 16, 1.5], [164, 22, 1.1],
            [212, 30, 1.4], [34, 96, 1.2], [148, 98, 1], [218, 92, 1.5]
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill="var(--c-text)" opacity="0.45" />
          ))}

          {/* Jagged Molten Asteroid 1 with fiery comet tail */}
          <g transform="translate(52, 34)">
            <polygon points="0,-10 -34,-26 0,10" fill="#f97316" opacity="0.28" />
            <polygon points="11,-2 7,-10 -3,-11 -11,-4 -9,7 2,11 10,6" fill="#475569" stroke="#f97316" strokeWidth="1.6" />
            <circle cx="-3" cy="-2" r="2.6" fill="#1e293b" />
          </g>

          {/* Jagged Molten Asteroid 2 */}
          <g transform="translate(184, 30)">
            <polygon points="0,-8 30,-20 0,8" fill="#ef4444" opacity="0.28" />
            <polygon points="9,-1 5,-9 -4,-8 -10,-1 -6,8 4,9 9,4" fill="#475569" stroke="#f97316" strokeWidth="1.5" />
            <circle cx="2" cy="1" r="2.2" fill="#1e293b" />
          </g>

          {/* Jagged Molten Asteroid 3 */}
          <g transform="translate(68, 92)">
            <polygon points="7,0 4,-7 -5,-6 -8,1 -4,7 4,6" fill="#334155" stroke="#ef4444" strokeWidth="1.4" />
          </g>

          {/* Sculpted Twin-Wing Interceptor Starfighter */}
          <g transform="translate(114, 62) rotate(-12)">
            {/* Dual engine plumes */}
            <polygon points="-11,-7 -26,-5 -11,-3" fill="var(--c-accent)" opacity="0.85" />
            <polygon points="-11,3 -26,5 -11,7" fill="var(--c-accent)" opacity="0.85" />
            {/* Swept wings */}
            <polygon points="8,0 -8,-16 -14,-13 -9,-4 -9,4 -14,13 -8,16" fill="#334155" stroke="var(--c-accent)" strokeWidth="1.2" />
            {/* Sleek hull */}
            <path d="M19 0 Q7 -6 -11 -5.5 L-13 0 L-11 5.5 Q7 6 19 0 Z" fill="#e2e8f0" />
            {/* Canopy */}
            <ellipse cx="4" cy="0" rx="5.5" ry="2.6" fill="#0f172a" />
            <ellipse cx="4.8" cy="-0.5" rx="3.4" ry="1.1" fill="var(--c-accent)" />
          </g>

          {/* Radiant Orbital Star Core */}
          <g transform="translate(186, 82)">
            <circle cx="0" cy="0" r="18" fill="var(--c-accent)" opacity="0.16" />
            <ellipse cx="0" cy="0" rx="15" ry="6.5" transform="rotate(24)" fill="none" stroke="var(--c-accent)" strokeWidth="1.2" opacity="0.7" />
            <ellipse cx="0" cy="0" rx="15" ry="6.5" transform="rotate(-24)" fill="none" stroke="var(--c-accent)" strokeWidth="1.2" opacity="0.7" />
            <polygon points="0,-9 2.8,-2.8 9,0 2.8,2.8 0,9 -2.8,2.8 -9,0 -2.8,-2.8" fill="var(--c-accent)" />
            <circle cx="0" cy="0" r="2.6" fill="#ffffff" />
          </g>
        </svg>
      )}

      {/* 5. Raindrop — Glossy teardrops with word tags above rippled water */}
      {gameId === 'raindrops' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Ambient rain streaks */}
          {[32, 74, 118, 168, 210].map((x, i) => (
            <line key={i} x1={x} y1={10 + i * 7} x2={x - 3} y2={24 + i * 7} stroke="var(--c-line)" strokeWidth="1.2" opacity="0.6" />
          ))}
          {/* Water pool */}
          <rect x="0" y="92" width="240" height="28" fill="var(--c-accent)" opacity="0.14" />
          <path d="M0 92 Q30 88 60 92 T120 92 T180 92 T240 92" fill="none" stroke="var(--c-accent)" strokeWidth="1.6" opacity="0.65" />
          <ellipse cx="86" cy="103" rx="26" ry="5" fill="none" stroke="var(--c-accent)" strokeWidth="1.2" opacity="0.55" />

          {/* Secondary raindrop */}
          <g transform="translate(72, 34)">
            <path d="M0 -18 C11 -4 11 11 0 11 C-11 11 -11 -4 0 -18 Z" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.3" />
            <rect x="-18" y="-5" width="36" height="15" rx="5" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1" />
            <text x="0" y="5" textAnchor="middle" fill="var(--c-sub)" fontSize="9" fontFamily="monospace" fontWeight="600">mist</text>
          </g>

          {/* Locked glowing raindrop */}
          <g transform="translate(154, 54)">
            <path d="M0 -22 C14 -4 14 14 0 14 C-14 14 -14 -4 0 -22 Z" fill="var(--c-accent-soft)" stroke="var(--c-accent)" strokeWidth="1.6" />
            <ellipse cx="-4" cy="-3" rx="2" ry="4.5" transform="rotate(-18 -4 -3)" fill="#ffffff" opacity="0.3" />
            <rect x="-22" y="-6" width="44" height="17" rx="5" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.5" />
            <text x="0" y="5.5" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fontWeight="700">
              <tspan fill="var(--c-accent)">ra</tspan>
              <tspan fill="var(--c-text)">in</tspan>
            </text>
          </g>
        </svg>
      )}

      {/* 6. Apex Racer — Sculpted top-down sports cars on 3-lane highway */}
      {gameId === 'street-racer' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* 3-lane highway */}
          <rect x="64" y="0" width="112" height="120" fill="var(--c-surface)" />
          <line x1="64" y1="0" x2="64" y2="120" stroke="var(--c-accent)" strokeWidth="2" opacity="0.55" />
          <line x1="176" y1="0" x2="176" y2="120" stroke="var(--c-accent)" strokeWidth="2" opacity="0.55" />
          <line x1="101" y1="0" x2="101" y2="120" stroke="var(--c-line)" strokeWidth="1.6" strokeDasharray="10 10" />
          <line x1="139" y1="0" x2="139" y2="120" stroke="var(--c-line)" strokeWidth="1.6" strokeDasharray="10 10" />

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
            <path d="M-9 -17 Q0 -21 9 -17 L11 -6 L11 14 Q11 18 7 18 L-7 18 Q-11 18 -11 14 L-11 -6 Z" fill="var(--c-accent)" />
            <rect x="-1.8" y="-18" width="3.6" height="35" fill="#ffffff" opacity="0.3" />
            <rect x="-7" y="-8" width="14" height="13" rx="3.5" fill="#0f172a" />
            <rect x="-10" y="14" width="20" height="3" fill="#18181b" />
            <rect x="-7" y="17" width="4" height="1.8" fill="#ef4444" />
            <rect x="3" y="17" width="4" height="1.8" fill="#ef4444" />
          </g>

          <text x="16" y="26" fill="var(--c-accent)" fontSize="14" fontFamily="monospace" fontWeight="700">1ST</text>
          <text x="16" y="40" fill="var(--c-sub)" fontSize="8.5" fontFamily="monospace">214 km/h</text>
        </svg>
      )}

      {/* 7. Shadow Strike — Moonlit torii dojo with two cyber-samurai clashing */}
      {gameId === 'cyber-duel' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Moon & Torii gate */}
          <circle cx="120" cy="54" r="32" fill="var(--c-accent)" opacity="0.12" />
          <circle cx="120" cy="54" r="22" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.2" />
          <rect x="74" y="34" width="92" height="5" rx="1" fill="var(--c-elevated)" />
          <rect x="82" y="44" width="76" height="3.5" fill="var(--c-elevated)" />
          <rect x="92" y="38" width="6" height="60" fill="var(--c-elevated)" />
          <rect x="142" y="38" width="6" height="60" fill="var(--c-elevated)" />

          {/* Dojo deck */}
          <rect x="0" y="96" width="240" height="24" fill="var(--c-surface)" />
          <line x1="0" y1="96" x2="240" y2="96" stroke="var(--c-accent)" strokeWidth="1.6" opacity="0.5" />

          {/* HP bars */}
          <rect x="14" y="12" width="68" height="5" rx="2.5" fill="var(--c-elevated)" />
          <rect x="14" y="12" width="54" height="5" rx="2.5" fill="var(--c-accent)" />
          <rect x="158" y="12" width="68" height="5" rx="2.5" fill="var(--c-elevated)" />
          <rect x="176" y="12" width="50" height="5" rx="2.5" fill="var(--c-error)" />

          {/* Player Cyber-Samurai (left) */}
          <g transform="translate(76, 94)">
            <path d="M-4 -42 Q-16 -44 -26 -38 L-23 -34 Q-14 -39 -4 -38 Z" fill="var(--c-accent)" />
            <rect x="-8" y="-34" width="16" height="20" rx="4" fill="#1e293b" stroke="var(--c-accent)" strokeWidth="1.2" />
            <line x1="-4" y1="-14" x2="-10" y2="0" stroke="#0f172a" strokeWidth="5.5" strokeLinecap="round" />
            <line x1="5" y1="-14" x2="12" y2="0" stroke="#1e293b" strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="0" cy="-42" r="7.5" fill="#1e293b" />
            <rect x="-7.5" y="-45" width="15" height="2.6" fill="var(--c-accent)" />
            <rect x="1" y="-42.5" width="6.5" height="2.5" rx="1" fill="var(--c-accent)" />
            {/* Energy blade */}
            <path d="M9 -24 L36 -38 L38 -34 L10 -20 Z" fill="var(--c-accent)" />
          </g>

          {/* Crescent clash arc */}
          <path d="M114 48 A 22 22 0 0 1 118 82" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />

          {/* Rival Cyber-Samurai (right) */}
          <g transform="translate(164, 94) scale(-1, 1)">
            <path d="M-4 -42 Q-16 -44 -26 -38 L-23 -34 Q-14 -39 -4 -38 Z" fill="var(--c-error)" />
            <rect x="-8" y="-34" width="16" height="20" rx="4" fill="#271722" stroke="var(--c-error)" strokeWidth="1.2" />
            <line x1="-4" y1="-14" x2="-10" y2="0" stroke="#1f121b" strokeWidth="5.5" strokeLinecap="round" />
            <line x1="5" y1="-14" x2="12" y2="0" stroke="#271722" strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="0" cy="-42" r="7.5" fill="#271722" />
            <rect x="-7.5" y="-45" width="15" height="2.6" fill="var(--c-error)" />
            <rect x="1" y="-42.5" width="6.5" height="2.5" rx="1" fill="var(--c-error)" />
            <path d="M9 -24 L34 -36 L36 -32 L10 -20 Z" fill="var(--c-error)" />
          </g>
        </svg>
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
              <rect key={`${wx}-${wy}`} x={wx} y={wy} width="4" height="5" fill="var(--c-accent)" opacity="0.3" />
            ))
          )}
          {/* Rooftop parapet */}
          <rect x="0" y="92" width="240" height="28" fill="var(--c-surface)" />
          <line x1="0" y1="92" x2="240" y2="92" stroke="var(--c-accent)" strokeWidth="2" opacity="0.75" />

          {/* Cyber-runner mid-air parkour vault */}
          <g transform="translate(78, 56) rotate(18)">
            <path d="M-4 -10 Q-16 -14 -28 -6 L-24 -1 Q-14 -8 -4 -5 Z" fill="#ef4444" />
            <rect x="-6" y="-12" width="13" height="16" rx="4.5" fill="#1e293b" stroke="var(--c-text)" strokeWidth="1.2" />
            <rect x="0" y="-9" width="4" height="10" rx="1.5" fill="var(--c-accent)" />
            <circle cx="2" cy="-19" r="6.8" fill="var(--c-text)" />
            <rect x="2" y="-21" width="6.5" height="3.2" rx="1.2" fill="var(--c-accent)" />
            <line x1="-2" y1="4" x2="-9" y2="14" stroke="#334155" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="3" y1="4" x2="11" y2="11" stroke="var(--c-text)" strokeWidth="4.5" strokeLinecap="round" />
          </g>

          {/* Rooftop HVAC obstacle + word badge */}
          <g transform="translate(164, 92)">
            <rect x="-15" y="-22" width="30" height="22" rx="4" fill="var(--c-elevated)" stroke="var(--c-error)" strokeWidth="1.5" />
            <rect x="-10" y="-16" width="20" height="3" fill="var(--c-line)" />
            <rect x="-10" y="-10" width="20" height="3" fill="var(--c-line)" />
            <rect x="-22" y="-42" width="44" height="16" rx="5" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.3" />
            <text x="0" y="-31" textAnchor="middle" fontSize="9" fontFamily="monospace" fontWeight="700">
              <tspan fill="var(--c-accent)">va</tspan>
              <tspan fill="var(--c-text)">ult</tspan>
            </text>
          </g>
        </svg>
      )}

      {/* 9. Skyscraper — Lattice crane lowering blueprint floor onto lit skyscraper */}
      {gameId === 'sky-tower' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Overhead crane girder */}
          <rect x="0" y="0" width="240" height="10" fill="var(--c-elevated)" />
          <rect x="108" y="6" width="24" height="7" rx="2" fill="var(--c-accent)" />
          <line x1="114" y1="13" x2="104" y2="30" stroke="var(--c-sub)" strokeWidth="1.5" />
          <line x1="126" y1="13" x2="136" y2="30" stroke="var(--c-sub)" strokeWidth="1.5" />

          {/* Suspended blueprint block */}
          <rect x="86" y="30" width="68" height="22" rx="5" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.6" />
          <text x="120" y="44" textAnchor="middle" fontSize="10" fontFamily="monospace" fontWeight="700">
            <tspan fill="var(--c-accent)">st</tspan>
            <tspan fill="var(--c-text)">eel</tspan>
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
                fill="var(--c-surface)"
                stroke={blk.active ? 'var(--c-accent)' : 'var(--c-line)'}
                strokeWidth="1.2"
              />
              {[-24, -8, 8, 24].map((ox) => (
                <rect key={ox} x={120 + ox - 3} y={blk.y + 4} width="6" height="5" fill="var(--c-accent)" opacity={blk.active ? 0.55 : 0.25} />
              ))}
            </g>
          ))}
        </svg>
      )}

      {/* 10. Dev Terminal — Live CLI console with cluster status */}
      {gameId === 'code-terminal' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <rect x="14" y="12" width="212" height="96" rx="10" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.2" />
          <circle cx="28" cy="24" r="3" fill="var(--c-error)" opacity="0.8" />
          <circle cx="38" cy="24" r="3" fill="var(--c-accent)" opacity="0.8" />
          <circle cx="48" cy="24" r="3" fill="#22c55e" opacity="0.8" />
          <text x="212" y="27" textAnchor="end" fill="var(--c-sub)" fontSize="8" fontFamily="monospace">cluster: 3/3</text>
          <line x1="14" y1="34" x2="226" y2="34" stroke="var(--c-line)" strokeWidth="1" />
          <text x="26" y="54" fill="var(--c-faint)" fontSize="9.5" fontFamily="monospace">$ git status --short</text>
          <rect x="24" y="64" width="192" height="26" rx="6" fill="var(--c-bg)" stroke="var(--c-accent)" strokeWidth="1.3" />
          <text x="34" y="80" fontSize="11" fontFamily="monospace" fontWeight="600">
            <tspan fill="var(--c-accent)">$ cargo </tspan>
            <tspan fill="var(--c-text)">test</tspan>
          </text>
        </svg>
      )}

      {/* 11. Wordfall — Descending words with altitude trails */}
      {gameId === 'falling-words' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <line x1="56" y1="0" x2="56" y2="20" stroke="var(--c-line)" strokeWidth="1.2" strokeDasharray="3 3" />
          <rect x="32" y="20" width="48" height="20" rx="6" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.2" />
          <text x="56" y="33" textAnchor="middle" fill="var(--c-sub)" fontSize="10" fontFamily="monospace">orbit</text>

          <line x1="158" y1="0" x2="158" y2="42" stroke="var(--c-accent)" strokeWidth="1.4" strokeDasharray="3 3" opacity="0.65" />
          <rect x="132" y="42" width="52" height="22" rx="6" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.6" />
          <text x="158" y="56" textAnchor="middle" fontSize="10.5" fontFamily="monospace" fontWeight="700">
            <tspan fill="var(--c-accent)">sp</tspan>
            <tspan fill="var(--c-text)">ark</tspan>
          </text>

          <rect x="66" y="70" width="48" height="20" rx="6" fill="var(--c-surface)" stroke="var(--c-error)" strokeWidth="1.3" />
          <text x="90" y="83" textAnchor="middle" fill="var(--c-error)" fontSize="10" fontFamily="monospace">drift</text>

          <rect x="0" y="102" width="240" height="18" fill="var(--c-error)" opacity="0.14" />
          <line x1="0" y1="102" x2="240" y2="102" stroke="var(--c-error)" strokeWidth="1.5" opacity="0.7" />
        </svg>
      )}

      {/* 12. Blitz — Active word with shrinking tempo fuse */}
      {gameId === 'speed-blitz' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <rect x="52" y="32" width="136" height="36" rx="10" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.4" />
          <text x="120" y="55" textAnchor="middle" fontSize="15" fontFamily="monospace" fontWeight="700" letterSpacing="1">
            <tspan fill="var(--c-accent)">vel</tspan>
            <tspan fill="var(--c-text)">o</tspan>
            <tspan fill="var(--c-sub)" opacity="0.65">city</tspan>
          </text>
          <line x1="115" y1="60" x2="125" y2="60" stroke="var(--c-accent)" strokeWidth="2" />
          <rect x="42" y="82" width="156" height="8" rx="4" fill="var(--c-elevated)" />
          <rect x="42" y="82" width="104" height="8" rx="4" fill="var(--c-accent)" />
        </svg>
      )}

      {/* 13. Flashback — Masked memory letter tiles */}
      {gameId === 'memory-flash' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {['f', 'l', '•', '•', 'h'].map((ch, idx) => {
            const x = 35 + idx * 35
            const filled = idx < 2
            const active = idx === 2
            return (
              <g key={idx}>
                <rect
                  x={x}
                  y="32"
                  width="30"
                  height="36"
                  rx="8"
                  fill={filled ? 'var(--c-accent-soft)' : 'var(--c-surface)'}
                  stroke={filled || active ? 'var(--c-accent)' : 'var(--c-line)'}
                  strokeWidth={active ? '1.8' : '1.2'}
                />
                <text
                  x={x + 15}
                  y="55"
                  textAnchor="middle"
                  fill={filled ? 'var(--c-accent)' : active ? 'var(--c-text)' : 'var(--c-faint)'}
                  fontSize="14"
                  fontFamily="monospace"
                  fontWeight="700"
                >
                  {ch}
                </text>
              </g>
            )
          })}
          <text x="120" y="90" textAnchor="middle" fill="var(--c-sub)" fontSize="9" fontFamily="sans-serif" letterSpacing="1.6">
            TYPE FROM MEMORY
          </text>
        </svg>
      )}

      {/* 14. Core Guard — Tactical radar & plasma turret firing laser at threat */}
      {gameId === 'core-defense' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <line x1="0" y1="60" x2="240" y2="60" stroke="var(--c-line)" strokeWidth="1" opacity="0.6" />
          <line x1="120" y1="0" x2="120" y2="120" stroke="var(--c-line)" strokeWidth="1" opacity="0.6" />
          <circle cx="120" cy="60" r="32" fill="none" stroke="var(--c-line)" strokeWidth="1" strokeDasharray="4 4" opacity="0.65" />
          <circle cx="120" cy="60" r="52" fill="none" stroke="var(--c-line)" strokeWidth="1" opacity="0.4" />

          {/* Active plasma laser firing north */}
          <line x1="120" y1="60" x2="120" y2="24" stroke="var(--c-accent)" strokeWidth="4" opacity="0.4" />
          <line x1="120" y1="60" x2="120" y2="24" stroke="#ffffff" strokeWidth="1.4" />

          {/* Central plasma turret core */}
          <circle cx="120" cy="60" r="16" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.8" />
          <rect x="117.5" y="42" width="5" height="12" rx="2" fill="var(--c-accent)" />
          <circle cx="120" cy="60" r="6" fill="var(--c-accent)" />

          {/* Threat pods */}
          <rect x="98" y="10" width="44" height="18" rx="5" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.5" />
          <text x="120" y="22" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fontWeight="700">
            <tspan fill="var(--c-accent)">n</tspan>
            <tspan fill="var(--c-text)">ova</tspan>
          </text>

          <rect x="18" y="51" width="46" height="18" rx="5" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.2" />
          <text x="41" y="63" textAnchor="middle" fill="var(--c-sub)" fontSize="9.5" fontFamily="monospace">pulse</text>

          <rect x="180" y="51" width="38" height="18" rx="5" fill="var(--c-surface)" stroke="var(--c-error)" strokeWidth="1.3" />
          <text x="199" y="63" textAnchor="middle" fill="var(--c-error)" fontSize="9.5" fontFamily="monospace">ion</text>
        </svg>
      )}

      {/* 15. Unscramble — Jumbled letter tiles & solved slots */}
      {gameId === 'anagram-burst' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {['R', 'T', 'A', 'S'].map((ch, idx) => (
            <g key={idx} transform={`translate(${54 + idx * 34}, 24)`}>
              <rect
                width="28"
                height="28"
                rx="6"
                fill="var(--c-surface)"
                stroke="var(--c-line)"
                strokeWidth="1.2"
                opacity={idx === 3 ? 0.4 : 1}
              />
              <text x="14" y="18.5" textAnchor="middle" fill={idx === 3 ? 'var(--c-faint)' : 'var(--c-text)'} fontSize="12" fontFamily="monospace" fontWeight="700">
                {ch}
              </text>
            </g>
          ))}
          {['s', '_', '_', '_'].map((ch, idx) => (
            <g key={idx} transform={`translate(${54 + idx * 34}, 66)`}>
              <rect
                width="28"
                height="28"
                rx="6"
                fill={idx === 0 ? 'var(--c-accent-soft)' : 'var(--c-bg)'}
                stroke={idx <= 1 ? 'var(--c-accent)' : 'var(--c-line)'}
                strokeWidth="1.4"
              />
              <text x="14" y="18.5" textAnchor="middle" fill={idx === 0 ? 'var(--c-accent)' : 'var(--c-sub)'} fontSize="12" fontFamily="monospace" fontWeight="700">
                {ch}
              </text>
            </g>
          ))}
        </svg>
      )}

      {/* 16. Linkup — Chained bridge words */}
      {gameId === 'word-chain' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <rect x="14" y="44" width="54" height="30" rx="8" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.2" />
          <text x="41" y="63" textAnchor="middle" fontSize="12" fontFamily="monospace" fontWeight="600">
            <tspan fill="var(--c-sub)">cod</tspan>
            <tspan fill="var(--c-accent)">e</tspan>
          </text>
          <text x="79" y="63" textAnchor="middle" fill="var(--c-faint)" fontSize="12">→</text>
          <rect x="90" y="42" width="60" height="34" rx="8" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.6" />
          <text x="120" y="63" textAnchor="middle" fontSize="13" fontFamily="monospace" fontWeight="700">
            <tspan fill="var(--c-accent)">e</tspan>
            <tspan fill="var(--c-text)">ch</tspan>
            <tspan fill="var(--c-accent)">o</tspan>
          </text>
          <text x="161" y="63" textAnchor="middle" fill="var(--c-faint)" fontSize="12">→</text>
          <rect x="172" y="44" width="54" height="30" rx="8" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.2" />
          <text x="199" y="63" textAnchor="middle" fontSize="12" fontFamily="monospace" fontWeight="600">
            <tspan fill="var(--c-accent)">o</tspan>
            <tspan fill="var(--c-sub)">rbit</tspan>
          </text>
        </svg>
      )}

      {/* 17. Lane Rush — 3 horizontal speed tracks */}
      {gameId === 'track-runner' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <line x1="34" y1="12" x2="34" y2="108" stroke="var(--c-error)" strokeWidth="2.2" opacity="0.75" />
          {[
            { y: 20, x: 138, word: 'dash', locked: false },
            { y: 49, x: 74, word: 'bolt', locked: true },
            { y: 78, x: 162, word: 'rush', locked: false }
          ].map((lane, idx) => (
            <g key={idx}>
              <rect x="20" y={lane.y} width="204" height="22" rx="7" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1" opacity="0.75" />
              <rect
                x={lane.x}
                y={lane.y + 3}
                width="46"
                height="16"
                rx="5"
                fill="var(--c-bg)"
                stroke={lane.locked ? 'var(--c-accent)' : 'var(--c-line)'}
                strokeWidth={lane.locked ? '1.5' : '1.1'}
              />
              <text x={lane.x + 23} y={lane.y + 14} textAnchor="middle" fontSize="9.5" fontFamily="monospace" fontWeight="700">
                {lane.locked ? (
                  <>
                    <tspan fill="var(--c-accent)">bo</tspan>
                    <tspan fill="var(--c-text)">lt</tspan>
                  </>
                ) : (
                  <tspan fill="var(--c-sub)">{lane.word}</tspan>
                )}
              </text>
            </g>
          ))}
        </svg>
      )}

      {/* 18. Boss Fight — Horned Mecha-Titan silhouette + HP & strike word */}
      {gameId === 'boss-raid' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          {/* Boss Titan portrait on left */}
          <g transform="translate(24, 14) scale(0.75)">
            <path d="M14 78 L22 46 L34 38 L62 38 L74 46 L82 78 Z" fill="#1e293b" stroke="var(--c-line)" strokeWidth="2" />
            <path d="M28 32 L36 14 L48 22 L60 14 L68 32 L64 56 L48 64 L32 56 Z" fill="#0f172a" stroke="var(--c-error)" strokeWidth="2.2" />
            <polygon points="34,37 45,41 36,44" fill="var(--c-error)" />
            <polygon points="62,37 51,41 60,44" fill="var(--c-error)" />
            <polygon points="48,64 55,72 48,80 41,72" fill="var(--c-accent)" />
          </g>

          {/* Boss HP + Charge Bars + Strike Word */}
          <text x="108" y="28" fill="var(--c-text)" fontSize="10" fontFamily="sans-serif" fontWeight="700">Iron Sentinel</text>
          <rect x="108" y="36" width="108" height="7" rx="3.5" fill="var(--c-elevated)" />
          <rect x="108" y="36" width="68" height="7" rx="3.5" fill="var(--c-accent)" />
          <rect x="108" y="48" width="108" height="4.5" rx="2.2" fill="var(--c-elevated)" />
          <rect x="108" y="48" width="52" height="4.5" rx="2.2" fill="var(--c-error)" />

          <rect x="108" y="66" width="108" height="28" rx="8" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.5" />
          <text x="162" y="84" textAnchor="middle" fontSize="13" fontFamily="monospace" fontWeight="700">
            <tspan fill="var(--c-accent)">str</tspan>
            <tspan fill="var(--c-text)">ike</tspan>
          </text>
        </svg>
      )}

      {/* 19. Mirror — Mirrored reflection chamber */}
      {gameId === 'mirror-mind' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <line x1="120" y1="14" x2="120" y2="106" stroke="var(--c-accent)" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.5" />
          <rect x="52" y="34" width="136" height="34" rx="9" fill="var(--c-surface)" stroke="var(--c-line)" strokeWidth="1.4" />
          <text x="120" y="56" textAnchor="middle" fontSize="15" fontFamily="monospace" fontWeight="700" letterSpacing="4">
            <tspan fill="var(--c-sub)">suc</tspan>
            <tspan fill="var(--c-text)">o</tspan>
            <tspan fill="var(--c-accent)">f</tspan>
          </text>
          <text x="120" y="88" textAnchor="middle" fill="var(--c-faint)" fontSize="9" fontFamily="monospace" letterSpacing="1.6">
            RIGHT → LEFT · FOCUS
          </text>
        </svg>
      )}

      {/* 20. Beat Pulse — Expanding rhythmic cadence rings */}
      {gameId === 'pulse-cadence' && (
        <svg viewBox="0 0 240 120" className="relative h-full w-full" aria-hidden="true">
          <circle cx="120" cy="60" r="46" fill="none" stroke="var(--c-accent)" strokeWidth="2.2" opacity="0.7" />
          <circle cx="120" cy="60" r="32" fill="none" stroke="var(--c-line)" strokeWidth="1.4" opacity="0.7" />
          <circle cx="120" cy="60" r="20" fill="var(--c-accent-soft)" />
          <rect x="90" y="46" width="60" height="28" rx="8" fill="var(--c-surface)" stroke="var(--c-accent)" strokeWidth="1.5" />
          <text x="120" y="64" textAnchor="middle" fontSize="13" fontFamily="monospace" fontWeight="700">
            <tspan fill="var(--c-accent)">be</tspan>
            <tspan fill="var(--c-text)">at</tspan>
          </text>
        </svg>
      )}
    </div>
  )
}
