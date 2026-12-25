'use client'

import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

const KEY = 'theme-v2'

// The copy of the CLI inside a drop cap uses the document's theme. Keep
// that preview isolated from the visitor's normal site preference.
function embeddedTheme() {
  if (window.parent === window) return null
  const value = new URLSearchParams(window.location.search).get('builderTheme')
  return value === 'dark' || value === 'light' ? value : null
}

// Weather pages follow daylight on arrival and at the next sunrise or sunset.
// Pages without a forecast inherit the most recently displayed color.
export function useTheme(fallback: Theme = 'light', daylight?: boolean) {
  const [theme, setTheme] = useState(fallback)

  useEffect(() => {
    const preview = embeddedTheme()
    if (preview) { setTheme(preview); return }
    if (daylight !== undefined) {
      setTheme(daylight ? 'light' : 'dark')
      return
    }
    const saved = localStorage.getItem(KEY)
    if (saved === 'dark' || saved === 'light') setTheme(saved)
  }, [daylight])

  useEffect(() => {
    if (!embeddedTheme()) localStorage.setItem(KEY, theme)
  }, [theme])

  return [theme, setTheme] as const
}
