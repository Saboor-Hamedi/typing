/**
 * Central metadata registry for all 10 endless offline typing games.
 * Each game lives in its own folder under `src/components/games/<id>/`.
 */

import type { GameId, GameMeta } from '../../engine'

export const GAMES: GameMeta[] = [
  {
    id: 'raindrops',
    title: 'Raindrop Typing',
    tagline: 'Burst animated raindrops before they hit the pool',
    description:
      'Glowing raindrops descend through an animated rainstorm toward a shimmering water pool. Type to burst drops into splash ripples.',
    rules: [
      'Type any raindrop’s starting letter to lock onto the lowest threat.',
      'Completing a word shatters the drop into animated splash droplets.',
      'Drops hitting the water send shockwave ripples and cost a life.'
    ],
    accentBadge: 'Animated'
  },
  {
    id: 'street-racer',
    title: 'Turbo Racer',
    tagline: 'Type clean short lines at a smooth, steady pace',
    description:
      'Glide down a 3-lane highway typing clean short phrases. Maintain a smooth, consistent rhythm to overtake rival sports cars.',
    rules: [
      'Type clean short phrases to keep your car gliding at a steady pace.',
      'Smooth, consistent typing overtakes rival cars without sudden jumps.',
      'Letting the line timer run out costs a life.'
    ],
    accentBadge: 'Racing'
  },
  {
    id: 'cyber-duel',
    title: 'Shadow Duel',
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
    title: 'Rooftop Parkour',
    tagline: 'Sprint and vault across neon city rooftops',
    description:
      'Run endlessly across a parallax city skyline. Clear each approaching obstacle word to launch smooth vaults with landing dust.',
    rules: [
      'Your runner sprints continuously as city speed escalates.',
      'Type the next obstacle’s word before impact to leap cleanly over it.',
      'Colliding with an uncleared obstacle costs a life.'
    ],
    accentBadge: 'Parkour'
  },
  {
    id: 'sky-tower',
    title: 'Sky Tower',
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
    title: 'Terminal Breacher',
    tagline: 'Execute real developer CLI commands at speed',
    description:
      'Type clean Git, SQL, Rust, and Node command lines inside a live terminal to bring cluster nodes online across endless waves.',
    rules: [
      'Type real short developer commands including spaces and flags.',
      'Completed commands log to the console and power up cluster nodes.',
      'Letting a command time out costs a life.'
    ],
    accentBadge: 'Dev CLI'
  },
  {
    id: 'falling-words',
    title: 'Falling Words',
    tagline: 'Intercept descending words before impact',
    description:
      'Words drop from above in escalating waves. Type the first letter to lock on, then finish the word before it hits the floor.',
    rules: [
      'Type any word’s starting letter to lock onto it.',
      'Higher intercepts earn altitude bonuses multiplied by your combo.',
      'Any word reaching the floor costs a life — survive endless waves.'
    ],
    accentBadge: 'Arcade'
  },
  {
    id: 'speed-blitz',
    title: 'Speed Blitz',
    tagline: 'Outrun a shrinking per-word fuse',
    description:
      'One word at a time against a rapidly draining fuse. Faster clears award speed bonuses and ramp the pace higher.',
    rules: [
      'Type the active word cleanly before the fuse empties.',
      'Faster clears earn bonus points multiplied by your combo.',
      'Letting the fuse burn out costs a life and resets your streak.'
    ],
    accentBadge: 'Tempo'
  },
  {
    id: 'memory-flash',
    title: 'Memory Flash',
    tagline: 'Read in a flash, type from memory',
    description:
      'Each word flashes on screen briefly before vanishing into masked tiles. Trust your eyes and touch-type it back.',
    rules: [
      'Study the word while it is visible — you can start typing right away.',
      'Completing masked words from memory awards a +30 recall bonus.',
      'A wrong key triggers a quick peek and costs a life.'
    ],
    accentBadge: 'Recall'
  },
  {
    id: 'core-defense',
    title: 'Core Defense',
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
    title: 'Anagram Burst',
    tagline: 'Unscramble jumbled words against the clock',
    description:
      'A scrambled set of letters appears with a live countdown. Deduce and type the real word — hints reveal letters as you progress.',
    rules: [
      'Read the scrambled tiles and type the unscrambled English word.',
      'Every correct letter locks into place and dims its scrambled tile.',
      'Solving early earns a deduction bonus; timeout costs a life.'
    ],
    accentBadge: 'Puzzle'
  },
  {
    id: 'word-chain',
    title: 'Word Chain',
    tagline: 'Link endless words letter-to-letter',
    description:
      'Every new word begins with the last letter of the word you just cleared. Maintain flow as the chain timer accelerates.',
    rules: [
      'Notice the highlighted bridge letter connecting each word to the next.',
      'Clear words before the chain timer runs out to keep the link alive.',
      'Longer chains push your multiplier up to 5×.'
    ],
    accentBadge: 'Flow'
  },
  {
    id: 'track-runner',
    title: 'Track Runner',
    tagline: 'Clear incoming obstacles across 3 speed lanes',
    description:
      'Word barriers race across 3 horizontal tracks from right to left. Clear the closest lane threats before they cross your finish line.',
    rules: [
      'Words surge down 3 parallel speed tracks toward the left barrier.',
      'Type any barrier’s starting letter to lock onto the nearest threat.',
      'Each barrier that crosses the barrier line costs a life.'
    ],
    accentBadge: 'Runner'
  },
  {
    id: 'boss-raid',
    title: 'Boss Raid',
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
    title: 'Mirror Mind',
    tagline: 'Decode mirrored reflections at speed',
    description:
      'Words appear reversed in a mirror chamber. Read right-to-left and type the true word forward before the reflection fades.',
    rules: [
      'Read the mirrored word from right to left and type it normally.',
      'Matched letters flip upright and illuminate in your accent color.',
      'Letting the reflection expire costs a life.'
    ],
    accentBadge: 'Reflex'
  },
  {
    id: 'pulse-cadence',
    title: 'Pulse Cadence',
    tagline: 'Finish words in sync with the beat ring',
    description:
      'A rhythmic pulse ring expands and contracts around the stage. Clear words inside the sweet-spot beat window for Perfect bonuses.',
    rules: [
      'Type continuously while tracking the pulsing cadence ring.',
      'Finish a word while the ring glows in the beat zone for +35 Perfect bonus.',
      'Letting the word timeout expire breaks your rhythm and costs a life.'
    ],
    accentBadge: 'Rhythm'
  }
]

export function getGameMeta(id: GameId): GameMeta {
  return GAMES.find((game) => game.id === id) ?? GAMES[0]
}
