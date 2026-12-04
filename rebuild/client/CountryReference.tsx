import { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import './country-reference.css';

type Link = { title:string; url:string };
type Country = { name:string; sourceUrl:string; metrics:{label:string;value:string}[]; photo?:{path:string;alt:string;sourceUrl:string}; publications:Link[]; stories:Link[] };
type Catalogue = { capturedAt:string; countries:Record<string,Country> };
let request:Promise<Catalogue>|undefined;
export function useCountryReference(code:string){
 const [catalogue,setCatalogue]=useState<Catalogue>();
 useEffect(()=>{let active=true;request||=fetch(`${import.meta.env.BASE_URL}core/country-reference.json`).then(r=>{if(!r.ok)throw Error('Country reference unavailable');return r.json();});request.then(value=>{if(active)setCatalogue(value);}).catch(()=>{request=undefined;});return()=>{active=false;};},[]);
 return {country:catalogue?.countries[code],capturedAt:catalogue?.capturedAt};
}
const safeUrl=(url?:string)=>url?.startsWith('https://sgp.undp.org/')?url:undefined;
/** Public archive context stays separate from scoped operational totals and current contacts. */
export function CountryReference({code,compact=false}:{code:string;compact?:boolean}){
 const {country,capturedAt}=useCountryReference(code);
 if(!country)return null;
 const start=country.metrics.find(m=>m.label==='Start Year');
 const date=capturedAt?new Date(capturedAt).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'}):'';
 const metrics=country.metrics.filter(m=>m.label!=='Start Year');
 return <section className={`country-reference${compact?' compact':''}${country.photo?' has-photo':''}`} aria-label={`${country.name} country programme reference`}>
  {!compact&&country.photo&&<figure className="country-reference-photo"><img src={`${import.meta.env.BASE_URL}${country.photo.path.replace(/^\//,'')}`} alt={country.photo.alt} loading="lazy" width="640" height="360"/><figcaption><a href={safeUrl(country.photo.sourceUrl)} target="_blank" rel="noreferrer">SGP · {country.name}<ArrowUpRight size={13}/></a></figcaption></figure>}
  <div className="country-reference-heading"><div><span className="eyebrow">Country programme</span>{start&&<strong>SGP since {start.value}</strong>}</div><a className="text-link" href={safeUrl(country.sourceUrl)} target="_blank" rel="noreferrer" aria-label={`Original ${country.name} country profile`}>Country profile<ArrowUpRight size={15}/></a></div>
  {!compact&&<><div className="country-reference-source">{date} archive</div><dl className="country-reference-metrics">{metrics.map(m=><div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>)}</dl>{(country.publications.length>0||country.stories.length>0)&&<details className="country-reference-resources"><summary>Country resources <span>{country.publications.length+country.stories.length}</span></summary><div>{[['Publications',country.publications],['Stories',country.stories]].map(([label,items])=>{const links=items as Link[];return links.length>0&&<section key={label as string}><h3>{label as string}</h3>{links.map((item,index)=><a key={`${item.url}-${index}`} href={safeUrl(item.url)} target="_blank" rel="noreferrer"><span>{item.title}</span><ArrowUpRight size={15}/></a>)}</section>;})}</div></details>}</>}
 </section>;
}
