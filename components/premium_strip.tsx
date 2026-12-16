'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

// Golden strip at the very top of every page (it stays with the header while scrolling),
// announcing the Premium Add-on. "Reserve your slot" opens /premium in a new tab.
// It hides itself on the /premium page and once Premium sales close or sell out.
export default function PremiumStrip() {
  const path = usePathname()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let alive = true
    fetch('/api/premium/slots', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => alive && setOpen(Boolean(d?.open)))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  if (!open || path?.startsWith('/premium')) return null

  return (
    <div className="bm-pstrip">
      <p className="bm-ps-text">
        <strong>Premium Add-on is now live</strong>
        <span className="bm-ps-sep" aria-hidden="true">·</span>
        <span className="bm-ps-sub">Limited slots, filling fast!!!</span>
      </p>
      <a className="bm-ps-btn" href="/premium" target="_blank" rel="noopener noreferrer">
        Reserve your slot <span aria-hidden="true">→</span>
      </a>
    </div>
  )
}
