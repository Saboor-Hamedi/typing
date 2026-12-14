import type { ComputerStyle, KeyboardStyle } from '../types'

export interface ComputerPreset {
  id: ComputerStyle
  name: string
  subtitle: string
  modelTag: string
  screenLabel: string
  promptPrefix: string
  defaultKeyboard: KeyboardStyle
  swatches: [string, string, string]
}

export interface KeyboardPreset {
  id: KeyboardStyle
  name: string
  subtitle: string
  tag: string
  swatches: [string, string, string]
}

export const COMPUTER_PRESETS: ComputerPreset[] = [
  {
    id: 'crt-84',
    name: 'TZ-84 Studio',
    subtitle: 'Tower & curved phosphor CRT',
    modelTag: 'TYPEZ · CRT-84',
    screenLabel: 'CRT-84',
    promptPrefix: 'C:\\TYPEZ>',
    defaultKeyboard: 'phosphor-mech',
    swatches: ['#252a33', '#0e241a', '#6df2a7']
  },
  {
    id: 'beige-95',
    name: 'Classic 95',
    subtitle: 'Vintage 90s putty desktop & CRT',
    modelTag: 'TYPEZ · PC-95',
    screenLabel: 'VGA-95',
    promptPrefix: 'A:\\TYPEZ>',
    defaultKeyboard: 'retro-ibm',
    swatches: ['#e2dac9', '#b8ae99', '#3b82f6']
  },
  {
    id: 'studio-pro',
    name: 'Studio Pro',
    subtitle: 'Machined aluminum OLED display',
    modelTag: 'STUDIO DISPLAY',
    screenLabel: 'OLED 5K',
    promptPrefix: '~/typez $',
    defaultKeyboard: 'alu-low',
    swatches: ['#dde2ea', '#11141a', '#f2c14e']
  },
  {
    id: 'cyber-deck',
    name: 'CyberDeck Mk.IV',
    subtitle: 'Armored tactical field terminal',
    modelTag: 'DECK · MK-IV',
    screenLabel: 'MK-IV',
    promptPrefix: 'deck@tz:~$',
    defaultKeyboard: 'terminal-brass',
    swatches: ['#1d2129', '#12151c', '#f59e0b']
  },
  {
    id: 'minimal-book',
    name: 'AeroBook Pro',
    subtitle: 'Unibody laptop clamshell deck',
    modelTag: 'AEROBOOK PRO',
    screenLabel: 'AERO OS',
    promptPrefix: 'aero %',
    defaultKeyboard: 'alu-low',
    swatches: ['#2e333d', '#0b0e14', '#38bdf8']
  },
  {
    id: 'eink-folio',
    name: 'PaperSlate',
    subtitle: 'Warm paper e-ink writer deck',
    modelTag: 'PAPERSLATE',
    screenLabel: 'E-INK',
    promptPrefix: 'draft >',
    defaultKeyboard: 'tokyo-pbt',
    swatches: ['#4a463f', '#f4efe4', '#c2633c']
  }
]

export const KEYBOARD_PRESETS: KeyboardPreset[] = [
  {
    id: 'phosphor-mech',
    name: 'Phosphor 65',
    subtitle: 'Screen-synced sculpted mechanical',
    tag: '65% MECH',
    swatches: ['#1e232b', '#0d1d16', '#6df2a7']
  },
  {
    id: 'retro-ibm',
    name: 'Model M Beige',
    subtitle: 'Two-tone vintage cream & pebble',
    tag: 'BUCKLING',
    swatches: ['#ded6c4', '#f2ece0', '#a99f8c']
  },
  {
    id: 'alu-low',
    name: 'Chiclet Studio',
    subtitle: 'Ultra-slim brushed aluminum keys',
    tag: 'SCISSOR',
    swatches: ['#d6dce6', '#1e222a', '#94a3b8']
  },
  {
    id: 'tokyo-pbt',
    name: 'Sakura Midnight',
    subtitle: 'Deep slate PBT & coral accents',
    tag: 'PBT CUSTOM',
    swatches: ['#181f2e', '#263147', '#f47272']
  },
  {
    id: 'terminal-brass',
    name: 'Obsidian Brass',
    subtitle: 'Matte black CNC & gold brass plate',
    tag: 'BRASS 65',
    swatches: ['#121318', '#b98b32', '#f5d07a']
  },
  {
    id: 'transparent-ice',
    name: 'Frosted Crystal',
    subtitle: 'Translucent acrylic glow board',
    tag: 'ACRYLIC',
    swatches: ['#1c2738', '#38bdf8', '#c4b5fd']
  }
]

const VALID_COMPUTERS = new Set<ComputerStyle>(COMPUTER_PRESETS.map((p) => p.id))
const VALID_KEYBOARDS = new Set<KeyboardStyle>(KEYBOARD_PRESETS.map((p) => p.id))

export function normalizeComputerStyle(value: unknown): ComputerStyle {
  if (typeof value === 'string' && VALID_COMPUTERS.has(value as ComputerStyle)) {
    return value as ComputerStyle
  }
  return 'crt-84'
}

export function normalizeKeyboardStyle(value: unknown): KeyboardStyle {
  if (typeof value === 'string' && VALID_KEYBOARDS.has(value as KeyboardStyle)) {
    return value as KeyboardStyle
  }
  return 'phosphor-mech'
}

export function getComputerPreset(id: ComputerStyle): ComputerPreset {
  return COMPUTER_PRESETS.find((p) => p.id === id) ?? COMPUTER_PRESETS[0]
}

export function getKeyboardPreset(id: KeyboardStyle): KeyboardPreset {
  return KEYBOARD_PRESETS.find((p) => p.id === id) ?? KEYBOARD_PRESETS[0]
}
