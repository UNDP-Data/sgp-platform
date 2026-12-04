import { describe, expect, it } from 'vitest';
import { checkCountryPoint, pointInCountryGeometry, type CountryCollection } from '../shared/geography';
import { countryLocationCheck } from '../server/geography';

describe('project country checks', () => {
  it('checks actual retained boundaries and does not call unknown or missing coordinates valid', () => {
    expect(countryLocationCheck('KEN', -1.286, 36.817).status).toBe('inside');
    expect(countryLocationCheck('GEO', -1.286, 36.817).status).toBe('outside');
    expect(countryLocationCheck('KEN', 0, 0).status).toBe('outside');
    expect(countryLocationCheck('ZZZ', 0, 0).status).toBe('unknown');
    expect(countryLocationCheck('KEN', null, null).status).toBe('missing');
    expect(countryLocationCheck('KEN', 91, 190).status).toBe('invalid');
  });
  it('handles holes, edges and island polygons', () => {
    const country: CountryCollection = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { iso3: 'TEST', name: 'Test country' }, geometry: { type: 'MultiPolygon', coordinates: [[[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]], [[[20, 20], [25, 20], [25, 25], [20, 25], [20, 20]]]] } }] };
    expect(checkCountryPoint(country, 'TEST', 1, 1).status).toBe('inside');
    expect(checkCountryPoint(country, 'TEST', 5, 5).status).toBe('outside');
    expect(checkCountryPoint(country, 'TEST', 22, 22).status).toBe('inside');
    expect(checkCountryPoint(country, 'TEST', 0, 0).status).toBe('inside');
  });
  it('recognizes an antimeridian polygon without treating the rest of the world as inside', () => {
    const geometry = { type: 'Polygon' as const, coordinates: [[[-170, -10], [170, -10], [170, 10], [-170, 10], [-170, -10]]] as [number, number][][] };
    expect(pointInCountryGeometry([179, 0], geometry)).toBe(true);
    expect(pointInCountryGeometry([-179, 0], geometry)).toBe(true);
    expect(pointInCountryGeometry([0, 0], geometry)).toBe(false);
  });
});
