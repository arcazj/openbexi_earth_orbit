import { expect, test } from '@playwright/test';
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { surveyImageCorrelation } from './fixtures/surveyImage.js';
import { andromedaTiles } from '../scripts/standalone-sky-fields.mjs';

test('a single HTML file shows star labels and the resolved M31 field offline', async ({page, context}, testInfo) => {
    const folder = testInfo.outputPath('isolated folder');
    await mkdir(folder, {recursive:true});
    const copy = path.join(folder, 'my sky map.html');
    await copyFile(new URL('../gaia-standalone.html', import.meta.url), copy);
    const url = pathToFileURL(copy).href;
    const requests = [], errors = [];
    page.on('request', request => {
        if (/^(?:file|https?):/.test(request.url())) requests.push(request.url());
    });
    page.on('pageerror', error => errors.push(error.message));
    await context.setOffline(true);
    await page.goto(url);
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Offline');
    await expect(page.locator('#gaiaSurveyStatus')).toContainText('DSS2 Color');
    await page.locator('#gaiaZoomIn').click();
    await expect(page.locator('#gaiaSurveyStatus')).toContainText('77.012″/pixel');
    const selects = page.locator('#gaiaCatalogSelectors select');
    expect(await selects.evaluateAll(nodes => nodes.map(s => s.length - 1))).toEqual([30,25,25,15,5]);
    await selects.nth(0).selectOption('Milky Way');
    await expect(page.locator('#gaiaDestinationInfo')).toContainText('inside this galaxy');
    await selects.nth(3).selectOption('M7');
    await page.locator('#gaiaZoomIn').click({clickCount:2});
    await expect(page.locator('#gaiaLabels')).toContainText('HIP 87567');
    await page.locator('#gaiaRegion').selectOption('hip:87567');
    await expect(page.locator('#gaiaObject')).toContainText('HIP 87567');
    await expect(page.locator('#gaiaObject')).not.toContainText('Looking up');
    await selects.nth(3).selectOption('M7');
    const box = await page.locator('#gaiaViewport canvas').boundingBox();
    const x = box.x + box.width/2, y = box.y + box.height/2;
    const status = page.locator('#gaiaSurveyStatus');
    // This magnitude 12.87 star is fainter than the initial M7 sample.
    const faintStar = page.locator('#gaiaRegion option[value="dr3:4040800722166077696"]');
    await expect(faintStar).toHaveCount(0);
    await page.mouse.move(x,y);
    await page.mouse.wheel(0,-120);
    await expect(status).toContainText('4.2″/pixel');
    await page.locator('#gaiaZoomIn').click({clickCount:3});
    await expect(status).toContainText('0.805″/pixel');
    await expect(faintStar).toBeAttached();
    const photo = 'offline-sky/detail-268.4470833--34.8411111.jpg';
    expect(await surveyImageCorrelation(page,photo,.8052)).toBeGreaterThan(.75);
    const scale = await page.locator('#gaiaFieldScale').textContent();
    const stars = page.locator('#gaiaRegion option[value^="dr3:"]');
    const before = await stars.allTextContents();
    const labels = page.locator('#gaiaLabels .gaia-label');
    const previousLabels = await labels.allTextContents();
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+16,y+8,{steps:3});
    expect(await surveyImageCorrelation(page,photo,.8052,{offsetX:16,offsetY:8})).toBeGreaterThan(.75);
    await page.mouse.move(x+box.height*.50,y,{steps:12});
    await page.mouse.up();
    await expect(status).toContainText('4.2″/pixel');
    await expect(page.locator('#gaiaFieldScale')).toHaveText(scale);
    await expect.poll(() => stars.allTextContents()).not.toEqual(before);
    expect(await labels.allTextContents()).not.toEqual(previousLabels);
    await page.mouse.down();
    await page.mouse.move(x,y,{steps:12});
    await page.mouse.up();
    await expect(status).toContainText('0.805″/pixel');
    await page.mouse.down({button:'right'});
    await page.mouse.move(x+50,y-30);
    await page.mouse.up({button:'right'});
    await page.mouse.wheel(0,-220);
    await expect(page.locator('#gaiaFieldScale')).not.toHaveText(scale);
    expect(await surveyImageCorrelation(page,photo,.8052,{offsetX:50,offsetY:-30})).toBeGreaterThan(.75);
    const id = await stars.first().getAttribute('value');
    await page.locator('#gaiaRegion').selectOption(id);
    await expect(page.locator('#gaiaObject')).toContainText('Gaia DR3 '+id.slice(4));
    await expect(page.locator('#gaiaObject a').first()).toHaveAttribute('href',/gaiadr3\.gaia_source/);
    await selects.nth(0).selectOption('M31');
    await page.mouse.move(x,y);
    await page.mouse.wheel(0,-3600);
    await expect(status).toContainText('Hubble PHAT · 0.05″/pixel');
    expect(await surveyImageCorrelation(page,'m31/phat-nucleus.webp',.05)).toBeGreaterThan(.75);
    await page.getByRole('button', {name:'Resolved stars'}).click();
    await expect(page.locator('#gaiaSurveyStatus')).toContainText('Hubble PHAT · 0.05″/pixel');
    expect(requests).toEqual([url]);
    expect(errors).toEqual([]);
});

test('dragging west from M31 keeps the newly exposed sky detailed offline', async ({page,context}) => {
    await context.setOffline(true);
    await page.setViewportSize({width:1872,height:1038});
    const remote = [];
    page.on('request', r => { if (/^https?:/.test(r.url())) remote.push(r.url()); });
    await page.goto(new URL('../gaia-standalone.html', import.meta.url).href);
    await page.locator('#gaia-dest-galaxies').selectOption('M31');
    await checkM31Pan(page);
    expect(remote).toEqual([]);
});

test('M31 standalone opens fitted, updates the survey after a drag and restores the original view', async ({page,context}, testInfo) => {
    const file = testInfo.outputPath('M31-standalone.html');
    await mkdir(path.dirname(file), {recursive:true});
    await copyFile(new URL('../M31-standalone.html', import.meta.url), file);
    const url = pathToFileURL(file).href;
    const requests = [];
    const errors = [];
    page.on('request', req => { if (/^(file|https?):/.test(req.url())) requests.push(req.url()); });
    page.on('pageerror', error => errors.push(error.message));
    await context.setOffline(true);
    await page.setViewportSize({width:1872,height:1038});
    await page.goto(url);
    await expect(page.getByRole('heading',{name:'M31 · Andromeda Galaxy'})).toBeVisible();
    await expect(page.locator('#gaiaDestination')).toHaveValue('m31');
    const pointing = page.locator('#gaiaPointing');
    const initial = await pointing.textContent();
    await checkM31Pan(page);
    await expect(pointing).toHaveText(initial);
    await page.getByRole('button',{name:'Resolved stars'}).click();
    await expect(page.locator('#gaiaSurveyStatus')).toContainText('Hubble PHAT · 0.05″/pixel');
    await page.locator('#gaiaZoomIn').click({clickCount:3});
    await expect(page.locator('#gaiaSurveyStatus')).toContainText('Finest displayed Hubble detail');
    await page.getByRole('button',{name:'Fit M31'}).click();
    await expect(page.locator('#gaiaFieldScale')).toContainText('4.0°');
    expect(requests).toEqual([url]);
    expect(errors).toEqual([]);
});

async function checkM31Pan(page) {
    const status = page.locator('#gaiaSurveyStatus');
    const westStar = page.locator('#gaiaRegion option[value="dr3:380406288496169728"]');
    await expect(status).toContainText('12.883″/pixel');
    await expect(westStar).toHaveCount(0);
    const markers = page.locator('#gaiaSurveyMarkers');
    await markers.uncheck();
    const box = await page.locator('#gaiaViewport canvas').boundingBox();
    let x = box.x+.88*box.width, y = box.y+.56*box.height;
    const plate = andromedaTiles.find(p=>p.file.endsWith('andromeda-1-0.jpg'));
    for (const left of [.85,.60]) {
        await page.mouse.move(x,y);
        await page.mouse.down();
        x -= .52*box.height;
        y -= .07*box.height;
        await page.mouse.move(x,y,{steps:9});
        await page.mouse.up();
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
        const pointing = await page.locator('#gaiaPointing').textContent();
        const [ra,dec] = pointing.match(/[+-]?\d+\.\d+/g).map(Number);
        // The right edge leaves the original photograph before the centre does.
        await expect.poll(() => surveyImageCorrelation(page,plate.file,plate.scale,{plate,centre:{ra,dec},left,right:.95}))
            .toBeGreaterThan(.75);
    }
    await expect(page.locator('#gaiaFieldScale')).toContainText('4.0°');
    await expect(status).toContainText('12.883″/pixel');
    await markers.check();
    await expect(westStar).toBeAttached();
    await page.locator('#gaiaRegion').selectOption('dr3:380406288496169728');
    await expect(page.locator('#gaiaObject')).toContainText('Gaia DR3 380406288496169728');
    await page.locator('#gaiaZoomIn').click({clickCount:4});
    await expect(status).toContainText('Finest saved image at this position.');
    await page.getByRole('button',{name:'Fit M31'}).click();
    await expect(westStar).toHaveCount(0);
}

test.describe('touch navigation', () => {
    test.use({hasTouch:true, viewport:{width:390,height:844}});

    test('a one-finger drag and a pinch keep the M7 image under the fingers', async ({page,context}) => {
        await context.setOffline(true);
        await page.goto(new URL('../gaia-standalone.html', import.meta.url).href);
        await page.locator('#gaia-dest-star-clusters').selectOption('M7');
        await page.locator('#gaiaZoomIn').click({clickCount:4});
        await expect(page.locator('#gaiaSurveyStatus')).toContainText('0.805″/pixel');
        const scale = page.locator('#gaiaFieldScale');
        const before = await scale.textContent();
        const box = await page.locator('#gaiaViewport canvas').boundingBox();
        const x = box.x + box.width/2, y = box.y + box.height/2;
        const session = await context.newCDPSession(page);
        const touch = (type,touchPoints) => session.send('Input.dispatchTouchEvent',{type,touchPoints});
        await touch('touchStart',[{x,y,id:1}]);
        await touch('touchMove',[{x:x+40,y:y+20,id:1}]);
        await touch('touchEnd',[]);
        await expect(scale).toHaveText(before);
        const fingers = spread => [{x:x+40-spread,y:y+20,id:1},{x:x+40+spread,y:y+20,id:2}];
        await touch('touchStart',fingers(28));
        for (const spread of [32,36,40]) await touch('touchMove',fingers(spread));
        await touch('touchEnd',[]);
        await expect(scale).not.toHaveText(before);
        expect(await surveyImageCorrelation(page,'offline-sky/detail-268.4470833--34.8411111.jpg',.8052,{offsetX:40,offsetY:20}))
            .toBeGreaterThan(.75);
    });
});

test('opening index from disk reaches Gaia and online mode queries public DR3 after a DR4 outage', async ({page}) => {
    const fields = ['source_id','ra','dec','phot_g_mean_mag'];
    const id = '6049528723541981825';
    const hosts = new Set();
    await page.route(/^https?:\/\//, async route => {
        const url = new URL(route.request().url());
        hosts.add(url.hostname);
        if (url.hostname === 'gea.esac.esa.int') return route.fulfill({status:503});
        if (url.hostname === 'dc.g-vo.org') {
            const schema = url.searchParams.get('query').includes('TAP_SCHEMA.columns');
            const body = schema ? 'table_name,column_name\n' + fields.map(f => 'gaia.dr3lite,' + f).join('\n')
                : fields.join(',') + '\n' + id + ',268.41,-34.9,12';
            return route.fulfill({contentType:'text/csv', headers:{'Access-Control-Allow-Origin':'*'}, body});
        }
        return route.abort();
    });
    await page.goto(new URL('../index.html', import.meta.url).href, {waitUntil:'commit'});
    await expect(page).toHaveURL(/\/gaia-standalone\.html$/);
    await page.locator('#gaia-dest-star-clusters').selectOption('M7');
    await expect(page.locator('#gaiaFieldTitle')).toContainText('M7');
    expect(hosts.size).toBe(0);
    await page.getByRole('button', {name:'Load online data'}).click();
    await expect(page.locator('#gaiaLabels')).toContainText('Gaia DR3 ' + id);
    expect([...hosts]).toEqual(expect.arrayContaining(['gea.esac.esa.int','dc.g-vo.org']));
    expect([...hosts].every(host => ['gea.esac.esa.int','dc.g-vo.org','alasky.cds.unistra.fr'].includes(host))).toBe(true);
});

test('online imagery follows the viewport beyond M31 when the live star catalogue is unavailable', async ({page}) => {
    const cutouts = [];
    await page.route(/^https?:\/\//, async route => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/hips2fits')) {
            cutouts.push(JSON.parse(url.searchParams.get('wcs')));
            return route.fulfill({path:'textures/dss-sky/sky-0-0.jpg',contentType:'image/jpeg'});
        }
        return route.fulfill({status:503});
    });
    await page.goto(new URL('../gaia-standalone.html', import.meta.url).href);
    await page.locator('#gaia-dest-galaxies').selectOption('M31');
    const stars = page.locator('#gaiaRegion option[value^="dr3:"]');
    await expect(stars.first()).toBeAttached();
    const before = await stars.allTextContents();
    await page.getByRole('button',{name:'Load online data'}).click();
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Live star catalogue unavailable');
    await expect(page.locator('#gaiaArchiveNote')).toContainText('saved Gaia DR3 sources in view');
    expect(await stars.allTextContents()).toEqual(before);
    const box = await page.locator('#gaiaViewport canvas').boundingBox();
    const y = box.y+box.height/2;
    for (let i=0;i<4;i++) {
        await page.mouse.move(box.x+box.width*.875,y);
        await page.mouse.down();
        await page.mouse.move(box.x+box.width*.125,y,{steps:5});
        await page.mouse.up();
    }
    await page.mouse.move(box.x+box.width/2,y);
    const pointing = await page.locator('#gaiaPointing').textContent();
    const [ra,dec] = pointing.match(/[+-]?\d+\.\d+/g).map(Number);
    await expect.poll(() => cutouts.some(wcs=>Math.abs(wcs.CRVAL1-ra)<.001 && Math.abs(wcs.CRVAL2-dec)<.001)).toBe(true);
    const scale = Number((cutouts.at(-1).CDELT2*3600).toFixed(3));
    await expect(page.locator('#gaiaSurveyStatus')).toContainText(`DSS2 Color · ${scale}″/pixel`);
});
