# Villa Neela: luxury beach villa listing (Day 16)

A property page for a fictional 4-bedroom beach villa on East Coast Road, Chennai, built with **Next.js 16** (App Router), React Three Fiber + drei, GSAP ScrollTrigger + Lenis and Motion.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

Set your real domain so canonical URLs, the sitemap, OG tags and JSON-LD use it:

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com
```

## What's on the page

- **Walk through the house by scrolling**: a first-person camera follows a path from the arrival court, through the pivot door, into the double-height living room, the kitchen and dining room, the open courtyard with its tamarind, and the master suite, ending on the deck along the infinity pool, facing the sea.
  - A caption names each room and gives its area.
  - The room buttons jump straight to any room.
- **Time of day slider** (6 am to 10 pm): the sun rises over the sea and moves across the sky, the shadows move with it, and the sky changes colour. After dusk the lamps come on inside, the pool lights up and stars appear.
- The **theme toggle** sets the time too: dark mode brings the evening, light mode the afternoon.
- **The house in numbers**, room-by-room areas, location with distances, a "book a visit" form with validation (demo), FAQ and footer.
- Reduced motion turns off the camera smoothing and the sun easing.
- If WebGL fails, a still sunset replaces the walk-through and the rest of the page works.

## Techniques new on this day

| Technique | Where |
| --- | --- |
| First-person camera on a centripetal Catmull-Rom path, driven by scroll progress, with look targets blended per room | `Walker` in `components/three/Scene.jsx`, `components/sections/Walk.jsx` |
| Time-of-day lighting: sun direction from the hour, a drei `Sky` shader synced to it, warm and cool sun colour, fog colour and day/night ambient | `Daylight` in `Scene.jsx` |
| Night mode: interior point lights, emissive lamps, a glowing pool and stars, faded in as the sun sets | `Daylight` |
| A whole villa built from extents (walls, glass runs with mullions, slabs, furniture, low-poly trees) with soft shadow maps | `Villa`, `B`, `Glass`, `Tree` |

## SEO / AEO / GEO

| Item | Where |
| --- | --- |
| Server-rendered text (summary, every room, key facts, areas, distances, FAQ) | App Router; only the canvas is client-only |
| Metadata, canonical, Open Graph, Twitter, generated OG image | `app/layout.jsx`, `app/opengraph-image.jsx` |
| JSON-LD: RealEstateListing (offer in INR), SingleFamilyResidence (bedrooms, bathrooms, floor size, year built, address, geo, amenities), RealEstateAgent, WebSite, WebPage, FAQPage | `app/page.jsx` |
| `robots.txt` (AI crawlers allowed), `sitemap.xml`, `/llms.txt` | `app/robots.js`, `app/sitemap.js`, `app/llms.txt/route.js` |
| Answer-first FAQ, facts as `<dl>`, areas as tables, `<address>`, "last updated" date | components |
| Every fact in one file | `lib/content.js` |

Villa Neela and Sandline Homes are fictional; the address, price and RERA number are demo content.
