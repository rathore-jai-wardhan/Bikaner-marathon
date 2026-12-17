import type { Metadata } from 'next'
import PremiumLive from '../../components/premium_live'
import { PremiumFeatureList } from '../../components/premium_feature_list'
import './premium.css'

export const metadata: Metadata = {
  title: 'Premium Add-on | Bikaji Bikaner Marathon',
  description: 'Upgrade your Bikaji Bikaner Marathon registration with the Premium Add-on.',
}

// Static page (opens instantly). The slot count and form live in components/premium_live.tsx.
export default function PremiumPage() {
  return (
    <main className="pm-page">
      <section className="pm-top">
        <div className="pm-ex">★ EXCLUSIVE ★</div>
        <h1>Premium Add-on</h1>
        <p className="pm-sub">
          Already registered? Upgrade your race to Premium. What you paid for your race is taken off the ₹2,999 price.
        </p>
      </section>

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
