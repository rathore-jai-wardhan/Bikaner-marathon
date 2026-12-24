// When the Premium countdown on the website reaches zero (India time).
// At this moment the timer simply disappears. Premium sales DO NOT stop:
// the add-on and Premium registration stay open until you close them in Neon
// (premium_settings.is_open = false) or the slots run out.
export const PREMIUM_DEADLINE = new Date('2026-12-25T00:00:00+05:30')

// Premium no longer closes automatically, so this is always false.
// (The Go Premium buttons and the server keep working after the timer ends.)
export function premiumDeadlinePassed(): boolean {
  return false
}
