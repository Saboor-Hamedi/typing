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
    title: 'Cyber Siege',
    tagline: 'Defend a live global server radar with real DevOps CLI commands',
    description:
      'Command a live global server defense topology map while executing real Git, Docker, Kubernetes, SQL, and Linux production commands to block DDoS packets and resolve P1 incidents.',
    rules: [
      'Filter by All DevOps, Git, Docker & K8s, SQL, or Node & Shell tracks.',
      'Each keystroke fires counter-firewall pulses across the global node radar.',
      'Resolve amber P1 Incident Hotfixes before breach to restore +1 shield.'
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
    title: 'Zombie Outbreak',
    tagline: 'Hold the rain-slicked intersection against an endless undead horde',
    description:
      'Top-down tactical survival shooter set on a moonlit rainy street. Aim your 360° flashlight and gun down Walkers, Sprinters, Armored Brutes, and Golden Frag Grenadiers.',
    rules: [
      'Type any zombie’s first letter to aim and unleash tracer rounds with knockback.',
      'Build a 6× combo to unlock Incendiary Rounds; eliminate Golden Grenadiers for an explosion & +1 shield.',
      'Stop the horde before they breach your survivor perimeter.'
    ],
    accentBadge: 'Shooter'
  },
  {
    id: 'memory-flash',
    title: 'Vault Heist',
    tagline: 'Crack rotating bank vaults and dodge sweeping security lasers',
    description:
      'High-stakes stealth bank heist. Memorize holographic vault passcodes, retract locking bolts blind from memory, and haul out gold bars and diamonds without tripping the alarm.',
    rules: [
      'Memorize the holographic passcode before stealth shroud engages.',
      'Press Space for a quick Thermal Scanner Peek; cracking 5 vaults cleanly restores +1 shield.',
      'Crack every vault before the alarm laser sweep triggers a breach.'
    ],
    accentBadge: 'Stealth'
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
    title: 'Aegis Fleet',
    tagline: 'Command a battleship to sink warships & intercept sea-skimming missiles',
    description:
      'Advanced twilight naval warfare. Fire arcing deck artillery shells at Torpedo Boats, Missile Destroyers, and 2-Stage Armored Dreadnoughts, intercept airborne anti-ship missiles, and charge Spacebar Broadside Barrages.',
    rules: [
      'Type any warship or incoming anti-ship missile to fire naval shells & destroy each letter.',
      'Armored Dreadnoughts require 2 words to crack their hull plating and sink.',
      'Chain 5 clean kills to charge Spacebar Broadside Barrage; escort Gold Repair Tugs for +1 shield.'
    ],
    accentBadge: 'Naval'
  },
  {
    id: 'word-chain',
    title: 'Sky Hopper',
    tagline: 'Leap across sunlit floating sky-islands by chaining bridge letters',
    description:
      'Sprint and leap across floating cloud-sea islands. Each island’s final letter sparks a golden wind bridge to the next island’s starting letter—clear the word before the rock crumbles.',
    rules: [
      'Type each floating island’s word to sprint across and leap to the next island.',
      'Every new island begins with the last letter of the island you just leaped from.',
      'Reach every 10th Golden Sky Sanctuary island to restore +1 shield.'
    ],
    accentBadge: 'Adventure'
  },
  {
    id: 'track-runner',
    title: 'Lane Rush',
    tagline: 'Fire kinetic rounds across 3 armored express bridge lanes',
    description:
      'Armored rail-drones surge down 3 parallel twilight bridge tracks. Glide your twin-barrel turret into position and fire real bullets that destroy one letter per shot.',
    rules: [
      'Type any target’s starting letter to slide your twin-barrel turret onto that lane.',
      'Every keystroke fires a physical kinetic round that destroys one letter with knockback.',
      'Hit 6× combo for Twin AP Rounds; golden barriers restore +1 shield.'
    ],
    accentBadge: 'Shooter'
  },
  {
    id: 'boss-raid',
    title: 'Dungeon Quest',
    tagline: 'Slay fantasy dungeon monsters with sword combos & Fireball spells',
    description:
      'Torchlit medieval dungeon RPG. Battle Goblin Raiders, Bone Warlords, Obsidian Minotaurs, and Crimson Dragons as you upgrade blades, parry heavy swings, and unleash Fireball Ultimates.',
    rules: [
      'Type battle words to swing your knight’s blade and build Mana for 2× Fireballs.',
      'Finish words during the red 70% enemy charge window to trigger a 1.6× Shield Parry.',
      'Defeating each monster drops gold loot, upgrades your blade, and restores +1 shield.'
    ],
    accentBadge: 'RPG'
  },
  {
    id: 'mirror-mind',
    title: 'Sniper Watch',
    tagline: 'Intercept hostile drones, jets & gunships across a dusk coastal harbor',
    description:
      'Defend a twilight cliffside fortress airspace with a heavy marksman rifle. Track crossing aircraft, fire real high-caliber rounds to destroy each letter, and secure Gold Supply Choppers.',
    rules: [
      'Type any aircraft’s starting letter to snap the ballistic crosshair onto target.',
      'Each keystroke fires a real high-caliber bullet that destroys one letter cleanly.',
      'Chain 5 clean kills for Deadeye AP Rounds; Gold Supply Choppers restore +1 shield.'
    ],
    accentBadge: 'Shooter'
  },
  {
    id: 'pulse-cadence',
    title: 'Neon Stage',
    tagline: 'Ride a live 3D concert rhythm highway & erupt stage pyrotechnics',
    description:
      'Take center stage beneath sweeping spotlights and twin bouncing equalizer towers. Type lyrics down a scrolling synthwave highway and land final letters on the Hit Bar for PERFECT pyrotechnics.',
    rules: [
      'Follow the live BPM metronome and glowing beat bars racing toward the Hit Bar.',
      'Finish the final letter as the beat bar crosses the Hit Bar for PERFECT (+35) or GREAT (+18).',
      'Chain 5 on-beat clears in a row to restore +1 shield.'
    ],
    accentBadge: 'Rhythm'
  }
]

export function getGameMeta(id: GameId): GameMeta {
  return GAMES.find((game) => game.id === id) ?? GAMES[0]
}
