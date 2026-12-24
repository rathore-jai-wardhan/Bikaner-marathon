'use client'

import { useEffect, useState } from 'react'
import { PREMIUM_DEADLINE } from '../lib/premium_deadline'

const pad = (n: number) => String(n).padStart(2, '0')

// "Premium registration ends in 1d 04h 12m 09s" on the Premium page. Disappears at zero.
export default function PremiumCountdown() {
  const [now, setNow] = useState<number | null>(null) // null until the browser takes over

  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const t = window.setInterval(tick, 1000)
    return () => window.clearInterval(t)
  }, [])

  const left = now === null ? null : Math.max(0, Math.floor((PREMIUM_DEADLINE.getTime() - now) / 1000))
  // Timer finished: hide it. Premium itself stays open.
  if (left === 0) return null
  const d = left === null ? null : Math.floor(left / 86400)
  const h = left === null ? null : Math.floor((left % 86400) / 3600)
  const m = left === null ? null : Math.floor((left % 3600) / 60)
  const s = left === null ? null : left % 60
  const v = (n: number | null) => (n === null ? '--' : pad(n))

  return (
    <div className="pm-cd" role="timer">
      <span className="pm-cd-label">Premium registration ends in</span>
      <span className="pm-cd-time">
        <b>{d === null ? '-' : d}</b><small>d</small>
        <b>{v(h)}</b><small>h</small>
        <b>{v(m)}</b><small>m</small>
        <b>{v(s)}</b><small>s</small>
      </span>
    </div>
  )
}
