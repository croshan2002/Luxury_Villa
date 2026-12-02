import Experience from '@/components/Experience'
import { SITE_URL, VILLA, ROOMS, FAQ, LAST_UPDATED } from '@/lib/content'

function jsonLd() {
  const agent = { '@id': `${SITE_URL}/#developer` }
  const home = {
    '@type': 'SingleFamilyResidence',
    '@id': `${SITE_URL}/#villa`,
    name: VILLA.name,
    description: VILLA.summary,
    numberOfRooms: VILLA.bedrooms + 3,
    numberOfBedrooms: VILLA.bedrooms,
    numberOfBathroomsTotal: VILLA.bathrooms,
    floorSize: { '@type': 'QuantitativeValue', value: VILLA.builtSqft, unitCode: 'FTK' },
    yearBuilt: VILLA.completed,
    address: { '@type': 'PostalAddress', streetAddress: VILLA.street, addressLocality: VILLA.city, addressRegion: VILLA.region, postalCode: VILLA.postcode, addressCountry: VILLA.country },
    geo: { '@type': 'GeoCoordinates', latitude: VILLA.geo.lat, longitude: VILLA.geo.lng },
    amenityFeature: [
      { '@type': 'LocationFeatureSpecification', name: 'Infinity pool', value: `${VILLA.poolM} m` },
      { '@type': 'LocationFeatureSpecification', name: 'Covered parking', value: VILLA.parking },
      { '@type': 'LocationFeatureSpecification', name: 'Open-to-sky courtyard', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Distance to beach', value: '80 m' },
      ...ROOMS.filter((r) => r.sqft).map((r) => ({ '@type': 'LocationFeatureSpecification', name: r.name, value: `${r.sqft} sq ft` })),
    ],
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'RealEstateAgent',
        '@id': `${SITE_URL}/#developer`,
        name: VILLA.developer,
        legalName: VILLA.developerLegal,
        url: SITE_URL,
        telephone: VILLA.phone,
        email: VILLA.email,
        address: { '@type': 'PostalAddress', addressLocality: VILLA.city, addressRegion: VILLA.region, addressCountry: VILLA.country },
      },
      home,
      {
        '@type': 'RealEstateListing',
        '@id': `${SITE_URL}/#listing`,
        name: `${VILLA.name}, 4-bedroom beach villa for sale on ECR, Chennai`,
        url: SITE_URL,
        datePosted: LAST_UPDATED,
        image: [`${SITE_URL}/opengraph-image`],
        about: { '@id': `${SITE_URL}/#villa` },
        offers: { '@type': 'Offer', price: VILLA.price, priceCurrency: 'INR', availability: 'https://schema.org/InStock', seller: agent, businessFunction: 'http://purl.org/goodrelations/v1#Sell' },
      },
      { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: VILLA.name, publisher: agent, inLanguage: 'en-IN' },
      { '@type': 'WebPage', '@id': `${SITE_URL}/#webpage`, url: SITE_URL, name: `${VILLA.name}: beach villa for sale on ECR`, isPartOf: { '@id': `${SITE_URL}/#website` }, about: { '@id': `${SITE_URL}/#listing` }, dateModified: LAST_UPDATED, inLanguage: 'en-IN' },
      { '@type': 'FAQPage', '@id': `${SITE_URL}/#faq`, mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  }
}

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd()).replace(/</g, '\\u003c') }} />
      <Experience />
    </>
  )
}
