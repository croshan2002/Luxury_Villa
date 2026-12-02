// Every fact on the page, in the JSON-LD and in llms.txt comes from this file.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.example.com').replace(/\/$/, '')
export const LAST_UPDATED = '2026-12-02'

export const VILLA = {
  name: 'Villa Neela',
  developer: 'Sandline Homes',
  developerLegal: 'Sandline Homes Pvt. Ltd.',
  summary:
    'Villa Neela is a 4-bedroom beachside villa for sale on East Coast Road, Chennai, 80 metres from the sea at Akkarai. It has 5,400 sq ft built up on a 9,600 sq ft plot, a double-height living room that opens onto a 14-metre infinity pool, and a planted central courtyard. The asking price is ₹8.75 crore.',
  price: 87500000,
  priceText: '₹8.75 crore',
  plotSqft: 9600,
  builtSqft: 5400,
  bedrooms: 4,
  bathrooms: 5,
  poolM: 14,
  parking: 3,
  facing: 'East, towards the sea',
  completed: 2026,
  street: 'Plot 18, Sea Shell Avenue, Akkarai, East Coast Road',
  city: 'Chennai',
  region: 'Tamil Nadu',
  postcode: '600119',
  country: 'IN',
  geo: { lat: 12.8746, lng: 80.2489 },
  phone: '+91 44 4600 8800',
  phoneDisplay: '044 4600 8800',
  email: 'neela@sandline.example',
  rera: 'TN/29/Layout/0418/2025 (demo)',
}

// The walk: each room is a stretch of the scroll (from..to, 0–1).
export const ROOMS = [
  { id: 'arrival', name: 'Arrival court', from: 0, to: 0.12, sqft: null, text: 'A walled forecourt with a frangipani, a pivot door in teak and parking for three cars to the side.' },
  { id: 'living', name: 'Living room', from: 0.12, to: 0.32, sqft: 820, text: 'Six metres high, with a 12-metre glass wall that slides away completely to the pool deck.' },
  { id: 'kitchen', name: 'Kitchen and dining', from: 0.32, to: 0.47, sqft: 540, text: 'An island kitchen with a separate wet kitchen behind, and a ten-seat dining table under a skylight.' },
  { id: 'courtyard', name: 'Courtyard', from: 0.47, to: 0.6, sqft: 380, text: 'Open to the sky, planted with a tamarind and lined with Athangudi tiles. Every bedroom looks onto it.' },
  { id: 'suite', name: 'Master suite', from: 0.6, to: 0.78, sqft: 610, text: 'Bedroom, walk-in wardrobe and a bathroom with a garden shower, opening straight onto the deck.' },
  { id: 'deck', name: 'Pool deck and sea', from: 0.78, to: 1, sqft: 1150, text: 'A 14-metre infinity pool that lines up with the horizon. The beach is 80 metres past the garden gate.' },
]

export const FACTS = [
  ['Asking price', '₹8.75 crore'],
  ['Built-up area', '5,400 sq ft'],
  ['Plot', '9,600 sq ft'],
  ['Bedrooms', '4, all en suite'],
  ['Bathrooms', '5'],
  ['Pool', '14 m infinity edge'],
  ['Parking', '3 cars, covered'],
  ['Facing', 'East, towards the sea'],
  ['Completed', '2026'],
]

export const NEARBY = [
  ['Akkarai beach', '80 m'],
  ['East Coast Road', '400 m'],
  ['Sholinganallur IT corridor', '6 km'],
  ['Chennai airport', '28 km'],
  ['Mahabalipuram', '33 km'],
]

export const FAQ = [
  {
    q: 'How much does Villa Neela cost?',
    a: 'The asking price is ₹8.75 crore. Stamp duty and registration in Tamil Nadu add about 9% of the guideline value, and the price includes the pool, landscaping and three covered parking spaces.',
  },
  {
    q: 'How big is the villa?',
    a: '5,400 sq ft built up on a 9,600 sq ft plot, with 4 bedrooms, 5 bathrooms, a double-height living room, a courtyard and a 14-metre pool.',
  },
  {
    q: 'How far is Villa Neela from the beach?',
    a: 'About 80 metres. A gate at the end of the garden opens onto a lane that leads to Akkarai beach.',
  },
  {
    q: 'Is the villa ready to move in?',
    a: 'Yes. It was completed in 2026 and has its completion certificate. Furniture shown in the walk-through is indicative and not included.',
  },
  {
    q: 'Can I visit the villa?',
    a: 'Yes, by appointment, every day from 10 am to 6 pm. Call 044 4600 8800 or use the form on this page. Sunset visits can be arranged.',
  },
  {
    q: 'Does the villa flood in the monsoon?',
    a: 'The plinth is 1.2 metres above road level and the site drains to a recharge pit. Ask us for the drainage drawings and check the area’s history with your own advisers before you buy.',
  },
  {
    q: 'Can I get a home loan for this villa?',
    a: 'Yes. Major banks lend on completed villas with clear title. We can share the title documents and approvals with your bank on request.',
  },
]
