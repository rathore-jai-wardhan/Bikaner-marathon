// When Premium sales end (India time). Used by the countdown on the website AND by the server,
// which stops all Premium sales (add-on and Premium registration) at this moment.
// To extend Premium, change this date and push.
export const PREMIUM_DEADLINE = new Date('2026-12-25T00:00:00+05:30')

export function premiumDeadlinePassed(now: number = Date.now()): boolean {
  return now >= PREMIUM_DEADLINE.getTime()
}
