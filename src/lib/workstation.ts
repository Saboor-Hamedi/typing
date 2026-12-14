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
    name: 'TZ-84 Tower',
    subtitle: 'Vertical tower & curved phosphor CRT',
    modelTag: 'TYPEZ · CRT-84',
    screenLabel: 'CRT-84',
    promptPrefix: 'C:\\TYPEZ>',
    defaultKeyboard: 'phosphor-mech',
    swatches: ['#252a33', '#0e241a', '#6df2a7']
  },
  {
    id: 'beige-95',
    name: 'Classic 95 PC',
    subtitle: '90s horizontal desktop & putty CRT',
    modelTag: 'TYPEZ · PC-95',
    screenLabel: 'VGA-95',
    promptPrefix: 'A:\\TYPEZ>',
    defaultKeyboard: 'retro-ibm',
    swatches: ['#e2dac9', '#b8ae99', '#3b82f6']
  },
  {
    id: 'studio-pro',
    name: 'Studio Pro 5K',
    subtitle: 'Aluminum cube & edge-to-edge OLED',
    modelTag: 'STUDIO 5K',
    screenLabel: 'OLED 5K',
    promptPrefix: '~/typez $',
    defaultKeyboard: 'alu-low',
    swatches: ['#dde2ea', '#11141a', '#38bdf8']
  },
  {
    id: 'cyber-deck',
    name: 'Supercomputer X',
    subtitle: 'Mainframe blade rack & armored HUD',
    modelTag: 'CRAY-X · NODE 04',
    screenLabel: 'MAINFRAME',
    promptPrefix: 'node04@crayx:~#',
    defaultKeyboard: 'terminal-brass',
    swatches: ['#1d2129', '#12151c', '#f59e0b']
  },
  {
    id: 'minimal-book',
    name: 'AeroBook Laptop',
    subtitle: 'Open unibody laptop + wired keyboard',
    modelTag: 'AEROBOOK PRO',
    screenLabel: 'RETINA',
    promptPrefix: 'aero %',
    defaultKeyboard: 'alu-low',
    swatches: ['#2e333d', '#0b0e14', '#38bdf8']
  },
  {
    id: 'eink-folio',
    name: 'PaperSlate E-Ink',
    subtitle: 'Walnut studio frame & warm paper ink',
    modelTag: 'PAPERSLATE',
    screenLabel: 'E-INK 300',
    promptPrefix: 'draft >',
    defaultKeyboard: 'tokyo-pbt',
    swatches: ['#5a4635', '#f4efe4', '#c25532']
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
    subtitle: 'Sleek brushed aluminum deck',
    tag: 'ALUMINUM',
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
