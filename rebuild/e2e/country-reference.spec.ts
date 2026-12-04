import {test,expect} from '@playwright/test';
async function login(page:any,actor:string,route:string){const response=await page.request.post('/api/core/session',{data:{accountId:actor}});const {token}=await response.json();await page.addInitScript((value:string)=>localStorage.setItem('sgp-core-session',value),token);await page.goto(route);}
test.beforeEach(async({page,request})=>{await page.clock.setFixedTime('2026-10-21T12:00:00Z');await request.post('/api/core/__test/reset',{headers:{'x-sgp-e2e':'isolated-review-tests'}});});
test('CR01 country photography and archive facts remain distinct from workspace totals',async({page})=>{
 await login(page,'amina','/core/work?scope=country%3AKEN');
 const photo=page.getByRole('img',{name:'Community territorial governance workshop in Kenya'});await expect(photo).toBeVisible();await expect.poll(()=>photo.evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0);
 await expect(page.getByRole('link',{name:'Original Kenya country profile'})).toHaveAttribute('href',/sgp.undp.org/);
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Programme',exact:true}).click();
 const profile=page.getByRole('region',{name:'Kenya country programme reference'});await expect(profile).toContainText('July 2026 archive');await expect(profile).toContainText('13,389,671');await expect(page.locator('.programme-measures')).not.toContainText('13,389,671');
 await profile.locator('summary').click();await expect(profile.getByRole('heading',{name:'Publications',exact:true})).toBeVisible();await expect(profile.getByRole('link',{name:'Kenya Results Report (FY 2017-2023)'})).toHaveAttribute('href',/^https:\/\/sgp.undp.org\//);
});
test('CR02 changing country replaces the archive without inventing missing photography',async({page})=>{
 await login(page,'viewer','/core/programme?scope=country%3AKEN');await expect(page.getByRole('region',{name:'Kenya country programme reference'})).toBeVisible();
 await page.getByRole('button',{name:/Change workspace scope/}).click();await page.getByLabel('Find a scope').fill('Senegal');await page.getByRole('dialog').getByRole('button',{name:/^Senegal/}).click();
 const profile=page.getByRole('region',{name:'Senegal country programme reference'});await expect(profile).toBeVisible();await expect(page.getByRole('region',{name:'Kenya country programme reference'})).toHaveCount(0);await expect(profile.locator('img')).toHaveCount(0);await expect(page.getByRole('img',{name:'Senegal country boundary'})).toBeVisible();
});
test('CR03 original D3 boundaries retain accessible scoped drill-down with zoom',async({page})=>{
 await login(page,'viewer','/core/work?scope=region%3ARBA');const map=page.locator('.dashboard-world-map');await expect(map.getByRole('button',{name:'Kenya: 5 grants'})).toBeVisible();
 await map.getByRole('button',{name:'Zoom in',exact:true}).click();await expect(map.locator('.geography-zoom-layer')).toHaveAttribute('style',/1.5/);await map.getByRole('button',{name:'Reset map zoom'}).click();await expect(map.getByRole('button',{name:'Reset map zoom'})).toBeDisabled();
 const kenya=map.getByRole('button',{name:'Kenya: 5 grants'});await kenya.focus();await page.keyboard.press('Enter');await expect(page).toHaveURL(/scope=country%3AKEN/);await expect(page.getByRole('region',{name:'Kenya country programme reference'})).toBeVisible();
});
test('CR04 mobile country reference remains readable with usable resource links',async({page})=>{
 await page.setViewportSize({width:390,height:844});await login(page,'amina','/core/programme?scope=country%3AKEN');const profile=page.getByRole('region',{name:'Kenya country programme reference'});await expect(profile).toBeVisible();await profile.locator('summary').click();await expect(profile.getByRole('heading',{name:'Stories',exact:true})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:'rebuild/testing/country-assets-2026-10-22/mobile-programme.png',fullPage:true});
});
