import { FACTS, NEARBY, ROOMS, VILLA } from '@/lib/content'

export default function Details() {
  return (
    <>
      <section id="details" className="band" aria-labelledby="details-title">
        <div className="band__head">
          <h2 id="details-title" className="h2">
            The house in numbers
          </h2>
          <p className="lede">Built by {VILLA.developer} and completed in {VILLA.completed}. Furniture in the walk-through is indicative.</p>
        </div>
        <dl className="facts">
          {FACTS.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="rooms" className="band band--split" aria-labelledby="rooms-title">
        <div className="band__head">
          <h2 id="rooms-title" className="h2">
            Room by room
          </h2>
          <p className="lede">Carpet areas of the main spaces. Three further bedrooms of 260 to 310 sq ft each open onto the courtyard.</p>
        </div>
        <table className="rooms-table">
          <caption className="sr-only">Rooms and areas</caption>
          <tbody>
            {ROOMS.filter((r) => r.sqft).map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  {r.name}
                  <span>{r.text}</span>
                </th>
                <td>{r.sqft.toLocaleString('en-IN')} sq ft</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section id="location" className="band band--split" aria-labelledby="loc-title">
        <div className="band__head">
          <h2 id="loc-title" className="h2">
            Where it is
          </h2>
          <address className="addr">
            {VILLA.street}
            <br />
            {VILLA.city} {VILLA.postcode}, {VILLA.region}
          </address>
          <a className="link" href={`https://www.openstreetmap.org/?mlat=${VILLA.geo.lat}&mlon=${VILLA.geo.lng}#map=16/${VILLA.geo.lat}/${VILLA.geo.lng}`} target="_blank" rel="noopener">
            Open in a map
          </a>
        </div>
        <table className="rooms-table">
          <caption className="sr-only">Distances from the villa</caption>
          <tbody>
            {NEARBY.map(([k, v]) => (
              <tr key={k}>
                <th scope="row">{k}</th>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}
