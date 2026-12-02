'use client'

import { useCallback, useEffect, useState } from 'react'
import Nav from './sections/Nav'
import Walk from './sections/Walk'
import Details from './sections/Details'
import Visit from './sections/Visit'
import Faq from './sections/Faq'
import Footer from './sections/Footer'
import { initSmoothScroll } from '@/lib/smooth'

const COLOURS = { light: '#edf0ec', dark: '#0d1517' }

export default function Experience() {
  const [theme, setTheme] = useState('light')
  const [mounted, setMounted] = useState(false)
  const [hour, setHour] = useState(16.5)

  useEffect(() => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
    setTheme(t)
    if (t === 'dark') setHour(20)
    setMounted(true)
    return initSmoothScroll()
  }, [])

  // The theme and the time of day go together: switching to dark brings on the evening.
  const toggleTheme = useCallback(() => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('neela-theme', next)
    } catch {
      /* private mode */
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLOURS[next])
    setTheme(next)
    setHour(next === 'dark' ? 20 : 16.5)
  }, [])

  return (
    <>
      <Nav onToggleTheme={toggleTheme} theme={mounted ? theme : null} />
      <main id="main">
        <Walk mounted={mounted} hour={hour} setHour={setHour} />
        <Details />
        <Visit />
        <Faq />
      </main>
      <Footer />
    </>
  )
}
