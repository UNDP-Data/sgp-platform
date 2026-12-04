import {describe,it,expect} from 'vitest';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'));
const catalogue=read('public/core/country-reference.json');
const original=read('public/generated/portfolio/data/content-profiles.json');
describe('Original country asset integration',()=>{
 it('preserves every archived country and original metric with a traceable source',()=>{
  expect(Object.keys(catalogue.countries).sort()).toEqual(Object.keys(original.countries).sort());
  expect(catalogue.capturedAt).toBe(original.generatedAt);
  expect(catalogue.provenance.profilesSha256).toBe(createHash('sha256').update(readFileSync(catalogue.provenance.profiles)).digest('hex'));
  for(const [code,profile] of Object.entries(catalogue.countries) as [string,any][]){expect(profile.metrics).toEqual(original.countries[code].metrics.filter((m:any)=>m.label&&m.value));expect(profile).not.toHaveProperty('contacts');}
 });
 it('uses existing local photographs and official source links without prototype grant records',()=>{
  let photos=0;for(const profile of Object.values(catalogue.countries) as any[]){
   expect(profile).not.toHaveProperty('deadline');
   if(profile.photo){photos++;expect(existsSync(`public${profile.photo.path}`)).toBe(true);expect(profile.photo.alt).toBeTruthy();expect(profile.photo.sourceUrl).toMatch(/^https:\/\/sgp.undp.org\//);}
   for(const item of [...profile.stories,...profile.publications])expect(item.url).toMatch(/^https:\/\/sgp.undp.org\//);
  }expect(photos).toBe(10);
 });
 it('retains the original world boundary source covering profile countries',()=>{
  const geo=read(catalogue.provenance.boundaries);expect(geo.features.length).toBe(249);const codes=new Set(geo.features.map((f:any)=>f.properties.iso3));for(const code of ['KEN','SEN','PER','GEO','NPL','FJI'])expect(codes.has(code)).toBe(true);
 });
});
