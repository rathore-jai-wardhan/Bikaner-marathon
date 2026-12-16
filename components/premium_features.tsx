// Everything the Premium Add-on includes. Shown on the race categories page (Benefits)
// and on the /premium page. Edit this one list to change both.
export const PREMIUM_FEATURES = [
  'An exclusive breakfast experience at the iconic Laxmi Niwas Palace.',
  'Access to a dedicated Premium Hospitality Area with Live Music.',
  'Complimentary professional photographs.',
  'Exclusive priority access to a dedicated Bib Expo collection counter.',
  'Priority access to a dedicated medal collection counter.',
  'Privileged baggage drop and collection facilities.',
  'A personalised Bikaner Marathon T-shirt.',
  'An exclusive premium goodie bag featuring additional merchandise and specially curated goodies.',
  'A limited-edition commemorative collectible celebrating the inaugural Bikaner Marathon.',
  'Exclusive access to invite-only Bikaner Run Club parties and events.',
  'Access to an exclusive circle of fellow Premium Runners, creating opportunities to connect, interact and network beyond race day.',
]

export function PremiumFeatureList({ className = '' }: { className?: string }) {
  return (
    <ul className={`pm-list ${className}`}>
      {PREMIUM_FEATURES.map((f) => (
        <li key={f}>
          <span className="pm-star" aria-hidden="true">★</span>
          <span>{f}</span>
        </li>
      ))}
    </ul>
  )
}
