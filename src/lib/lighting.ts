import type { KeyboardLightingMode } from '../types'

export interface KeyboardLightingPreset {
  id: KeyboardLightingMode
  label: string
  hint: string
  swatches: [string, string, string]
}

export const KEYBOARD_LIGHTING_MODES: KeyboardLightingPreset[] = [
  {
    id: 'accent',
    label: 'Theme Glow',
    hint: 'Matches active accent',
    swatches: ['var(--c-accent)', 'var(--c-accent-hover)', 'var(--c-surface)']
  },
  {
    id: 'rgb',
    label: 'Spectrum RGB',
    hint: 'Multi-zone prism glow',
    swatches: ['#38bdf8', '#a855f7', '#fb7185']
  },
  {
    id: 'aurora',
    label: 'Aurora',
    hint: 'Cool cyan & emerald',
    swatches: ['#2dd4bf', '#38bdf8', '#818cf8']
  },
  {
    id: 'ember',
    label: 'Warm Ember',
    hint: 'Amber & copper backlight',
    swatches: ['#f59e0b', '#fb7185', '#f97316']
  },
  {
    id: 'off',
    label: 'Lights Off',
    hint: 'Clean stealth keycaps',
    swatches: ['var(--c-elevated)', 'var(--c-line)', 'var(--c-bg)']
  }
]

const VALID_LIGHTING_MODES = new Set<KeyboardLightingMode>(
  KEYBOARD_LIGHTING_MODES.map((mode) => mode.id)
)

export function normalizeLightingMode(value: unknown): KeyboardLightingMode {
  if (typeof value === 'string' && VALID_LIGHTING_MODES.has(value as KeyboardLightingMode)) {
    return value as KeyboardLightingMode
  }
  return 'accent'
}
