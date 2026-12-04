export type Position = [number, number];
export type CountryGeometry = { type: 'Polygon'; coordinates: Position[][] } | { type: 'MultiPolygon'; coordinates: Position[][][] };
export type CountryFeature = { type: 'Feature'; properties: { iso3?: string; name?: string }; geometry: CountryGeometry | null };
export type CountryCollection = { type: 'FeatureCollection'; features: CountryFeature[] };
export type LocationCheck = { status: 'inside' | 'outside' | 'unknown' | 'missing' | 'invalid'; countryCode: string; reason: string };

/** Longitude unwrapping handles country polygons crossing the antimeridian. */
function inRing(point: Position, ring: Position[]): boolean {
  if (ring.length < 3) return false;
  const vertices: Position[] = [];
  for (const [longitude, latitude] of ring) {
    let x = longitude; const previous = vertices.at(-1)?.[0];
    if (previous !== undefined) { while (x - previous > 180) x -= 360; while (x - previous < -180) x += 360; }
    vertices.push([x, latitude]);
  }
  const center = vertices.reduce((sum, vertex) => sum + vertex[0], 0) / vertices.length;
  const x = point[0] + 360 * Math.round((center - point[0]) / 360); const y = point[1];
  let inside = false;
  for (let index = 0, previous = vertices.length - 1; index < vertices.length; previous = index++) {
    const [xi, yi] = vertices[index], [xj, yj] = vertices[previous];
    const cross = (x - xi) * (yj - yi) - (y - yi) * (xj - xi);
    if (Math.abs(cross) < 1e-10 && x >= Math.min(xi, xj) && x <= Math.max(xi, xj) && y >= Math.min(yi, yj) && y <= Math.max(yi, yj)) return true;
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function pointInCountryGeometry(point: Position, geometry: CountryGeometry): boolean {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some(polygon => polygon.length > 0 && inRing(point, polygon[0]) && !polygon.slice(1).some(hole => inRing(point, hole)));
}

export function checkCountryPoint(collection: CountryCollection, countryCode: string, latitude: number | null, longitude: number | null): LocationCheck {
  if (latitude === null || longitude === null) return { status: 'missing', countryCode, reason: 'Coordinates not recorded.' };
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return { status: 'invalid', countryCode, reason: 'Latitude must be −90 to 90 and longitude −180 to 180.' };
  const country = collection.features.find(feature => feature.properties.iso3 === countryCode);
  if (!country?.geometry) return { status: 'unknown', countryCode, reason: 'Country boundary unavailable.' };
  return pointInCountryGeometry([longitude, latitude], country.geometry) ? { status: 'inside', countryCode, reason: 'Within the project country.' } : { status: 'outside', countryCode, reason: `Outside ${country.properties.name || countryCode}. Confirm the location or record an exception.` };
}
