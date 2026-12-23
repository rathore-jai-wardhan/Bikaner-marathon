import type { Metadata } from 'next'
import './bib-expo.css'

export const metadata: Metadata = {
  title: 'BIB Expo | Bikaji Bikaner Marathon',
  description: 'BIB Expo on 26 December 2026 at Junagarh Fort, Bikaner, 11:00 AM to 5:00 PM. What to bring and what each race includes.',
}

// Change these if the Expo details change
const EXPO_DATE = 'Saturday, 26 December 2026'
const EXPO_TIME = '11:00 AM – 5:00 PM'
const EXPO_PLACE = 'Junagarh Fort, Bikaner'
const MAP_EMBED = 'https://www.google.com/maps?q=Junagarh+Fort,+Bikaner,+Rajasthan&output=embed'
const MAP_LINK = 'https://www.google.com/maps/search/?api=1&query=Junagarh+Fort+Bikaner'

// What each race includes (same as the race categories page).
// atExpo = collected at the BIB Expo; the rest is on race day.
type Item = { label: string; atExpo?: boolean }
const RACES: { name: string; distance: string; items: Item[]; note?: string }[] = [
  {
    distance: '2K',
    name: 'Fun Run',
    items: [{ label: 'T-shirt', atExpo: true }],
    note: 'No BIB, No medal, No refreshments or prizes for the 2K.',
  },
  {
    distance: '5K',
    name: 'Run',
    items: [{ label: 'T-shirt', atExpo: true }, { label: 'BIB', atExpo: true }, { label: 'Finisher medal' }, { label: 'Refreshments' }, { label: 'Prizes for winners' }],
  },
  {
    distance: '10K',
    name: 'Challenge Run',
    items: [{ label: 'T-shirt', atExpo: true }, { label: 'BIB', atExpo: true }, { label: 'Finisher medal' }, { label: 'Refreshments' }, { label: 'Prizes for winners' }],
  },
  {
    distance: '21K',
    name: 'Half Marathon',
    items: [{ label: 'T-shirt', atExpo: true }, { label: 'BIB', atExpo: true }, { label: 'Finisher medal' }, { label: 'Refreshments' }, { label: 'Prizes for winners' }],
  },
]

export default function BibExpoPage() {
  return (
    <main className="bx">
      <section className="bx-hero" style={{ backgroundImage: 'url(/venues/junagarh-fort.webp)' }}>
        <div className="bx-hero-copy">
          <div className="bx-eyebrow">Bikaji Bikaner Marathon 2026</div>
          <h1>BIB Expo</h1>
          <p className="bx-lead">Collect your race kit before race day.</p>
          <div className="bx-facts">
            <span className="bx-fact"><b>📅</b>{EXPO_DATE}</span>
            <span className="bx-fact"><b>🕚</b>{EXPO_TIME}</span>
            <span className="bx-fact"><b>📍</b>{EXPO_PLACE}</span>
          </div>
        </div>
      </section>

      <section className="bx-sec">
        <h2>What to bring</h2>
        <ul className="bx-bring">
          <li><span>1</span><p>Your <strong>registration ID</strong> (BM-XXXXXXXX), from your confirmation email or WhatsApp message.</p></li>
          <li><span>2</span><p>An <strong>original photo ID</strong> (Aadhaar, driving licence, passport or similar).</p></li>
          <li><span>3</span><p>Registered with a <strong>referral code,</strong> bring your identity card for verification.</p></li>
        </ul>
        <p className="bx-premium-note">
          <strong>★ Premium runners:</strong> use the dedicated Premium counter and show your Premium ID (BMP-XXXXXXXX).
        </p>
      </section>

      <section className="bx-sec">
        <h2>What you get, by race</h2>
        <div className="bx-races">
          {RACES.map((r) => (
            <article key={r.distance} className="bx-race">
              <div className="bx-race-head">
                <span className="bx-dist">{r.distance}</span>
                <span className="bx-rname">{r.name}</span>
              </div>
              <div className="bx-group">
                <div className="bx-group-title">Collect at the BIB Expo</div>
                <ul>
                  {r.items.filter((i) => i.atExpo).map((i) => <li key={i.label}>✓ {i.label}</li>)}
                </ul>
              </div>
              {r.items.some((i) => !i.atExpo) && (
                <div className="bx-group">
                  <div className="bx-group-title">On race day</div>
                  <ul>
                    {r.items.filter((i) => !i.atExpo).map((i) => <li key={i.label}>✓ {i.label}</li>)}
                  </ul>
                </div>
              )}
              {r.note && <p className="bx-race-note">{r.note}</p>}
            </article>
          ))}
        </div>
      </section>

      <section className="bx-sec bx-map-sec">
        <h2>How to get there</h2>
        <div className="bx-map">
          <iframe
            src={MAP_EMBED}
            title="Map of Junagarh Fort, Bikaner"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
        <a className="bx-map-btn" href={MAP_LINK} target="_blank" rel="noopener noreferrer">
          Open Junagarh Fort in Google Maps <span aria-hidden="true">→</span>
        </a>
      </section>
    </main>
  )
}
