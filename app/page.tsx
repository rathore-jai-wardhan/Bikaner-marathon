import Hero from '@/components/hero'
import AboutUs from '@/components/about_us'
import Partners from '@/components/partners'
import PrizePool from '@/components/prize_pool'
import Sponsors from '@/components/sponsors'
import RaceCountdown from '@/components/race_countdown'

// Header and footer come from app/layout.tsx, so they appear on every page
export default function Home() {
  return (
    <main>
      <Hero />
      <RaceCountdown />
      <AboutUs />
      <Sponsors />
      <PrizePool />
      <Partners />
    </main>
  )
}
