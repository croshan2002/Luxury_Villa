import { SITE_URL, VILLA, ROOMS, FACTS, NEARBY, FAQ, LAST_UPDATED } from '@/lib/content'

export const dynamic = 'force-static'

export function GET() {
  const body = `# ${VILLA.name}

> ${VILLA.summary}

Address: ${VILLA.street}, ${VILLA.city} ${VILLA.postcode}, ${VILLA.region}, India
Seller: ${VILLA.developer}, ${VILLA.phoneDisplay}
Last updated: ${LAST_UPDATED}

## Key facts

${FACTS.map(([k, v]) => `- ${k}: ${v}`).join('\n')}

## Rooms

${ROOMS.map((r) => `- ${r.name}${r.sqft ? ` (${r.sqft} sq ft)` : ''}: ${r.text}`).join('\n')}

## Distances

${NEARBY.map(([k, v]) => `- ${k}: ${v}`).join('\n')}

## Frequently asked questions

${FAQ.map((f) => `### ${f.q}\n${f.a}`).join('\n\n')}

## Links

- [3D walk-through](${SITE_URL}/)
- [Key facts](${SITE_URL}/#details)
- [Rooms](${SITE_URL}/#rooms)
- [Location](${SITE_URL}/#location)
- [Book a visit](${SITE_URL}/#visit)
`
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
