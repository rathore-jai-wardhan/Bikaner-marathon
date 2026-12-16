'use client'

import { useEffect, useState } from 'react'
import PremiumForm from './premium_form'

// The live part of the /premium page: the "Limited slots" pill and the form.
// The page itself is static (opens instantly); the slot count is fetched in the background.
// Every payment step is still checked on the server, so nothing here can be tampered with.
export default function PremiumLive() {
  const [slots, setSlots] = useState<number | null>(null)
  const [open, setOpen] = useState(true)

  useEffect(() => {
    let alive = true
    fetch('/api/premium/slots', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d) return
        setOpen(Boolean(d.open))
        setSlots(typeof d.slotsLeft === 'number' ? d.slotsLeft : null)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      {open && (
        <div className="pm-slots-row">
          <div className="pm-slots">
            Limited slots{slots !== null && <> : {slots}</>}
          </div>
        </div>
      )}
      <section className="pm-card">
        <PremiumForm open={open} />
      </section>
    </>
  )
}
