import json,re,hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=root/'public/generated/portfolio/data/content-profiles.json'; original=json.loads(source.read_text()); grants=(root/'src/data/open-grants.ts').read_text(); photos={}
for block in grants.split('countryIso3: ')[1:]:
 def field(key):
  m=re.search(r'\b'+key+r': "([^"]+)"',block);return m.group(1) if m else None
 match=re.match(r'"([A-Z]{3})"',block)
 if not match:continue
 code=match[1]; photo=field('imageUrl')
 if photo and (root/'public'/photo.lstrip('/')).exists():photos[code]={'path':photo.replace('.jpg','-640.webp'),'alt':field('imageAlt'),'sourceUrl':field('photoSourceUrl')}
def link(item):
 url=item.get('url','');return {'title':item['title'],'url':url} if url.startswith('https://sgp.undp.org/') else None
countries={}
for code,p in original['countries'].items():
 countries[code]={'name':p['title'],'sourceUrl':p.get('sourceUrl'),'metrics':[m for m in p.get('metrics',[]) if m.get('value') and m.get('label')],'publications':[v for i in p.get('publications',[]) if (v:=link(i))],'stories':[v for i in p.get('stories',[]) if (v:=link(i))]}
 if code in photos:countries[code]['photo']=photos[code]
result={'capturedAt':original['generatedAt'],'provenance':{'profiles':'public/generated/portfolio/data/content-profiles.json','profilesSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'photography':'src/data/open-grants.ts','boundaries':'public/generated/portfolio/geo/world-countries.geojson'},'countries':countries}
(root/'public/core/country-reference.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(countries),'country profiles;',len(photos),'original local photos; no operational records changed')
