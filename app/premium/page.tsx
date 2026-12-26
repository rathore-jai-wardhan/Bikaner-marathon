import type { Metadata } from 'next'
import RegistrationsClosed from '../../components/registrations_closed'
import './premium.css'

export const metadata: Metadata = {
  title: 'Registrations Closed | Bikaji Bikaner Marathon',
  description: 'Registrations for the Bikaner Marathon 2026 are closed. Thank you for your support.',
}

export default function PremiumPage() {
  return <RegistrationsClosed />
}
