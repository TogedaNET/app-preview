/**
 * The place on a map. `exact` draws the venue with a pin and offers directions; without it the
 * embed only centres on the area, and the caller must pass a coarse point (`lib/geo/coarse.ts`) —
 * the venue's own coordinates must never reach a viewer who may not see the address.
 */
export default function LocationMap({
  lat,
  lon,
  exact,
  apiKey,
}: {
  lat: number;
  lon: number;
  exact: boolean;
  apiKey: string | undefined;
}) {
  const embedSrc = exact
    ? `https://www.google.com/maps/embed/v1/place?key=${apiKey}&q=${lat},${lon}&zoom=15`
    : `https://www.google.com/maps/embed/v1/view?key=${apiKey}&center=${lat},${lon}&zoom=13`;

  const iframe = (
    <iframe
      src={embedSrc}
      title="Location map"
      className="h-48 w-full rounded-xl border-0 opacity-90"
      loading="lazy"
      allowFullScreen
    />
  );

  if (!exact) return <div className="overflow-hidden rounded-xl">{iframe}</div>;

  return (
    <a
      // Coordinates pin the exact spot; Google Maps reverse-geocodes the street name itself.
      href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`}
      target="_blank"
      rel="noopener noreferrer"
      className="block cursor-pointer overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      aria-label="Open in Google Maps"
    >
      {iframe}
    </a>
  );
}
