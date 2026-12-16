'use client'

import { useEffect, useState } from 'react'

// Race-day countdown on the home page, just below the hero.
// Change the start time here if the flag-off time is different (India time).
const RACE_START = new Date('2026-12-27T06:00:00+05:30').getTime()
const RACE_DAY_END = new Date('2026-12-28T00:00:00+05:30').getTime()

const pad = (n: number) => String(n).padStart(2, '0')

export default function RaceCountdown() {
  const [now, setNow] = useState<number | null>(null) // null until the browser takes over

  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const t = window.setInterval(tick, 1000)
    return () => window.clearInterval(t)
  }, [])

  if (now !== null && now >= RACE_DAY_END) return null

  const raceOn = now !== null && now >= RACE_START
  const s = now === null ? 0 : Math.max(0, Math.floor((RACE_START - now) / 1000))
  const parts = [
    { v: Math.floor(s / 86400), l: 'Days' },
    { v: Math.floor((s % 86400) / 3600), l: 'Hours' },
    { v: Math.floor((s % 3600) / 60), l: 'Minutes' },
    { v: s % 60, l: 'Seconds' },
  ]

  return (
    <section className="rd" aria-label="Countdown to race day">
      <div className="rd-eyebrow">Race day : Sunday, 27 December 2026</div>
      {raceOn ? (
        <div className="rd-live">It&apos;s race day. Run, Bikaner!</div>
      ) : (
        <div className="rd-clock" role="timer" aria-live="off">
          {parts.map((p, i) => (
            <div key={p.l} className="rd-unit">
              <span className="rd-num">{now === null ? '--' : pad(p.v)}</span>
              <span className="rd-lbl">{p.l}</span>
              {i < parts.length - 1 && <span className="rd-colon" aria-hidden="true">:</span>}
            </div>
          ))}
        </div>
      )}
      <div className="rd-line">Bikaner is getting ready to run</div>
    </section>
  )
}
