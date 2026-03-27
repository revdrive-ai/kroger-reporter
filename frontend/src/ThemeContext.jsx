import { createContext, useContext, useState, useEffect, useMemo } from 'react'

const THEMES = {
  'bg-foods': {
    key: 'bg-foods',
    name: 'B&G Foods',
    logo: 'https://bgfoods.com/wp-content/uploads/svgexport-1.png',
    chartColors: {
      primary:    '#A62B23',
      secondary:  '#8a2620',
      tertiary:   '#5D5752',
      quaternary: '#c3bdb7',
      light:      '#ec7a74',
      bgTint:     '#fce4e4',
    },
    groupColors: [
      { solid: '#A62B23', light: '#f4a8a5', name: 'Burgundy' },
      { solid: '#5D5752', light: '#c3bdb7', name: 'Taupe' },
      { solid: '#15803d', light: '#4ade80', name: 'Green' },
      { solid: '#b45309', light: '#fbbf24', name: 'Amber' },
      { solid: '#7c3aed', light: '#c4b5fd', name: 'Violet' },
    ],
  },
  'green-giant': {
    key: 'green-giant',
    name: 'Green Giant',
    logo: 'https://greengiant.com/wp-content/uploads/2025/06/site-logo.png',
    navLogo: 'https://greengiant.com/wp-content/uploads/2025/05/gg-logo-min.png',
    chartColors: {
      primary:    '#2e6e33',
      secondary:  '#4aa550',
      tertiary:   '#32373c',
      quaternary: '#adb3b7',
      light:      '#8BCB8F',
      bgTint:     '#dcf5de',
    },
    groupColors: [
      { solid: '#2e6e33', light: '#8BCB8F', name: 'Forest' },
      { solid: '#32373c', light: '#adb3b7', name: 'Slate' },
      { solid: '#146ff8', light: '#93c5fd', name: 'Blue' },
      { solid: '#b45309', light: '#fbbf24', name: 'Amber' },
      { solid: '#7c3aed', light: '#c4b5fd', name: 'Violet' },
    ],
  },
}

const ThemeContext = createContext()

export function ThemeProvider({ children }) {
  const [themeKey, setThemeKey] = useState(() => {
    return localStorage.getItem('kr_theme') || 'bg-foods'
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeKey)
    localStorage.setItem('kr_theme', themeKey)
  }, [themeKey])

  const value = useMemo(() => ({
    ...THEMES[themeKey],
    themeKey,
    setTheme: setThemeKey,
    themes: Object.values(THEMES),
  }), [themeKey])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
