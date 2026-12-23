// Shared, browser-side Premium slot info for the strip, the race list and the Premium page.
// One request per minute at most per visitor (remembered for this browser tab), instead of each
// part of the page asking separately. Display only: the real check happens on the server.

export type SlotInfo = { open: boolean; slotsLeft: number }

const KEY = 'bm-premium-slots'
const MAX_AGE_MS = 60_000
let inFlight: Promise<SlotInfo | null> | null = null

export function getPremiumSlots(force = false): Promise<SlotInfo | null> {
  if (!force) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { at: number; info: SlotInfo } | null
      if (saved && Date.now() - saved.at < MAX_AGE_MS) return Promise.resolve(saved.info)
    } catch {
      // storage not available: just ask the server
    }
  }
  if (inFlight) return inFlight
  inFlight = fetch('/api/premium/slots')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d) return null
      const info: SlotInfo = { open: Boolean(d.open), slotsLeft: Number(d.slotsLeft) || 0 }
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), info }))
      } catch {
        // ignore
      }
      return info
    })
    .catch(() => null)
    .finally(() => {
      inFlight = null
    })
  return inFlight
}
