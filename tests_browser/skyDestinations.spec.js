import { expect, test } from '@playwright/test';

test('full sky and all six destination menus work with both remote services offline', async ({page}) => {
    await page.route('**/api/gaia/tap?**',r => r.fulfill({status:503}));
    await page.route('**/hips-image-services/**',r => r.abort());
    const loaded = new Set();
    page.on('response',r => { if (r.ok()) loaded.add(new URL(r.url()).pathname); });
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#versionDisplay a');
    await page.locator('#gaiaExplorerToggle').check();
    const selects = page.locator('#gaiaCatalogSelectors select');
    const status = page.locator('#gaiaSurveyStatus'), info = page.locator('#gaiaDestinationInfo');
    await expect(selects).toHaveCount(6);
    expect(await selects.evaluateAll(nodes=>nodes.map(s=>s.length-1))).toEqual([30,25,25,15,5,8]);
    await expect.poll(()=>[...loaded].filter(p=>p.startsWith('/textures/dss-sky/sky-')).length).toBe(6);
    await selects.nth(0).selectOption('Milky Way');
    await expect(info).toContainText('inside this galaxy');
    await expect(page.locator('#gaiaFieldTitle')).toContainText('Milky Way');
    await expect(page.locator('#gaiaPointing')).toContainText('266.4168');
    await expect(page.locator('#gaiaFieldScale')).toContainText('100.0°');
    await expect(status).toContainText('DSS2 Color');
    for (const [n,id,asset,distance] of [
        [0,'NGC 4038/4039','ngc-4038-4039','60 million'],
        [1,'Alpha UMi','alpha-umi','450'],
        [2,'NGC 6960/6992','ngc-6960-6992','2,400'],
        [3,'NGC 104','ngc-104','15,000'],
        [4,'M87*','m87-star','54 million']
    ]) {
        await selects.nth(n).selectOption(id);
        await expect(info).toContainText(distance+' light-years');
        await expect(page.locator('#gaiaFieldTitle')).toContainText(id);
        await expect.poll(()=>loaded.has('/textures/dss-sky/'+asset+'.jpg')).toBe(true);
        await expect(status).toContainText('DSS2 Color');
        expect(await selects.evaluateAll(nodes=>nodes.filter(s=>s.value).map(s=>s.value))).toEqual([id]);
    }
    await selects.nth(1).selectOption('Sol');
    await expect(info).toContainText('0.0000158 light-years');
    await expect(info).toContainText('seen from Earth');
    await expect(page.locator('#gaiaTargetMarker')).toBeVisible();
    await selects.nth(0).selectOption('M31');
    await expect(page.locator('#gaia-dest-galaxies')).toHaveValue('M31');
    await page.getByRole('button',{name:'Resolved stars'}).click();
    await expect(status).toContainText('Hubble PHAT');
    await page.getByRole('button',{name:'Reset view'}).click();
    await expect(info).toBeHidden();
    await expect(status).toContainText('DSS2 Color');
    expect(await selects.evaluateAll(nodes=>nodes.every(s=>s.value===''))).toBe(true);
});
