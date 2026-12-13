/**
 * Central metadata registry for all 20 endless offline typing games.
 * Each game lives in its own folder under `src/components/games/<id>/`.
 */

import type { GameId, GameMeta } from '../../engine'

export const GAMES: GameMeta[] = [
  {
    id: 'flame-jumper',
    title: 'Fire Leap',
    tagline: 'Jump and double-jump over fire, spikes & drones',
    description:
      'High-speed side-scrolling hazard jumper. Leap over roaring fire pits, rolling fireballs, and spikes, or duck beneath flying drones.',
    rules: [
      'Press Space, ↑, or W to jump (tap twice mid-air for a double-jump).',
      'Press ↓ or S to duck under aerial drones or fast-fall.',
      'Every hazard cleared builds your combo multiplier.'
    ],
    accentBadge: 'Action'
  },
  {
    id: 'neon-snake',
    title: 'Viper',
    tagline: 'Slither, grow, and hunt glowing fruit',
    description:
      'Guide a smooth, slithering viper across the arena with Arrow Keys or WASD. Eat shaded apples and golden bonus orbs to grow longer.',
    rules: [
      'Use Arrow Keys or WASD to steer smoothly across the arena.',
      'Eat apples to grow and catch timed golden bonus orbs for +45.',
      'You have 3 shield lives before game over.'
    ],
    accentBadge: 'Arcade'
  },
  {
    id: 'brick-breaker',
    title: 'Brickstorm',
    tagline: 'Pilot a hover-paddle to shatter armored crystal bricks',
    description:
      'Sci-fi Arkanoid brick breaker controlled with ← / →, A / D, or your mouse. Angle plasma shots to fracture armored waves and catch multi-ball & wide capsules.',
    rules: [
      'Move your hover-paddle with ← / →, A / D, or mouse cursor.',
      'Catch falling WIDE, ×2 BALL, and +50 capsules to dominate waves.',
      'Clear every brick to trigger the next armored wave.'
    ],
    accentBadge: 'Arcade'
  },
  {
    id: 'dodge-storm',
    title: 'Nova Dodge',
    tagline: '360° starfighter survival & Star Core hunter',
    description:
      'Pilot a twin-wing interceptor through rotating molten asteroids in 360° using WASD/Arrows and Spacebar hyper-dash while hunting orbital Star Cores.',
    rules: [
      'Steer freely in 360° with Arrow Keys or WASD and press Space to hyper-dash.',
      'Capture orbital Star Cores to unleash meteor-repelling plasma shockwaves.',
      'Avoid molten asteroids — 3 hull hits end the run.'
    ],
    accentBadge: 'Survival'
  },
  {
    id: 'raindrops',
    title: 'Raindrop',
    tagline: 'Evaporate monsoon raindrops before the basin floods',
    description:
      'Storm clouds sweep overhead while volumetric glass raindrops descend toward a rising flood basin. Type to evaporate drops into mist before water hits the flood line.',
    rules: [
      'Type any raindrop’s starting letter to lock onto the lowest threat.',
      'Completing a word vaporizes the drop into mist and earns high-intercept bonuses.',
      'Missed drops splash into the basin and visibly raise the flood level.'
    ],
    accentBadge: 'Animated'
  },
  {
    id: 'street-racer',
    title: 'Apex Racer',
    tagline: 'Trigger nitro boosts, shift 6 gears & overtake rivals',
    description:
      'Realistic overhead GT highway racer with FIA curbs, live RPM tachometer, headlight beams, and nitro surges on every clean phrase.',
    rules: [
      'Type clean phrases or active Training Pack words to fire Nitro Boost.',
      'Climb through 6 gears and overtake APEX, VOLT, and NOVA for 1st place.',
      'Letting the pace gauge expire costs a life.'
    ],
    accentBadge: 'Racing'
  },
  {
    id: 'cyber-duel',
    title: 'Shadow Strike',
    tagline: '1v1 animated martial-arts typing arena',
    description:
      'Clash against escalating dojo rivals with animated punches, flying kicks, and split-second parry counters.',
    rules: [
      'Type attack words to lunge forward and deal combo damage.',
      'When a red INCOMING STRIKE appears, type it fast to parry & counter!',
      'Knock out rivals to advance through endless tougher rounds.'
    ],
    accentBadge: 'Fighting'
  },
  {
    id: 'rooftop-runner',
    title: 'Skyline Parkour',
    tagline: 'Vault rooftop hazards and building chasms at full sprint',
    description:
      'Sprint endlessly across a parallax city skyline with rooftop water towers and building gaps. Clear each hazard early to arm a timed athletic vault cleanly over the edge.',
    rules: [
      'Type the next obstacle or gap word to arm your parkour vault.',
      'Clearing a word early primes VAULT READY and launches cleanly at takeoff range.',
      'Press ↓ mid-air to fast-fall; colliding with an uncleared hazard costs a life.'
    ],
    accentBadge: 'Parkour'
  },
  {
    id: 'sky-tower',
    title: 'Skyscraper',
    tagline: 'Stack an endless skyscraper with a swaying crane',
    description:
      'A swaying crane lowers glowing steel floors above your tower. Type each blueprint word to weld the floor and climb into the clouds.',
    rules: [
      'Type the suspended blueprint word before the crane fuse runs out.',
      'Each completed floor welds with spark bursts and raises your altitude.',
      'Missing the drop window shatters the floor and costs a life.'
    ],
    accentBadge: 'Builder'
  },
  {
    id: 'code-terminal',
    title: 'Dev Terminal',
    tagline: 'Learn real Git, Docker, SQL & Linux production commands',
    description:
      'Interactive DevOps simulator teaching real engineering commands with plain-English explanations, realistic stdout logs, and live cluster recovery.',
    rules: [
      'Filter by All DevOps, Git, Docker & K8s, SQL, or Node & Shell tracks.',
      'Read the live explanation banner to build real CLI muscle memory.',
      'Execute commands before timeout to bring cluster nodes online.'
    ],
    accentBadge: 'Dev CLI'
  },
  {
    id: 'falling-words',
    title: 'Wordfall',
    tagline: 'Lock the railgun turret to intercept burning meteors',
    description:
      'Atmospheric meteors streak toward your planetary energy shield dome. Type to aim the twin-barrel defense turret, fire laser bolts on every keystroke, and detonate meteors mid-air.',
    rules: [
      'Type any meteor’s starting letter to lock the ground defense railgun.',
      'Every keystroke fires tracer bolts; high-altitude intercepts earn bonus points.',
      'Any meteor slamming into the planetary shield dome costs a life.'
    ],
    accentBadge: 'Arcade'
  },
  {
    id: 'speed-blitz',
    title: 'Blitz',
    tagline: 'Disarm each word before the sparking fuse hits the core',
    description:
      'A live sparking braided fuse burns toward the detonator. Disarm words rapidly to track split times and burst WPM while reading ahead in the 2-word conveyor queue.',
    rules: [
      'Type the active word cleanly before the sparking ember reaches the detonator.',
      'Read ahead in the 2-word queue to chain fast splits and speed bonuses.',
      'Letting the fuse burn out costs a life and resets your streak.'
    ],
    accentBadge: 'Tempo'
  },
  {
    id: 'memory-flash',
    title: 'Flashback',
    tagline: 'Memorize mechanical split-flap flashes and type blind',
    description:
      'Words flash inside a mechanical split-flap shutter board before snapping closed. Recall words blind for a Pure Recall Streak, or tap Space for a tactical flash peek.',
    rules: [
      'Study the word during the exposure window before the shutters snap shut.',
      'Completing masked words without peeking awards +30 and builds a Pure Recall Streak.',
      'Press Space for a quick 0.45s peek (no life lost); wrong keys cost a life.'
    ],
    accentBadge: 'Recall'
  },
  {
    id: 'core-defense',
    title: 'Core Guard',
    tagline: 'Defend the central core from 4 directions',
    description:
      'Words converge inward from North, South, East, and West toward your reactor core. Lock onto the closest threat first.',
    rules: [
      'Words spawn on all 4 axes and advance toward the center core.',
      'Type any threat’s first letter to lock on and vaporize it.',
      'If a word breaches the core, you lose a shield life.'
    ],
    accentBadge: 'Defense'
  },
  {
    id: 'anagram-burst',
    title: 'Unscramble',
    tagline: 'Unscramble physical letter tiles against the clock',
    description:
      'Bevelled letter tiles sit in a tactile tray with a live countdown. Deduce the word to drop tiles into answer slots, or press Space anytime to reshuffle remaining letters.',
    rules: [
      'Type the unscrambled word to pull matching tiles down into solved slots.',
      'Press Space anytime to reshuffle the remaining letter tiles without penalty.',
      'Solving before 35% time earns a no-hint streak bonus; timeout costs a life.'
    ],
    accentBadge: 'Puzzle'
  },
  {
    id: 'word-chain',
    title: 'Linkup',
    tagline: 'Forge a continuous letter-to-letter word chain',
    description:
      'Every new word snaps onto the last letter of the word you just cleared. Watch your connected trail grow while each unbroken link scales your bonus.',
    rules: [
      'Watch the glowing bridge sockets linking each word’s ending to the next start.',
      'Clear words before the link timer expires to keep your chain unbroken.',
      'Longer chains scale your per-word link bonus up to +45.'
    ],
    accentBadge: 'Flow'
  },
  {
    id: 'track-runner',
    title: 'Lane Rush',
    tagline: 'Slide a railgun sled across 3 high-speed Maglev lanes',
    description:
      'Armored word barriers surge down 3 parallel express tracks. Lock onto any lane to glide your kinetic sled into position, knocking barriers back with every blast.',
    rules: [
      'Type any barrier’s starting letter to slide your sled onto that lane.',
      'Every hit fires a kinetic rail shot that pushes the barrier back slightly.',
      'Any barrier breaching the left energy gate costs a life.'
    ],
    accentBadge: 'Runner'
  },
  {
    id: 'boss-raid',
    title: 'Boss Fight',
    tagline: 'Shatter endless bosses with typing combos',
    description:
      'Face escalating typing bosses with heavy HP pools. Every cleared word strikes the boss, while combos trigger critical damage.',
    rules: [
      'Type words rapidly to deal damage before the boss attack bar fills.',
      'High combos deal bonus critical damage and stagger the boss charge.',
      'Defeating a boss restores 1 life and summons a stronger challenger.'
    ],
    accentBadge: 'Combat'
  },
  {
    id: 'mirror-mind',
    title: 'Mirror',
    tagline: 'Decode frosted-glass mirror reflections at speed',
    description:
      'Words appear reversed inside a frosted optical glass chamber above a reflection axis. Read right-to-left and decode forward into the illuminated output rail.',
    rules: [
      'Read the mirrored reflection right-to-left and type the normal word forward.',
      'Each decoded letter locks into the forward rail below the reflection axis.',
      'Letting the optical lock expire costs a life.'
    ],
    accentBadge: 'Reflex'
  },
  {
    id: 'pulse-cadence',
    title: 'Beat Pulse',
    tagline: 'Sync final keystrokes to the live BPM equalizer ring',
    description:
      'A 24-bar radial equalizer and expanding pulse wave lock to escalating BPM. Land the final letter on the outer sweet-spot ring for Perfect (+35) and Great (+18) timing streaks.',
    rules: [
      'Type smoothly while tracking the expanding pulse wave against the outer ring.',
      'Complete the final letter in the sweet spot for PERFECT (+35) or GREAT (+18).',
      'Letting the word window expire breaks your beat streak and costs a life.'
    ],
    accentBadge: 'Rhythm'
  }
]

export function getGameMeta(id: GameId): GameMeta {
  return GAMES.find((game) => game.id === id) ?? GAMES[0]
}
