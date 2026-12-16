// Partner logos, shown in circles. Logo files live in public/partners/.
// To add, remove or reorder a partner, edit this list.
// fill: true = a round logo that fills the whole circle. zoom: true = less white space around the logo.
const partners = [
  { name: 'Bikaner Development Authority', logo: '/partners/bda-trim.webp', zoom: true },
  { name: 'Bikaner Police', logo: '/partners/police.webp', fill: true },
  { name: 'Indian Army', logo: '/partners/indian-army.webp', fill: true },
  { name: 'Bikaner Tourism', logo: '/partners/tourism.webp' },
  { name: 'Bikaner Forest Department', logo: '/partners/forest-trim.webp', zoom: true },
  { name: 'Bikaner Nagar Nigam', logo: '/partners/nagar-nigam-trim.webp', zoom: true },
]

export default function Partners() {
  return (
    <section className="bm-band">
      <div className="bm-wrap bm-center">
        <h2 className="bm-eyebrow">Supported by</h2>
        <div className="bm-partners">
          {partners.map((p) => (
            <figure key={p.name} className="bm-partner">
              <div className={`bm-pcircle${p.fill ? ' bm-pfill' : ''}${p.zoom ? ' bm-pzoom' : ''}`}>
                <img src={p.logo} alt={p.name} width={160} height={160} decoding="async" />
              </div>
              <figcaption>{p.name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}
