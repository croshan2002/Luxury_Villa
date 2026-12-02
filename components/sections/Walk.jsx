'use client'

import dynamic from 'next/dynamic'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ROOMS, VILLA } from '@/lib/content'
import { walk, prefersReducedMotion } from '@/lib/store'
import { ScrollTrigger, scrollToId } from '@/lib/smooth'
import SceneBoundary from './SceneBoundary'

const Scene = dynamic(() => import('../three/Scene'), { ssr: false })
const ease = [0.23, 1, 0.32, 1]

const fmtHour = (h) => {
  const hh = Math.floor(h)
  const mm = Math.round((h - hh) * 60)
  return `${hh % 12 || 12}:${String(mm).padStart(2, '0')} ${hh >= 12 && hh < 24 ? 'pm' : 'am'}`
}

export default function Walk({ mounted, hour, setHour }) {
  const section = useRef()
  const [room, setRoom] = useState(0)
  const [webgl, setWebgl] = useState(true)
  const [running, setRunning] = useState(true)

  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        walk.p = self.progress
        const i = ROOMS.findIndex((r) => self.progress >= r.from && self.progress < r.to)
        setRoom(i < 0 ? ROOMS.length - 1 : i)
      },
    })
    const io = new IntersectionObserver(([e]) => setRunning(e.isIntersecting))
    io.observe(section.current)
    return () => {
      st.kill()
      io.disconnect()
    }
  }, [])

  // jump to a room: scroll to the middle of its stretch
  const go = (r) => {
    const el = section.current
    const top = el.offsetTop
    const len = el.offsetHeight - window.innerHeight
    window.scrollTo({ top: top + len * ((r.from + r.to) / 2), behavior: prefersReducedMotion ? 'auto' : 'smooth' })
  }

  const r = ROOMS[room]
  return (
    <section id="top" className="walk" ref={section} aria-labelledby="hero-title">
      <div className="walk__stage">
        {mounted && webgl && (
          <SceneBoundary onFail={() => setWebgl(false)}>
            <Scene hour={hour} running={running} />
          </SceneBoundary>
        )}
        {!webgl && <div className="walk__fallback" aria-hidden="true" />}

        <div className={`walk__intro ${room === 0 ? '' : 'is-gone'}`}>
          <h1 id="hero-title" className="h1">
            Villa Neela, a beachside villa on East Coast Road, Chennai
          </h1>
          <p className="summary">{VILLA.summary}</p>
          <p className="walk__cue">Scroll to walk through the house</p>
        </div>

        <AnimatePresence mode="popLayout">
          {room > 0 && (
            <motion.div
              key={r.id}
              className="caption"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={{ duration: 0.35, ease }}
              aria-hidden="true"
            >
              <p className="caption__name">{r.name}</p>
              {r.sqft && <p className="caption__size">{r.sqft.toLocaleString('en-IN')} sq ft</p>}
              <p className="caption__text">{r.text}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="dock">
          <label className="clock">
            <span className="clock__label">
              Time of day <output>{fmtHour(hour)}</output>
            </span>
            <input type="range" min="6" max="22" step="0.25" value={hour} onChange={(e) => setHour(Number(e.target.value))} />
            <span className="clock__ends" aria-hidden="true">
              <span>Sunrise</span>
              <span>Night</span>
            </span>
          </label>
          <nav className="rooms" aria-label="Rooms">
            {ROOMS.map((rm, i) => (
              <button key={rm.id} className="rooms__btn" aria-current={room === i ? 'true' : undefined} onClick={() => go(rm)}>
                {rm.name}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* every room in the DOM for readers and crawlers; the captions above only show one at a time */}
      <ol className="sr-only">
        {ROOMS.map((rm) => (
          <li key={rm.id}>
            <h2>{rm.name}</h2>
            <p>
              {rm.sqft ? `${rm.sqft} sq ft. ` : ''}
              {rm.text}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
