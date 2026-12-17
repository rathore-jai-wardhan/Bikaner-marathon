// Shown on /register once registrations close (switch in lib/registration_status.ts).
export default function RegistrationsClosed() {
  return (
    <main className="rcl">
      <picture>
        <source media="(max-width: 700px)" srcSet="/closed/runners-mobile.webp" />
        <img className="rcl-bg" src="/closed/runners.webp" alt="" width={1440} height={1585} />
      </picture>
      <div className="rcl-shade" aria-hidden="true" />

      <div className="rcl-content">
        <div className="rcl-eyebrow">Bikaji Bikaner Marathon 2026</div>
        <h1 className="rcl-title">Registrations are closed</h1>
        <p className="rcl-text">
          We couldn't be more grateful for the overwhelming response to the inaugural edition of the Bikaner Marathon.
          Thank you for your support and enthusiasm! 
        </p>
        <p className="rcl-date">See you at the BIB expo on 26th December at Junagarh fort (Timing: 11:00 AM - 05:00 PM).</p>
      </div>
    </main>
  )
}
