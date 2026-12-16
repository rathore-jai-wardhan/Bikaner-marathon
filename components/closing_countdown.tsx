'use client'

import { useEffect, useState } from 'react'

// Registrations close at 11:59:59 PM on 17 December 2026 (India time)
const DEADLINE = new Date('2026-12-17T23:59:59+05:30').getTime()

const pad = (n: number) => String(n).padStart(2, '0')

// A strip at the very top of every page (above the header, and it stays with the header
// while scrolling), counting down to the close of registrations. It disappears once the time is up.
export default function ClosingCountdown() {
  const [left, setLeft] = useState<number | null>(null) // null until the browser takes over (avoids a flash)

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, DEADLINE - Date.now()))
    tick()
    const t = window.setInterval(tick, 1000)
    return () => window.clearInterval(t)
  }, [])

  const show = left !== null && left > 0

  if (!show || left === null) return null

  const s = Math.floor(left / 1000)
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60

  return (
    <div className="bm-countdown" role="timer" aria-live="off">
      <span className="bm-cd-label">Registrations closing in :</span>
      <span className="bm-cd-time">
        {d > 0 && (
          <>
            <b>{d}</b>
            <small>d</small>
          </>
        )}
        <b>{pad(h)}</b>
        <small>h</small>
        <b>{pad(m)}</b>
        <small>m</small>
        <b>{pad(sec)}</b>
        <small>s</small>
      </span>
    </div>
  )
}
