'use client'

import { useEffect, useState } from 'react'
import PremiumForm from './premium_form'
import RegisterForm from './register_form'

type Category = { id: string; name: string; price_paise: number; max_age: number | null; tshirt_sizes: string[] }

// The live part of the /premium page: the "Limited slots" pill and two choices:
//  - Already registered? Upgrade (the add-on, price = ₹2,999 minus what they paid)
//  - New runner? Register as Premium (the full registration form at a flat ₹2,999)
// The page itself is static (opens instantly); slots and races are fetched in the background.
// Every payment step is still checked on the server, so nothing here can be tampered with.
export default function PremiumLive() {
  const [slots, setSlots] = useState<number | null>(null)
  const [open, setOpen] = useState(true)
  const [mode, setMode] = useState<'upgrade' | 'new'>('upgrade')
  const [categories, setCategories] = useState<Category[] | null>(null)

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

  // Load the races only when someone chooses to register as a new Premium runner
  useEffect(() => {
    if (mode !== 'new' || categories) return
    let alive = true
    fetch('/api/premium/categories')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d?.categories) setCategories(d.categories as Category[])
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [mode, categories])

  const isNew = open && mode === 'new'

  return (
    <>
      <section className="pm-top">
        <div className="pm-ex">★ EXCLUSIVE ★</div>
        <h1>{isNew ? 'Premium Registration' : 'Premium Add-on'}</h1>
        <p className="pm-sub">
          {isNew
            ? 'New runner? Register for any race directly as a Premium runner at a flat ₹2,999.'
            : 'Already registered? Upgrade your race to Premium. What you paid for your race is taken off the ₹2,999 price.'}
        </p>
      </section>

      {open && (
        <div className="pm-slots-row">
          <div className="pm-slots">
            Limited slots{slots !== null && <> : {slots}</>}
          </div>
        </div>
      )}

      {open && (
        <div className="pm-switch" role="tablist" aria-label="Choose how to get Premium">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'upgrade'}
            className={mode === 'upgrade' ? 'is-on' : ''}
            onClick={() => setMode('upgrade')}
          >
            <b>Already registered?</b>
            <span>Upgrade to Premium</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'new'}
            className={mode === 'new' ? 'is-on' : ''}
            onClick={() => setMode('new')}
          >
            <b>New runner?</b>
            <span>Register as Premium</span>
          </button>
        </div>
      )}

      <section className={`pm-card${isNew ? ' pm-card-wide' : ''}`}>
        {!open || mode === 'upgrade' ? (
          <PremiumForm open={open} />
        ) : (
          <>
            <p className="pm-reg-sub">
              Any race at a flat <strong>₹2,999</strong>, Premium experience included.
            </p>
            {categories ? (
              <RegisterForm categories={categories} initialCategoryId={categories[0]?.id ?? ''} premium />
            ) : (
              <p className="pm-reg-loading">Loading the form…</p>
            )}
          </>
        )}
      </section>
    </>
  )
}
