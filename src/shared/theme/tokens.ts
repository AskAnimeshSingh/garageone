/** Default GarageOne admin palette — keep in sync with src/index.css :root */
export const THEME = {
  bg: '#F5F5F5',
  text: '#000000',
  button: '#3075D4',
  buttonHover: '#2863B5',
  sidebar: '#0B2E7A',
  sidebarText: '#FFFFFF',
  surface: '#FFFFFF',
  border: '#E0E0E0',
  muted: '#555555',
} as const

export function applyThemeVars(
  root: HTMLElement,
  overrides?: Partial<{
    bg: string
    text: string
    button: string
    buttonHover: string
    sidebar: string
  }>,
) {
  const bg = overrides?.bg || THEME.bg
  const text = overrides?.text || THEME.text
  const button = overrides?.button || THEME.button
  const buttonHover = overrides?.buttonHover || darkenHex(button, 0.12)
  const sidebar = overrides?.sidebar || THEME.sidebar

  root.style.setProperty('--app-bg', bg)
  root.style.setProperty('--app-text', text)
  root.style.setProperty('--app-button', button)
  root.style.setProperty('--app-button-hover', buttonHover)
  root.style.setProperty('--app-sidebar', sidebar)
}

/** Slightly darken a #RRGGBB color for hover states. */
export function darkenHex(hex: string, amount = 0.12): string {
  const raw = hex.replace('#', '').trim()
  if (raw.length !== 6) return THEME.buttonHover
  const num = Number.parseInt(raw, 16)
  if (Number.isNaN(num)) return THEME.buttonHover
  const r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - amount)))
  const g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - amount)))
  const b = Math.max(0, Math.round((num & 255) * (1 - amount)))
  return `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`
}
