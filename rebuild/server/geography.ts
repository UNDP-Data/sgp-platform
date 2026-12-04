import { readFileSync } from 'node:fs';
import path from 'node:path';
import { checkCountryPoint, type CountryCollection, type LocationCheck } from '../shared/geography';

let countries: CountryCollection | undefined;
export function countryLocationCheck(countryCode: string, latitude: number | null, longitude: number | null): LocationCheck {
  if (!countries) {
    try { countries = JSON.parse(readFileSync(path.resolve('public/generated/portfolio/geo/world-countries.geojson'), 'utf8')) as CountryCollection; }
    catch { return checkCountryPoint({ type: 'FeatureCollection', features: [] }, countryCode, latitude, longitude); }
  }
  return checkCountryPoint(countries, countryCode, latitude, longitude);
}
