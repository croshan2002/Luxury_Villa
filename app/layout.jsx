import '@fontsource/gloock/latin-400.css'
import '@fontsource-variable/hanken-grotesk/wght.css'
import './globals.css'
import { SITE_URL, VILLA } from '@/lib/content'

const title = `${VILLA.name}: 4-bedroom beach villa for sale on ECR, Chennai | ₹8.75 crore`
const description =
  'A 5,400 sq ft, 4-bedroom villa 80 m from Akkarai beach on East Coast Road, Chennai, with a 14 m infinity pool, double-height living room and courtyard. ₹8.75 crore. Walk through it in 3D and book a visit.'

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: `%s | ${VILLA.name}` },
  description,
  applicationName: VILLA.name,
  keywords: ['beach villa for sale ECR', 'villa for sale Chennai', 'Akkarai villa', 'luxury villa Chennai', '4 BHK villa ECR'],
  alternates: { canonical: '/' },
  openGraph: { type: 'website', url: '/', siteName: VILLA.name, title, description, locale: 'en_IN' },
  twitter: { card: 'summary_large_image', title, description },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  category: 'Real estate',
}

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#edf0ec' },
    { media: '(prefers-color-scheme: dark)', color: '#0d1517' },
  ],
}

const themeScript = `(function(){var t;try{t=localStorage.getItem('neela-theme')}catch(e){}
if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
document.documentElement.dataset.theme=t;})()`

export default function RootLayout({ children }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
