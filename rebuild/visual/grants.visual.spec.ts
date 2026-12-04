import { test, expect } from '@playwright/test';
import { authenticate, capture, type Scenario, type VisualContext, type ViewportName } from './harness';

// Run separately with SGP_VISUAL_OUTPUT set to the grants-visual evidence folder.
// This catalogue does not alter the comprehensive capture run or its manifest.
const scenarios:Scenario[]=[
  {id:'grants-all',family:'Unified Grants',title:'All assigned grants · first page',route:'/core/grants?scope=all',actor:'viewer',viewports:['desktop','mobile','tablet'],check:async({page})=>{
    await expect(page.getByRole('heading',{name:'Grants',exact:true})).toBeVisible();
    await expect(page.locator('.grants-register .result-count')).toHaveText('33 grants · 36 applications');
    await expect(page.locator('[data-grant-case]')).toHaveCount(25);
    await expect(page.getByRole('navigation',{name:'Grant pages',exact:true})).toContainText('1–25 of 65');
    await expect(page.getByRole('button',{name:'Previous',exact:true})).toBeDisabled();
  }},
  {id:'grants-page-two',family:'Unified Grants',title:'Paged grant register · second page',route:'/core/grants?scope=all',actor:'viewer',open:async({page})=>{
    const firstIds=await page.locator('[data-grant-case]').evaluateAll(rows=>rows.map(row=>row.getAttribute('data-grant-case')));
    await page.getByRole('button',{name:'Next',exact:true}).click();await expect(page).toHaveURL(/page=2/);
    await expect(page.getByRole('navigation',{name:'Grant pages',exact:true})).toContainText('26–50 of 65');
    await expect(page.locator('[data-grant-case]')).toHaveCount(25);
    const nextIds=await page.locator('[data-grant-case]').evaluateAll(rows=>rows.map(row=>row.getAttribute('data-grant-case')));
    expect(nextIds.every(id=>!firstIds.includes(id)),'The next page contains different grant cases').toBe(true);
  }},
  {id:'grants-country-editor',family:'Unified Grants',title:'Country grant register and permitted actions',route:'/core/grants?scope=country%3AKEN',actor:'amina',check:async({page})=>{
    const rows=page.locator('[data-grant-case]');await expect(rows.first()).toBeVisible();await expect(page.getByLabel('Grant country',{exact:true})).toHaveCount(0);
    const countries=await rows.locator('[data-label="Country"]').allTextContents();expect(countries.length).toBeGreaterThan(0);expect(countries.every(country=>country==='Kenya')).toBe(true);
    await expect(page.getByRole('link',{name:'Register grant',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'New application',exact:true})).toBeVisible();
  }},
  ...(['application','delivery','closed'] as const).map(stage=>({
    id:`grants-stage-${stage}`,family:'Unified Grants',title:`Grant lifecycle · ${stage}`,route:`/core/grants?scope=all&stage=${stage}`,actor:'viewer',check:async({page}:VisualContext)=>{
      const title=stage==='application'?'Applications':stage==='delivery'?'Delivery':'Closed';
      await expect(page.getByRole('navigation',{name:'Grant lifecycle',exact:true}).getByRole('button',{name:new RegExp(`^${title}`)})).toHaveAttribute('aria-current','page');
      await expect(page.locator('[data-grant-case]').first()).toBeVisible();
      const ids=await page.locator('[data-grant-case]').evaluateAll(rows=>rows.map(row=>row.getAttribute('data-grant-case')||''));
      const statuses=await page.locator('[data-grant-case] [data-label="Status"] .badge').allTextContents();
      if(stage==='application'){expect(ids.every(id=>id.startsWith('application:'))).toBe(true);expect(statuses.every(status=>!['Unsuccessful','Withdrawn','Closed'].includes(status))).toBe(true);}
      if(stage==='delivery'){expect(ids.every(id=>id.startsWith('project:'))).toBe(true);expect(statuses.every(status=>status!=='Closed')).toBe(true);}
      if(stage==='closed')expect(statuses.every(status=>['Closed','Unsuccessful','Withdrawn'].includes(status))).toBe(true);
    },
  })),
  {id:'grants-search',family:'Unified Grants',title:'Grant search across original and awarded references',route:'/core/grants?scope=all',actor:'viewer',open:async({page})=>{
    await page.getByLabel('Search grants',{exact:true}).fill('KEN/SGP/OP8/2025/001');
  },check:async({page})=>{
    await expect(page.locator('[data-grant-case]')).toHaveCount(1);await expect(page.locator('[data-grant-case="project:KEN-001"]')).toContainText('Mangroves for tomorrow');await expect(page.locator('[data-grant-case="application:APP-KEN-AWARD-001"]')).toHaveCount(0);
  }},
  {id:'grants-empty',family:'Unified Grants',title:'No matching grant and filter recovery',route:'/core/grants?scope=all&q=no-matching-grants-visual-fixture',actor:'viewer',check:async({page})=>{
    await expect(page.getByRole('heading',{name:'No grants match',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Clear filters',exact:true})).toBeVisible();await expect(page.locator('[data-grant-case]')).toHaveCount(0);
  }},
  {id:'grants-funding-calls',family:'Funding calls',title:'Country funding calls and programme actions',route:'/core/grants/calls?scope=country%3AKEN',actor:'amina',check:async({page,data})=>{
    await expect(page.getByRole('heading',{name:'Funding calls',exact:true})).toBeVisible();await expect(page.locator('.call-row')).toHaveCount(data!.calls.filter(call=>call.countryCode==='KEN').length);await expect(page.getByRole('button',{name:'Create call',exact:true})).toBeVisible();await expect(page.getByRole('link',{name:'Revise call',exact:true}).first()).toBeVisible();
  }},
  {id:'grants-funding-applicant',family:'Funding calls',title:'Applicant funding opportunities',route:'/core/grants/calls?scope=country%3AKEN',actor:'grantee',check:async({page})=>{
    await expect(page.getByRole('heading',{name:'Funding calls',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Apply',exact:true}).first()).toBeVisible();await expect(page.getByRole('button',{name:'Create call',exact:true})).toHaveCount(0);await expect(page.getByRole('link',{name:'Revise call',exact:true})).toHaveCount(0);
  }},
];

test.beforeEach(async({page,request})=>{
  await page.clock.setFixedTime('2026-10-21T12:00:00.000Z');
  const response=await request.post('/api/core/__visual/reset',{headers:{'x-sgp-visual':'disposable-visual-review'}});
  expect(response.ok(),'Each grant capture starts from the isolated synthetic review dataset').toBeTruthy();
});
for(const scenario of scenarios){
  const widths=scenario.viewports||['desktop','mobile'];
  test(`Visual ${scenario.id}: ${scenario.title}${widths.includes('tablet')?' @tablet':''}`,{
    annotation:{type:'visual-scenario',description:JSON.stringify({id:scenario.id,family:scenario.family,title:scenario.title,route:scenario.route,actor:scenario.actor,viewports:widths,dialog:false})},
  },async({page},info)=>{
    const viewport=info.project.name as ViewportName;test.skip(!widths.includes(viewport),'Tablet grant geometry is covered by the baseline register.');
    const runtimeErrors:string[]=[];page.on('pageerror',error=>runtimeErrors.push(error.message));page.on('response',response=>{const pathname=new URL(response.url()).pathname;if(pathname.startsWith('/api/core/')&&response.status()>=500)runtimeErrors.push(`${response.status()} ${pathname}`);});
    const auth=await authenticate(page,scenario.actor);const context:VisualContext={page,viewport,...auth};
    await page.goto(scenario.route);await expect(page.locator('main#main-content')).toBeVisible();await scenario.open?.(context);await scenario.check?.(context);
    await capture(scenario,context,info,undefined,runtimeErrors);
  });
}
