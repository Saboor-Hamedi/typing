export interface ThemeDefinition {
  id: string
  name: string
  accent: string
  bg: string
  surface: string
}

export const THEMES: ThemeDefinition[] = [
  { id: 'carbon', name: 'Carbon', accent: '#f2c14e', bg: '#0a0b0e', surface: '#11131a' },
  { id: 'midnight', name: 'Midnight', accent: '#5b9dff', bg: '#070b14', surface: '#0e1524' },
  { id: 'violet', name: 'Violet', accent: '#b18cff', bg: '#0c0913', surface: '#151022' },
  { id: 'emerald', name: 'Emerald', accent: '#4ade80', bg: '#06100c', surface: '#0c1a14' },
  { id: 'rose', name: 'Rose', accent: '#fb7185', bg: '#100a0d', surface: '#1a1015' },
  { id: 'ocean', name: 'Ocean', accent: '#38bdf8', bg: '#050d12', surface: '#081820' },
  { id: 'sunset', name: 'Sunset', accent: '#fb923c', bg: '#120a07', surface: '#1d100b' },
  { id: 'paper', name: 'Paper', accent: '#b45309', bg: '#f4f0e6', surface: '#fbf8f1' }
]

export const DEFAULT_THEME = THEMES[0]

export function getTheme(id: string): ThemeDefinition {
  return THEMES.find((theme) => theme.id === id) ?? DEFAULT_THEME
}
