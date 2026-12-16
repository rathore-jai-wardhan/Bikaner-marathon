// "Our Sponsors" and "Our Partners" on the home page (below About). Logos live in public/sponsors/.
// Tiers: 1 = sponsors (top block, one below the other, each slightly smaller than the one above),
// 2 = key partners, 3 = other partners.
// To add, remove or reorder a partner, edit this list.
// Partners with the same `pair` always stay side by side on one line.
const SPONSORS = [
  { tier: 1, role: 'Title Sponsor', name: 'Bikaji', logo: '/sponsors/bikaji.webp' },
  { tier: 1, role: 'Powered By', name: 'BNP Interiors', logo: '/sponsors/bnp-interiors.webp' },
  { tier: 1, role: 'Co-powered By', name: 'Winsome', logo: '/sponsors/winsome.webp' },
  { tier: 1, role: 'Co-powered By', name: 'Rotary Club Bikaner Midtown', logo: '/sponsors/rotary-midtown.webp' },
  { tier: 2, role: 'Hydration Partner', name: 'Fast&Up', logo: '/sponsors/fast-and-up.webp' },
  { tier: 2, role: 'Protein Partner', name: 'Max Protein', logo: '/sponsors/max-protein.webp' },
  { tier: 3, role: 'Outdoor Partner', name: 'Saangari Ads', logo: '/sponsors/saangari.webp', pair: 'outdoor-health' },
  { tier: 3, role: 'Healthcare Partner', name: 'Apex Hospitals', logo: '/sponsors/apex-hospitals.webp', pair: 'outdoor-health' },
  { tier: 3, role: 'Gym Partner', name: 'Endurance', logo: '/sponsors/endurance.webp', pair: 'gym' },
  { tier: 3, role: 'Gym Partner', name: 'Ace Fitness', logo: '/sponsors/ace-fitness.webp', pair: 'gym' },
]

type Sponsor = { tier: number; role: string; name: string; logo: string; pair?: string }

function Card({ s }: { s: Sponsor }) {
  return (
    <figure className="sp-card">
      <figcaption className="sp-role">{s.role}</figcaption>
      <div className="sp-logo">
        <img src={s.logo} alt={s.name} loading="lazy" />
      </div>
    </figure>
  )
}

// Group a tier's partners: singles stay single, partners sharing a `pair` go into one box
function groups(list: Sponsor[]) {
  const out: Sponsor[][] = []
  for (const s of list) {
    const prev = out[out.length - 1]
    if (s.pair && prev && prev[0].pair === s.pair) prev.push(s)
    else out.push([s])
  }
  return out
}

export default function Sponsors() {
  return (
    <section className="sp" aria-label="Our sponsors and partners">
      <div className="bm-wrap bm-center">
        <h2 className="bm-h2">Our Sponsors</h2>
        {[1].map((tier) => (
          <div key={tier} className={`sp-row sp-t${tier}`}>
            {SPONSORS.filter((s) => s.tier === tier).map((s) => (
              <Card key={s.name} s={s} />
            ))}
          </div>
        ))}

        <h2 className="bm-h2 sp-h2-next">Our Partners</h2>
        {[2, 3].map((tier) => (
          <div key={tier} className={`sp-row sp-t${tier}`}>
            {groups(SPONSORS.filter((s) => s.tier === tier)).map((g) =>
              g.length > 1 ? (
                <div key={g[0].name} className="sp-pair">
                  {g.map((s) => (
                    <Card key={s.name} s={s} />
                  ))}
                </div>
              ) : (
                <Card key={g[0].name} s={g[0]} />
              )
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
