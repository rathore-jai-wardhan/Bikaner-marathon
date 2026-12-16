'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

// Golden strip at the very top of every page (it stays with the header while scrolling),
// announcing the Premium Add-on. "Reserve your slot" opens /premium in a new tab.
// It shows straight away (part of the page itself, no waiting), then quietly checks the database
// and hides itself if Premium sales are closed or sold out. It never shows on the /premium page.
// To switch the strip off completely, set SHOW_STRIP to false.
const SHOW_STRIP = true
export default function PremiumStrip() {
  const path = usePathname()
  const [open, setOpen] = useState(true)

  useEffect(() => {
    let alive = true
    fetch('/api/premium/slots', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && d.open === false) setOpen(false)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  if (!SHOW_STRIP || !open || path?.startsWith('/premium')) return null

  return (
    <div className="bm-pstrip">
      <p className="bm-ps-text">
        <span className="bm-ps-star" aria-hidden="true">★</span>
        <strong>Premium Add-on is now live</strong>
        <span className="bm-ps-sep" aria-hidden="true">·</span>
        <span className="bm-ps-sub">Limited slots, filling fast</span>
      </p>
      <a className="bm-ps-btn" href="/premium" target="_blank" rel="noopener noreferrer">
        Reserve your slot <span aria-hidden="true">→</span>
      </a>
    </div>
  )
}
