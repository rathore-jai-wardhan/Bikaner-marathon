'use client'

import { Fragment, useEffect, useState } from 'react'
import { PREMIUM_FEATURES } from './premium_features'

const MENU_IMAGE = '/premium/breakfast-menu.webp'

// The Premium benefits list, with a "view the breakfast menu" line right after the breakfast point.
// Used on the race categories page (Benefits) and on the /premium page.
export function PremiumFeatureList({ className = '' }: { className?: string }) {
  const [menuOpen, setMenuOpen] = useState(false)

  // While the menu is open: Esc closes it and the page behind doesn't scroll
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  return (
    <>
      <ul className={`pm-list ${className}`}>
        {PREMIUM_FEATURES.map((f, i) => (
          <Fragment key={f}>
            <li>
              <span className="pm-star" aria-hidden="true">★</span>
              <span>{f}</span>
            </li>
            {/* right after the breakfast point */}
            {i === 0 && (
              <li className="pm-menu-line">
                <span className="pm-star" aria-hidden="true">★</span>
                <span>
                  <button type="button" className="pm-menu-link" onClick={() => setMenuOpen(true)}>
                    Click here
                  </button>{' '}
                  to view what&apos;s for breakfast.
                </span>
              </li>
            )}
          </Fragment>
        ))}
      </ul>

      {menuOpen && (
        <div
          className="pm-menu-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Breakfast menu at Laxmi Niwas Palace"
          onClick={() => setMenuOpen(false)}
        >
          <div className="pm-menu-box" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="pm-menu-close" onClick={() => setMenuOpen(false)} aria-label="Close the menu">
              ×
            </button>
            <img src={MENU_IMAGE} width={1024} height={1365} alt="Breakfast menu at Laxmi Niwas Palace, Bikaner" />
          </div>
        </div>
      )}
    </>
  )
}
