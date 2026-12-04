import { test, expect, type Page } from '@playwright/test';
async function login(page:Page, actor='amina', route='/core/work'){
 const response=await page.request.post('/api/core/session',{data:{accountId:actor}});expect(response.ok()).toBeTruthy();const {token}=await response.json();
 await page.addInitScript(value=>localStorage.setItem('sgp-core-session',value),token);
 await page.goto(route);await expect(page.locator('main#main-content')).toBeVisible();
}
test.beforeEach(async({page,request})=>{
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.clock.setFixedTime('2026-10-21T12:00:00Z');
 expect((await request.post('/api/core/__test/reset',{headers:{'x-sgp-e2e':'isolated-review-tests'}})).ok()).toBeTruthy();
});
test('M01 area and record-section transitions complete without losing navigation or draft input',async({page})=>{
 await login(page);
 await page.evaluate(()=>{const d=document as any;window.sessionStorage.setItem('motion-count','0');const original=d.startViewTransition?.bind(d);if(original)d.startViewTransition=(callback:any)=>{sessionStorage.setItem('motion-count',String(Number(sessionStorage.getItem('motion-count'))+1));return original(callback);};});
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Grants',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Grants',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>Number(sessionStorage.getItem('motion-count')))).toBeGreaterThan(0);
 await page.getByRole('textbox',{name:'Search grants'}).fill('Mangroves for tomorrow');
 await expect(page.getByRole('textbox',{name:'Search grants'})).toHaveValue('Mangroves for tomorrow');await expect(page.locator('.grant-title')).toHaveCount(1);await page.locator('.grant-title').click();
 await page.getByRole('button',{name:/^Step 4, /}).click();await expect(page.getByRole('heading',{name:'Results matrix and activities',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Overview',exact:true}).click();await page.getByRole('button',{name:'Edit project',exact:true}).click();
 await page.getByLabel('Summary',{exact:true}).fill('Unsaved text remains while the dialog moves.');
 await expect(page.getByLabel('Summary',{exact:true})).toHaveValue('Unsaved text remains while the dialog moves.');
 await page.getByRole('dialog').getByRole('button',{name:'Close dialog'}).click();await expect(page.getByRole('dialog')).toBeHidden();
 await expect.poll(()=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
});
test('M02 native modal animates exit, contains focus and restores the opening control',async({page})=>{
 await login(page);const opener=page.getByRole('button',{name:'Customize dashboard',exact:true});await opener.click();
 await expect(page.getByRole('dialog')).toBeVisible();
 expect(await page.getByRole('dialog').evaluate(el=>el.contains(document.activeElement))).toBe(true);
 expect(await page.getByRole('dialog').evaluate(el=>{(el.querySelector('[aria-label="Close dialog"]') as HTMLButtonElement).click();return el.getAttribute('data-closing');})).toBe('true');
 await expect(page.getByRole('dialog')).toBeHidden();await expect(opener).toBeFocused();
 await opener.click();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toBeHidden();await expect(opener).toBeFocused();
});
test('M03 native disclosures support rapid reversal and keyboard toggling',async({page})=>{
 await login(page);const details=page.locator('.dashboard-all-tools');
 await details.locator('summary').evaluate(el=>{(el as HTMLElement).click();(el as HTMLElement).click();});
 await expect.poll(()=>details.evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);
 await details.locator('summary').focus();await page.keyboard.press('Enter');await expect(details.getByRole('navigation')).toBeVisible();
 await expect.poll(()=>details.evaluate(el=>el.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
 await page.keyboard.press('Enter');await expect(details.getByRole('navigation')).toBeHidden();
});
test('M04 popover exit is inert and reopening cancels removal',async({page})=>{
 await login(page);const opener=page.getByRole('button',{name:/Switch account,/});await opener.click();
 await expect(page.getByRole('region',{name:'Account switcher'})).toBeVisible();
 await opener.evaluate(el=>(el as HTMLButtonElement).click());
 await expect(page.locator('#account-popover')).toHaveAttribute('inert','');
 await opener.click();await expect(page.getByRole('region',{name:'Account switcher'})).toBeVisible();
 await page.keyboard.press('Escape');await expect(page.locator('#account-popover')).toHaveCount(0);
});
test('M05 reduced motion makes navigation and overlays immediate, including runtime preference changes',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await login(page);
 await page.getByRole('button',{name:'Customize dashboard',exact:true}).click();
 expect(await page.getByRole('dialog').evaluate(el=>el.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
 await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Grants',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Grants',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
 await page.emulateMedia({reducedMotion:'no-preference'});await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Home',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await page.emulateMedia({reducedMotion:'reduce'});
 await expect.poll(()=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
});
test('M06 missing view-transition support retains ordinary navigation and rapid requests land on the latest route',async({page})=>{
 await login(page);
 await page.evaluate(()=>{(document as any).startViewTransition=undefined;});
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Grants',exact:true}).click();await expect(page.getByRole('heading',{name:'Grants',exact:true})).toBeVisible();
 await page.reload();
 await page.evaluate(()=>{for(const path of ['/core/programme','/core/grants','/core/work']){history.pushState({},'',path);dispatchEvent(new PopStateEvent('popstate'));}});
 await expect(page.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(page).toHaveURL(/\/core\/work$/);
 await expect.poll(()=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
});
test('M07 animated shortcut reordering retains focused control and saved selection',async({page})=>{
 await login(page);await page.getByRole('button',{name:'Customize dashboard',exact:true}).click();const dialog=page.getByRole('dialog');
 await dialog.getByRole('button',{name:'Move Reports up',exact:true}).click();
 await expect(dialog.getByRole('button',{name:'Move Reports up',exact:true})).toBeDisabled();
 await dialog.getByRole('button',{name:'Save dashboard',exact:true}).click();
 const links=page.getByRole('navigation',{name:'Dashboard shortcuts'}).getByRole('link');await expect(links.first()).toHaveAccessibleName('Reports');
 await page.reload();await expect(links.first()).toHaveAccessibleName('Reports');
});

test('M08 public article transitions return to the same filtered archive',async({page})=>{
 await page.goto('/updates');await expect(page.locator('.public-update-grid>button').first()).toBeVisible();
 await page.getByLabel('Search public updates').fill('coast');await expect(page.locator('.public-update-grid>button').first()).toBeVisible();
 const title=await page.locator('.public-update-grid>button').first().locator('h2').innerText();
 await page.locator('.public-update-grid>button').first().click();await expect(page.locator('article h1')).toHaveText(title);
 await page.getByRole('button',{name:'All updates',exact:true}).click();await expect(page.getByLabel('Search public updates')).toHaveValue('coast');
 await expect(page.locator('.public-update-grid>button').first()).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
});

test('M09 cancelling discard restores the editor after its exit animation',async({page})=>{
 await login(page,'content','/core/publishing?item=PUB-KEN-STORY-DRAFT&scope=country%3AKEN');
 const dialog=page.getByRole('dialog');await dialog.getByLabel('Summary',{exact:true}).fill('Preserve this unsaved editorial draft.');
 page.once('dialog',prompt=>prompt.dismiss());await page.keyboard.press('Escape');
 await expect(dialog).toBeVisible();await expect(dialog.getByLabel('Summary',{exact:true})).toHaveValue('Preserve this unsaved editorial draft.');
 await expect.poll(()=>dialog.getAttribute('data-closing')).toBeNull();
 page.once('dialog',prompt=>prompt.accept());await page.keyboard.press('Escape');await expect(dialog).toBeHidden();
 await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Home',exact:true}).click();
 await page.getByRole('button',{name:'Customize dashboard',exact:true}).click();
 await dialog.evaluate(el=>(el.querySelector('[aria-label="Close dialog"]') as HTMLButtonElement).click());
 await page.emulateMedia({reducedMotion:'reduce'});await expect(dialog).toHaveCount(0);
});
