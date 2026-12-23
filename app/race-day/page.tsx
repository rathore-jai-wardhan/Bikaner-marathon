import type { Metadata } from 'next'
import RaceCountdown from '../../components/race_countdown'
import '../bib-expo/bib-expo.css'

export const metadata: Metadata = {
  title: 'Race Day | Bikaji Bikaner Marathon',
  description: 'Race day: Sunday, 27 December 2026, at The Laxmi Niwas Palace, Bikaner.',
}

// Change these if the race-day details change
const RACE_DATE = 'Sunday, 27 December 2026'
const RACE_PLACE = 'The Laxmi Niwas Palace, Bikaner'
const MAP_EMBED = 'https://www.google.com/maps?q=Laxmi+Niwas+Palace,+Bikaner,+Rajasthan&output=embed'
const MAP_LINK = 'https://www.google.com/maps/search/?api=1&query=Laxmi+Niwas+Palace+Bikaner'

export default function RaceDayPage() {
  return (
    <main className="bx">
      <section className="bx-hero" style={{ backgroundImage: 'url(/venues/laxmi-niwas-palace.webp)' }}>
        <div className="bx-hero-copy">
          <div className="bx-eyebrow">Bikaji Bikaner Marathon 2026</div>
          <h1>Race Day</h1>
          <p className="bx-lead">See you at the start line.</p>
          <div className="bx-facts">
            <span className="bx-fact"><b>📅</b>{RACE_DATE}</span>
            <span className="bx-fact"><b>📍</b>{RACE_PLACE}</span>
          </div>
        </div>
      </section>

      <RaceCountdown />

      <section className="bx-sec bx-map-sec">
        <h2>Race venue</h2>
        <div className="bx-map">
          <iframe
            src={MAP_EMBED}
            title="Map of The Laxmi Niwas Palace, Bikaner"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
        <a className="bx-map-btn" href={MAP_LINK} target="_blank" rel="noopener noreferrer">
          Open The Laxmi Niwas Palace in Google Maps <span aria-hidden="true">→</span>
        </a>
      </section>
    </main>
  )
}
