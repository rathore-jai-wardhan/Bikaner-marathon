import type { Metadata } from 'next'
import PremiumLive from '../../components/premium_live'
import { PremiumFeatureList } from '../../components/premium_feature_list'
import './premium.css'

export const metadata: Metadata = {
  title: 'Premium | Bikaji Bikaner Marathon',
  description: 'Upgrade to Premium, or register directly as a Premium runner, at the Bikaji Bikaner Marathon.',
}

// Static page (opens instantly). The heading, slot count and forms live in components/premium_live.tsx.
export default function PremiumPage() {
  return (
    <main className="pm-page">
      <PremiumLive />

      <section className="pm-features" aria-labelledby="pm-feat-title">
        <h2 id="pm-feat-title">Your Premium experience at the inaugural Bikaner Marathon</h2>
        <div className="pm-feat-grid">
          <figure className="pm-photo">
            <img src="/premium/restaurant.webp" width={1100} height={1375} alt="The restaurant at Laxmi Niwas Palace" loading="lazy" />
            <figcaption>Breakfast at the Laxmi Niwas Palace</figcaption>
          </figure>
          <PremiumFeatureList />
        </div>
      </section>
    </main>
  )
}
