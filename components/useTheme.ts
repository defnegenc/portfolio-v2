'use client'

import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

const KEY = 'theme-v2'

// Weather pages follow daylight on arrival and at the next sunrise or sunset.
// Pages without a forecast inherit the most recently displayed color.
export function useTheme(fallback: Theme = 'light', daylight?: boolean) {
  const [theme, setTheme] = useState(fallback)

  useEffect(() => {
    if (daylight !== undefined) {
      setTheme(daylight ? 'light' : 'dark')
      return
    }
    const saved = localStorage.getItem(KEY)
    if (saved === 'dark' || saved === 'light') setTheme(saved)
  }, [daylight])

  useEffect(() => {
    localStorage.setItem(KEY, theme)
  }, [theme])

  return [theme, setTheme] as const
}
