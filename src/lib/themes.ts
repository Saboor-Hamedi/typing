/**
 * Three complete, carefully calibrated themes:
 * - Complete Dark: pure obsidian canvas with crisp off-white ink
 * - Complete White: studio pure white with balanced neutral elevation & shadows
 * - Complete Parchment: warm editorial cream paper with sepia ink & warm shadows
 */

export interface ThemeDefinition {
  id: 'dark' | 'white' | 'parchment'
  name: string
  accent: string
  bg: string
  surface: string
}

export const THEMES: ThemeDefinition[] = [
  { id: 'dark', name: 'Complete Dark', accent: '#f2c14e', bg: '#08090c', surface: '#101217' },
  { id: 'white', name: 'Complete White', accent: '#d97706', bg: '#ffffff', surface: '#f7f8fa' },
  {
    id: 'parchment',
    name: 'Complete Parchment',
    accent: '#a64b0a',
    bg: '#f3ede0',
    surface: '#faf6ec'
  }
]

export const DEFAULT_THEME = THEMES[0]

/** Maps legacy theme IDs cleanly onto the 3 complete themes. */
export function normalizeThemeId(id: string | undefined): ThemeDefinition['id'] {
  if (id === 'white') return 'white'
  if (id === 'parchment' || id === 'paper') return 'parchment'
  return 'dark'
}

export function getTheme(id: string): ThemeDefinition {
  const normalized = normalizeThemeId(id)
  return THEMES.find((theme) => theme.id === normalized) ?? DEFAULT_THEME
}
