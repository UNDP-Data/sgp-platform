import { useEffect, useMemo, useState } from 'react';
import { geoCentroid, geoGraticule10, geoMercator, geoNaturalEarth1, geoPath } from 'd3';
import type { CountryCollection } from '../shared/geography';
import './records-design.css';

let boundaryRequest: Promise<CountryCollection> | null = null;
function useBoundaries() {
  const [data, setData] = useState<CountryCollection | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    boundaryRequest ||= fetch(`${import.meta.env.BASE_URL}generated/portfolio/geo/world-countries.geojson`).then(response => {
      if (!response.ok) throw new Error('Map unavailable');
      return response.json() as Promise<CountryCollection>;
    });
    boundaryRequest.then(value => { if (active) setData(value); }).catch(() => { boundaryRequest = null; if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  return { data, failed };
}

export function ProjectGeography({ countryCode, countryName, location }: {
  countryCode: string; countryName: string;
  location: { name: string; latitude: number | null; longitude: number | null; sensitive: boolean };
}) {
  const { data, failed } = useBoundaries();
  const country = data?.features.find(feature => feature.properties.iso3 === countryCode);
  const projection = useMemo(() => country ? geoMercator().rotate([-geoCentroid(country)[0], 0]).fitExtent([[40, 30], [600, 350]], country) : null, [country]);
  const path = projection ? geoPath(projection) : null;
  const showPoint = !location.sensitive && location.latitude !== null && location.longitude !== null;
  const point = projection && showPoint ? projection([location.longitude!, location.latitude!]) : null;
  const visiblePoint = point && point[0] >= 0 && point[0] <= 640 && point[1] >= 0 && point[1] <= 380;
  return <div className="project-geography">
    <div className="geography-canvas">
      {country && path ? <svg viewBox="0 0 640 380" role="img" aria-label={`${countryName}${showPoint ? ` — ${location.name || 'project location'}` : ' country boundary'}`}>
        <defs><pattern id={`map-grid-${countryCode}`} width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="#dce7ef" strokeWidth=".7"/></pattern></defs>
        <rect width="640" height="380" fill={`url(#map-grid-${countryCode})`}/>
        <path d={path(country) || ''} fill="#d7e1ee" stroke="#7d94af" strokeWidth="1.5"/>
        {visiblePoint && <g transform={`translate(${point[0]},${point[1]})`}><circle r="18" fill="#3454d1" opacity=".12"/><circle r="8" fill="#3454d1" stroke="white" strokeWidth="3"/></g>}
        <text x="24" y="354" className="geography-country-label">{countryName.toUpperCase()}</text>
      </svg> : <p className="muted" role="status">{failed || data ? 'Country map unavailable' : 'Loading map…'}</p>}
    </div>
    <dl className="location-facts"><div><dt>Location</dt><dd>{location.name || countryName}</dd></div><div><dt>Coordinates</dt><dd>{location.sensitive ? 'Precise location restricted' : showPoint ? `${location.latitude!.toFixed(4)}, ${location.longitude!.toFixed(4)}` : 'Coordinates not recorded'}</dd></div></dl>
  </div>;
}

export function PortfolioGeography({ countries, selected, onSelect, fitAssigned = false }: { countries: { code: string; name: string; count: number }[]; selected: string; onSelect: (code: string) => void; fitAssigned?: boolean }) {
  const { data, failed } = useBoundaries();
  const [zoom,setZoom]=useState(1);
  const scopeKey=countries.map(country=>country.code).sort().join(',');
  useEffect(()=>setZoom(1),[scopeKey,fitAssigned]);
  const path = useMemo(() => {
    const projection=geoNaturalEarth1().scale(144).translate([450,230]);
    const features=fitAssigned?data?.features.filter(feature=>countries.some(country=>country.code===feature.properties.iso3)):undefined;
    if(features?.length)projection.fitExtent([[45,30],[855,420]],{type:'FeatureCollection',features});
    return geoPath(projection);
  }, [data,fitAssigned,countries]);
  return <div className="portfolio-geography country-map">
    <div className="geography-controls" role="group" aria-label="Map controls"><button aria-label="Zoom out" disabled={zoom<=1} onClick={()=>setZoom(value=>Math.max(1,value/1.5))}>−</button><button aria-label="Reset map zoom" disabled={zoom===1} onClick={()=>setZoom(1)}>Reset</button><button aria-label="Zoom in" disabled={zoom>=4} onClick={()=>setZoom(value=>Math.min(4,value*1.5))}>+</button></div>
    <svg viewBox="0 0 900 450" role="group" aria-label="Projects by country"><title>Projects by country. Select an assigned country to filter.</title>
      <g className="geography-zoom-layer" style={{transform:`scale(${zoom})`}}>
      <path d={path(geoGraticule10()) || ''} fill="none" stroke="#e5ebf1" strokeWidth=".65"/>
      {data?.features.map(feature => {
        const country = countries.find(item => item.code === feature.properties.iso3);
        const toggle = () => country && onSelect(selected === country.code ? '' : country.code);
        return <path key={feature.properties.iso3} d={path(feature) || ''} fill={country ? selected === country.code ? '#203a9b' : '#6b83dc' : '#dfe5eb'} stroke={selected === country?.code ? '#17252f' : '#ffffff'} strokeWidth={selected === country?.code ? 1.5 : .7} tabIndex={country ? 0 : undefined} role={country ? 'button' : undefined} aria-label={country ? `${country.name}: ${country.count} grants` : undefined} aria-pressed={country ? selected === country.code : undefined} onClick={toggle} onKeyDown={event => { if (country && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); toggle(); } }}><title>{feature.properties.name}{country ? `: ${country.count} grants` : ''}</title></path>;
      })}
      </g>
    </svg>
    {!data && <p className="muted" role="status">{failed ? 'Map unavailable. Choose a country below.' : 'Loading map…'}</p>}
    <div className="map-legend">{countries.map(country => <button key={country.code} className={selected === country.code ? 'selected' : ''} aria-pressed={selected === country.code} onClick={() => onSelect(selected === country.code ? '' : country.code)}><span/>{country.name}<strong>{country.count}</strong></button>)}</div>
  </div>;
}
