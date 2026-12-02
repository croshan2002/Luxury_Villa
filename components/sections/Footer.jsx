import { VILLA, LAST_UPDATED } from '@/lib/content'

export default function Footer() {
  const date = new Date(LAST_UPDATED).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <footer className="footer">
      <p className="footer__mark">Villa Neela</p>
      <p>
        Sold by {VILLA.developerLegal}. {VILLA.street}, {VILLA.city}. Write to <a href={`mailto:${VILLA.email}`}>{VILLA.email}</a>
      </p>
      <p>
        Page last updated <time dateTime={LAST_UPDATED}>{date}</time>. Concept listing for a fictional property, built with Next.js, React Three Fiber and GSAP.
      </p>
    </footer>
  )
}
