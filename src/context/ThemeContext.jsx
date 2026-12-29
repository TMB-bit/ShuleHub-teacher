import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'shulehub_teacher_theme_preference'
const LEGACY_STORAGE_KEY = 'mwiseco_teacher_theme_preference'
const ThemeContext = createContext(null)

function getTimeTheme(date = new Date()) {
  const hour = date.getHours()
  return hour >= 6 && hour < 18 ? 'light' : 'dark'
}

function getNextBoundary(date = new Date()) {
  const next = new Date(date)
  next.setSeconds(0, 0)
  if (date.getHours() < 6) {
    next.setHours(6, 0, 0, 0)
  } else if (date.getHours() < 18) {
    next.setHours(18, 0, 0, 0)
  } else {
    next.setDate(next.getDate() + 1)
    next.setHours(6, 0, 0, 0)
  }
  return next.getTime()
}

function readPreference() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY)
    if (raw) localStorage.setItem(STORAGE_KEY, raw)
    localStorage.removeItem(LEGACY_STORAGE_KEY)
    const saved = JSON.parse(raw || 'null')
    if (saved && ['light', 'dark'].includes(saved.theme) && Number(saved.expiresAt) > Date.now()) {
      return saved
    }
  } catch {}
  return null
}

export function ThemeProvider({ children }) {
  const [timeTheme, setTimeTheme] = useState(() => getTimeTheme())
  const [temporaryChoice, setTemporaryChoice] = useState(readPreference)

  const setPreference = useCallback((next) => {
    if (next === 'auto') {
      setTemporaryChoice(null)
      try { localStorage.removeItem(STORAGE_KEY) } catch {}
      return
    }
    if (!['light', 'dark'].includes(next)) return
    const choice = { theme: next, expiresAt: getNextBoundary() }
    setTemporaryChoice(choice)
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(choice)) } catch {}
  }, [])

  useEffect(() => {
    const updateTheme = () => {
      const now = Date.now()
      setTimeTheme(getTimeTheme())
      setTemporaryChoice((current) => {
        if (!current || current.expiresAt > now) return current
        try { localStorage.removeItem(STORAGE_KEY) } catch {}
        return null
      })
    }
    const timer = window.setInterval(updateTheme, 30000)
    window.addEventListener('focus', updateTheme)
    document.addEventListener('visibilitychange', updateTheme)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', updateTheme)
      document.removeEventListener('visibilitychange', updateTheme)
    }
  }, [])

  const activeTheme = temporaryChoice?.theme || timeTheme
  const preference = temporaryChoice?.theme || 'auto'

  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme
    document.documentElement.style.colorScheme = activeTheme
    const themeColor = document.querySelector('meta[name="theme-color"]')
    if (themeColor) themeColor.setAttribute('content', activeTheme === 'dark' ? '#101b18' : '#f3f7f5')
  }, [activeTheme])

  const value = useMemo(() => ({
    preference,
    activeTheme,
    setPreference,
    toggleTheme: () => setPreference(activeTheme === 'dark' ? 'light' : 'dark'),
  }), [preference, activeTheme, setPreference])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme lazima itumike ndani ya ThemeProvider')
  return context
}
