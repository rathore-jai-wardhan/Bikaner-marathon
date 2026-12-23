'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { premiumDeadlinePassed } from '../lib/premium_deadline'

// Menu entries. "Contact us" jumps to the footer, which is on every page.
// Links starting with http, and the pages in NEW_TAB, open in a new tab.
const NEW_TAB = ['/premium', '/bib-expo', '/race-day']
const links = [
  { href: '/', label: 'Home' },
  { href: '/bib-expo', label: 'BIB Expo' },
  { href: '/race-day', label: 'Race Day' },
  { href: '/race-categories', label: 'Race Categories' },
  {
    href: 'https://docs.google.com/forms/d/e/1FAIpQLSeMNWBcuVZFpWQpFBKSPABGatIjdS_6xq-lkJm_OtfKCbwdHA/viewform',
    label: 'Become a Volunteer',
  },
  { href: 'https://www.tourism.rajasthan.gov.in/bikaner.html', label: 'Explore Bikaner' },
  { href: '#contact', label: 'Contact us' },
]

export default function SiteHeader() {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  // Header button: "Go Premium" until Premium sales end, then "Race Day"
  const [premiumOver, setPremiumOver] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setPremiumOver(premiumDeadlinePassed()), 0)
    return () => clearTimeout(t)
  }, [])
  const cta = premiumOver ? { href: '/race-day', label: 'Race Day' } : { href: '/premium', label: 'Go Premium' }

  // Close the menu whenever the page changes
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // While the menu is open: stop the page behind it scrolling, and close on Esc
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  return (
    <div className={open ? 'bm-menu-open' : undefined}>
      <header className="bm-header">
        <Link prefetch={false} href="/" className="bm-brand" aria-label="Bikaner Marathon home">
          <img src="/logo-round.webp" alt="Bikaner Marathon" width={60} height={60} />
        </Link>
        <div className="bm-hdr-actions">
          <Link prefetch={false} href={cta.href} target="_blank" rel="noopener noreferrer" className="bm-btn-register">
            {cta.label}
          </Link>
          <button
            type="button"
            className="bm-btn-menu"
            aria-expanded={open}
            aria-controls="bm-drawer"
            onClick={() => setOpen((o) => !o)}
          >
            <span className="bm-burger" aria-hidden="true"><i></i><i></i><i></i></span>
            <span className="bm-lbl">Menu</span>
          </button>
        </div>
      </header>

      <div className="bm-scrim" onClick={() => setOpen(false)} />
      <aside className="bm-drawer" id="bm-drawer" aria-label="Menu">
        <div className="bm-drawer-top">
          <span>MENU</span>
          <button type="button" className="bm-x" aria-label="Close menu" onClick={() => setOpen(false)}>
            ×
          </button>
        </div>
        <nav>
          {links.map((l) =>
            l.href.startsWith('#') ? (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </a>
            ) : l.href.startsWith('http') || NEW_TAB.includes(l.href) ? (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
                {l.label}
              </a>
            ) : (
              <Link prefetch={false}
                key={l.href}
                href={l.href}
                aria-current={pathname === l.href ? 'page' : undefined}
                onClick={() => setOpen(false)}
              >
                {l.label}
              </Link>
            )
          )}
        </nav>
        <Link prefetch={false} href={cta.href} target="_blank" rel="noopener noreferrer" className="bm-btn-register">
          {cta.label}
        </Link>
      </aside>
    </div>
  )
}
