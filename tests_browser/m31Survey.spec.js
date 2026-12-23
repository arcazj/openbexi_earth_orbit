import { expect, test } from '@playwright/test';
import { zoomSky } from './fixtures/gaiaNavigation.js';
import { surveyImageCorrelation } from './fixtures/surveyImage.js';

async function openM31(page) {
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#versionDisplay a');
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-galaxies').selectOption('M31');
    await expect(page.locator('#gaiaSurveyStatus')).toContainText('DSS2 Color');
}

test('M31 frames the full disk and resolves the registered Hubble star field at maximum zoom with both providers offline', async ({page}) => {
    // Use a landscape sky canvas so the four-degree disk fits vertically between the side panels.
    await page.setViewportSize({width:1684,height:720});
    await page.route('**/api/gaia/tap?**',route => route.fulfill({status:503}));
    await page.route('**/hips-image-services/**',route => route.abort());
    await openM31(page);
    const scale = page.locator('#gaiaFieldScale'), status = page.locator('#gaiaSurveyStatus');
    await expect(scale).toContainText('4.0°');
    await expect(page.locator('#gaiaArchiveStatus')).toContainText('503');
    await page.locator('#gaiaSurveyMarkers').uncheck();
    await expect(page.locator('#gaiaLabels')).toBeHidden();
    await page.getByRole('button',{name:'Resolved stars'}).click();
    await expect(status).toContainText('Hubble PHAT · 0.05″/pixel');
    await expect(page.locator('#gaiaFieldTitle')).toContainText('Hubble star field');
    await zoomSky(page, '+', 12);
    await expect(scale).toContainText('0.0025°');
    await expect(status).toContainText('Finest displayed Hubble detail');
    expect(await surveyImageCorrelation(page,'m31/phat-disk-stars.webp',.05)).toBeGreaterThan(.75);
    await page.getByRole('button',{name:'Fit M31'}).click();
    await expect(scale).toContainText('4.0°');
    await expect(status).toContainText('DSS2 Color');
    await page.locator('#gaiaReset').click();
    await expect(page.locator('#gaiaM31Controls')).toBeHidden();
    await expect(page.locator('#gaiaLabels')).toBeVisible();
});

test('portrait fit and selecting a Gaia record over Hubble imagery work independently', async ({page}) => {
    await page.setViewportSize({width:390,height:1000});
    const operations = [];
    const id='65283232316451328';
    const cols='source_id,ra,dec,phot_g_mean_mag';
    await page.route('**/api/gaia/tap?**',route => {
        const q=new URL(route.request().url()).searchParams, op=q.get('op');
        operations.push(op);
        const body = op==='schema' ? 'table_name,column_name\n'+cols.split(',').map(c=>'gaiadr4.gaia_source,'+c).join('\n') :
            op==='identity' ? 'main_id,otype,sp_type,ids\n' : cols+'\n'+id+',11.0447921,41.534378,15';
        return route.fulfill({contentType:'text/csv',body});
    });
    let release;
    const held = new Promise(resolve => { release=resolve; });
    await page.route('**/hips-image-services/**',async route => { await held; await route.abort().catch(()=>{}); });
    try {
        await openM31(page);
        const bounds = await page.locator('#gaiaViewport canvas').boundingBox();
        const fov = parseFloat((await page.locator('#gaiaFieldScale').textContent()).split('vertical field ')[1]);
        expect(2*Math.atan(Math.tan(fov*Math.PI/360)*Math.min(1,bounds.width/bounds.height))*180/Math.PI).toBeCloseTo(4,0);
        await page.getByRole('button',{name:'Resolved stars'}).click();
        await expect(page.locator('#gaiaSurveyStatus')).toContainText('Hubble PHAT');
        await page.locator('#gaiaRegion').selectOption('dr4:'+id);
        await expect(page.locator('#gaiaObject')).toContainText('Gaia DR4 '+id);
        expect(operations).toContain('source');
        await page.locator('#gaiaClose').click();
        await expect(page.locator('#gaiaViewport')).toBeHidden();
    } finally { release(); }
});

test('a PHAT footprint gap keeps the existing image visible and falls back to DSS2 at the same coordinates', async ({page}) => {
    await page.route('**/api/gaia/tap?**',route => route.fulfill({status:503}));
    const cutouts = [];
    let finish;
    const held = new Promise(resolve => { finish=resolve; });
    await page.route('**/hips-image-services/**',async route => {
        const query=new URL(route.request().url()).searchParams;
        const survey=query.get('hips'), wcs=JSON.parse(query.get('wcs'));
        cutouts.push({survey,wcs});
        if (survey === 'CDS/P/HST/PHAT/color') {
            await held;
            const png=await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
            return route.fulfill({contentType:'image/png',body:Buffer.from(png,'base64')});
        }
        return route.fulfill({path:'textures/m31/dss2-inner.jpg',contentType:'image/jpeg'});
    });
    await openM31(page);
    const status=page.locator('#gaiaSurveyStatus');
    let fallbackStart;
    try {
        await zoomSky(page, '+', 6);
        await expect.poll(() => cutouts.some(c=>c.survey==='CDS/P/HST/PHAT/color')).toBe(true);
        await expect(status).toContainText('DSS2 Color');
        await expect(status).toContainText('Loading finer imagery');
        fallbackStart = cutouts.length;
    } finally { finish(); }
    const fallbackIndex = () => cutouts.findIndex((c,i) => i >= fallbackStart && c.survey === 'CDS/P/DSS2/color');
    await expect.poll(fallbackIndex).toBeGreaterThanOrEqual(0);
    const index = fallbackIndex();
    const hst = cutouts.slice(0,index).findLast(c => c.survey === 'CDS/P/HST/PHAT/color');
    const dss = cutouts[index];
    await expect(status).toContainText('Outside Hubble PHAT coverage');
    await expect(status).not.toContainText('Loading');
    expect(dss.wcs.CRVAL1).toBeCloseTo(hst.wcs.CRVAL1,8);
    expect(dss.wcs.CRVAL2).toBeCloseTo(hst.wcs.CRVAL2,8);
    await page.getByRole('button',{name:'Fit M31'}).click();
    await expect(status).not.toContainText('Outside Hubble');
});
