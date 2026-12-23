import { expect, test } from '@playwright/test';
import { zoomSky } from './fixtures/gaiaNavigation.js';
import { pinwheelField } from '../js/savedSkyFields.mjs';
import { surveyImageCorrelation } from './fixtures/surveyImage.js';

const endpoint = '**/api/gaia/tap?**';
const sourceId = '65283232316451328';
const fields = ['source_id','ra','dec','phot_g_mean_mag','parallax','parallax_error','ruwe'];
const schema = 'table_name,column_name\n' + fields.map(col=>'gaiadr4.gaia_source,'+col).join('\n');
const csv = (route,body) => route.fulfill({contentType:'text/csv',body});

async function openMenu(page) {
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#versionDisplay a'));
    await expect(page.locator('#gaiaExplorerToggle')).toBeVisible();
}

async function pauseArchiveClock(page) {
    // Give the running clock room to advance during setup on a busy browser.
    await page.clock.install({time:new Date('2026-12-05T11:00:00Z')});
    await page.clock.pauseAt(new Date('2026-12-05T12:00:00Z'));
}

async function useStaticMode(page) {
    await page.route('**/index.html', async route => {
        const res = await route.fetch();
        await route.fulfill({response:res, body:(await res.text()).replace('content="server-capable"', 'content="static"')});
    });
}

test('Gaia keeps UTC visible and restores the time controls on every exit', async ({page}) => {
    await openMenu(page);
    const clock = page.locator('#utcClockDisplay'), controls = page.locator('#timeWarpBox');
    const toggle = page.locator('#gaiaExplorerToggle'), canvas = page.locator('#gaiaViewport canvas');
    const state = () => page.evaluate(() => window.openbexiSimulation.snapshot());
    await expect(controls).toBeVisible();
    await page.locator('#timeWarpPause').click();
    const paused = (await state()).timeMs;
    for (const exit of ['Close', 'Escape', 'view switch']) {
        await toggle.check();
        await expect(canvas).toBeVisible();
        await expect(controls).toBeHidden();
        await expect(clock).toBeVisible();
        await expect(clock).toContainText('UTC');
        const onTop = await clock.evaluate(el => {
            const {x,y,width,height} = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(x+width/2,y+height/2));
        });
        expect(onTop).toBe(true);
        if (exit==='Close') await page.getByRole('button',{name:'Close Gaia explorer'}).click();
        if (exit==='Escape') await canvas.press('Escape');
        if (exit==='view switch') await page.locator('#viewMercatorToggle').click();
        await expect(toggle).not.toBeChecked();
        await expect(controls).toBeVisible();
        expect(await state()).toMatchObject({timeMs:paused,rate:0,live:false});
    }
    await page.locator('#timeWarpNow').click();
    await toggle.check();
    await expect(canvas).toBeVisible();
    const first = await clock.textContent();
    await expect(clock).not.toHaveText(first);
    expect(await state()).toMatchObject({rate:1,live:true});
    await toggle.uncheck();
    await expect(controls).toBeVisible();
    expect(await state()).toMatchObject({rate:1,live:true});
});

test('an IDE preview pans beyond M101 with saved survey pixels and Gaia sources during an outage', async ({page}) => {
    // Keep the original 880px survey crop for the pixel comparison with both sidebars visible.
    await page.setViewportSize({width:1684,height:720});
    const proxy = [], cutouts = [];
    await page.route('**/api/health', route => route.fulfill({status:404}));
    await page.route(endpoint, route => { proxy.push(route.request().url()); return route.fulfill({status:404}); });
    await page.route(/^https:\/\/(?:gea\.esac\.esa\.int|dc\.g-vo\.org)\//, route => route.abort());
    await page.route('**/hips2fits?**', route => {
        cutouts.push({type:route.request().resourceType(), wcs:JSON.parse(new URL(route.request().url()).searchParams.get('wcs'))});
        return route.abort();
    });
    await openMenu(page);
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-galaxies').selectOption('M101');
    const stars = page.locator('#gaiaRegion option[value^="dr3:"]');
    await expect(stars.first()).toBeAttached();
    const before = await stars.allTextContents();
    // The bottom data strip changes the sky viewport height when it first appears.
    await expect(page.locator('#dataRefreshStatus')).toBeVisible();
    await page.locator('#gaiaSurveyMarkers').uncheck();
    const box = await page.locator('#gaiaViewport canvas').boundingBox();
    const x = box.x+box.width/2, y = box.y+box.height/2;
    // Offset the camera by about one degree west and 0.19 degrees north.
    for (let step=0; step<3; step++) {
        await page.mouse.move(x+box.height*.25,y);
        await page.mouse.down();
        await page.mouse.move(x-box.height*.3,y+box.height*.096,{steps:5});
        await page.mouse.up();
    }
    await page.mouse.move(x,y);
    const [ra,dec] = (await page.locator('#gaiaPointing').textContent()).match(/[+-]?\d+\.\d+/g).map(Number);
    expect(Math.abs(ra-208.95)).toBeLessThan(.1);
    expect(Math.abs(dec-54.54)).toBeLessThan(.05);
    await expect(page.locator('#gaiaSurveyStatus')).toContainText(pinwheelField.scale+'″/pixel');
    expect(await surveyImageCorrelation(page,pinwheelField.file,pinwheelField.scale,{plate:pinwheelField,centre:{ra,dec}}))
        .toBeGreaterThan(.75);
    await page.locator('#gaiaSurveyMarkers').check();
    await expect(page.locator('#gaiaArchiveNote')).toContainText('saved Gaia DR3 sources in view');
    await expect(stars.first()).toBeAttached();
    expect(await stars.allTextContents()).not.toEqual(before);
    expect(proxy).toEqual([]);
    await expect.poll(() => cutouts.some(({type,wcs}) => type==='image' && Math.abs(wcs.CRVAL1-ra)<.001)).toBe(true);
});

test('static explorer falls back in the same field and preserves the selected release identity', async ({page}) => {
    const fieldQueries = [];
    let recovered = false;
    await useStaticMode(page);
    await page.route('https://simbad.cfa.harvard.edu/**', route => csv(route, 'main_id,otype,sp_type,ids\n'));
    await page.route('https://gea.esac.esa.int/tap-server/tap/sync?**', async route => {
        const q = new URL(route.request().url()).searchParams.get('query');
        const release = q.includes('gaiadr4.') ? 'dr4' : 'dr3';
        const columns = [...fields,'in_galaxy_candidates'];
        const body = columns.join(',')+'\n'+sourceId+',56.75,24.12,2,10,.2,1,true';
        if (q.includes('TAP_SCHEMA')) return csv(route, 'table_name,column_name\n'+
            columns.map(col=>'gaia'+release+'.gaia_source,'+col).join('\n'));
        if (q.includes('CIRCLE')) {
            fieldQueries.push(q);
            if (release === 'dr4' && !recovered) return route.fulfill({status:503});
            return csv(route,release === 'dr3' ? body : columns.join(',')+'\n');
        }
        expect(q).toContain('FROM gaiadr3.gaia_source WHERE source_id='+sourceId);
        return csv(route,body);
    });
    await openMenu(page);
    await page.locator('#gaiaExplorerToggle').check();
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Hipparcos reference sky');
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    const note = page.locator('#gaiaArchiveNote');
    await expect(note).toContainText('Gaia DR3 · 1 source');
    await expect(note).toContainText('HTTP 503');
    await expect(page.locator('#gaiaBusyWarning')).toBeVisible();
    await expect(page.locator('#gaiaBusyWarning')).toContainText('503');
    expect(fieldQueries).toHaveLength(2);
    expect(fieldQueries[1]).toBe(fieldQueries[0].replaceAll('gaiadr4.', 'gaiadr3.'));
    await expect(page.locator('#gaiaLabels')).toContainText('Galaxy candidate');
    await page.locator('#gaiaRegion').selectOption('dr3:'+sourceId);
    await expect(page.locator('#gaiaObject')).toContainText('Gaia galaxy candidate · Gaia DR3');
    const record = page.getByRole('link',{name:'Gaia DR3 source record (CSV)'});
    expect(new URL(await record.getAttribute('href')).searchParams.get('query')).toContain('FROM gaiadr3.gaia_source');
    await expect(page.locator('#gaiaOrbit')).toBeHidden();
    recovered = true;
    await page.locator('#gaiaRetry').click();
    await expect(note).toContainText('Gaia DR4 · 0 sources');
    await expect(note).not.toContainText('unavailable');
    await expect(page.locator('#gaiaArchiveStatus')).toBeHidden();
    await expect(record).toBeVisible();
    expect(fieldQueries).toHaveLength(3);
});

test('static explorer reads the public DR3 Lite mirror when ESA requests are blocked by the browser', async ({page}) => {
    await useStaticMode(page);
    const esa = [], mirror = [];
    await page.route('https://gea.esac.esa.int/tap-server/tap/sync?**', route => {
        esa.push(new URL(route.request().url()).searchParams.get('query'));
        return route.abort('failed');
    });
    await page.route('https://dc.g-vo.org/tap/sync?**', route => {
        const q = new URL(route.request().url()).searchParams.get('query');
        expect(q).toContain('gaia.dr3lite');
        mirror.push(q);
        if (q.includes('TAP_SCHEMA')) return csv(route,schema.replaceAll('gaiadr4.gaia_source','gaia.dr3lite'));
        return csv(route,fields.join(',')+'\n'+sourceId+',56.75,24.12,9,10,.2,1');
    });
    await page.route('https://simbad.cfa.harvard.edu/**', route => csv(route,'main_id,otype,sp_type,ids\n'));
    await openMenu(page);
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    const note = page.locator('#gaiaArchiveNote');
    await expect(note).toContainText('Gaia DR3 · 1 source in the loaded region. Data from GAVO.');
    await expect(note).toContainText('Galaxy candidate classifications are unavailable');
    await page.locator('#gaiaRegion').selectOption('dr3:'+sourceId);
    const record = page.getByRole('link',{name:'Gaia DR3 source record (CSV)'});
    const url = new URL(await record.getAttribute('href'));
    expect(url.hostname).toBe('dc.g-vo.org');
    expect(url.searchParams.get('query')).toContain('FROM gaia.dr3lite WHERE source_id='+sourceId);
    await expect.poll(() => mirror.length).toBe(3);
    expect(esa).toHaveLength(1);
});

test('the local proxy uses the independent DR3 mirror and keeps its field visible during backoff', async ({page}) => {
    const attempts = [];
    await page.route(endpoint, route => {
        const q = new URL(route.request().url()).searchParams;
        const release = q.get('release'), op = q.get('op');
        const provider = q.get('provider') ?? 'esa';
        attempts.push(provider + '/' + release + '/' + op);
        if (provider === 'esa') return route.fulfill({status:503});
        if (op === 'schema') return csv(route,schema.replaceAll('gaiadr4.gaia_source', 'gaia.dr3lite'));
        // A source at the query centre stays in the visible field after four zoom steps at any aspect ratio.
        if (attempts.length === 3) return csv(route,fields.join(',')+'\n'+[sourceId,q.get('ra'),q.get('dec'),9,10,.2,1].join(','));
        return route.fulfill({status:503,headers:{'Retry-After':'60'}});
    });
    await openMenu(page);
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    const note = page.locator('#gaiaArchiveNote');
    await expect(note).toContainText('Gaia DR3 · 1 source in the loaded region. Data from GAVO.');
    await zoomSky(page, '+', 4);
    await expect(note).toContainText('HTTP 503');
    await expect(note).toContainText('Cached Gaia DR3');
    await expect(page.locator('#gaiaRetry')).toBeDisabled();
    await expect(page.locator('#gaiaRegion option[value="dr3:'+sourceId+'"]')).toHaveCount(1);
    await zoomSky(page, '-');
    await page.locator('#gaia-dest-galaxies').selectOption('M31');
    await expect(note).toContainText('Hipparcos');
    await expect(page.locator('#gaiaRegion option[value="dr3:'+sourceId+'"]')).toHaveCount(0);
    expect(attempts).toEqual(['esa/dr4/schema','gavo/dr3/schema','gavo/dr3/field','gavo/dr3/field']);
});

test('the camera zooms during a slow schema lookup and only the latest field is fetched', async ({page}) => {
    let finish, discoveries = 0;
    const fieldsRequested = [];
    const held = new Promise(resolve => { finish = resolve; });
    await page.route(endpoint, async route => {
        const q = new URL(route.request().url()).searchParams;
        if (q.get('op') === 'schema') {
            discoveries++;
            await held;
            return csv(route,schema);
        }
        fieldsRequested.push(Number(q.get('ra')));
        return csv(route,fields.join(',')+'\n');
    });
    await openMenu(page);
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    await expect.poll(() => discoveries).toBe(1);
    try {
        const scale = page.locator('#gaiaFieldScale');
        const before = parseFloat((await scale.textContent()).split('vertical field ')[1]);
        await page.locator('#gaiaViewport canvas').hover();
        await page.mouse.wheel(0,-100);
        await expect.poll(async () => parseFloat((await scale.textContent()).split('vertical field ')[1])).toBeLessThan(before * .91);
        await page.locator('#gaia-dest-galaxies').selectOption('M31');
        await expect(page.locator('#gaiaFieldTitle')).toContainText('Andromeda');
        expect(fieldsRequested).toEqual([]);
    } finally {
        finish();
    }
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Gaia DR4 · 0 sources');
    expect(discoveries).toBe(1);
    expect(fieldsRequested).toHaveLength(1);
    expect(fieldsRequested[0]).toBeCloseTo(10.685,1);
});

test('moving during DR3 fallback skips the failed DR4 service and keeps cached source links with their provider', async ({page}) => {
    let finish;
    const held = new Promise(resolve => { finish = resolve; });
    const requests = [];
    await page.route(endpoint, async route => {
        const q = new URL(route.request().url()).searchParams;
        const op = q.get('op'), provider = q.get('provider') ?? 'esa';
        requests.push([q.get('release'), provider, op]);
        if (q.get('release') === 'dr4') return route.fulfill({status:503});
        if (op === 'schema') {
            if (provider === 'gavo') await held;
            const table = provider === 'gavo' ? 'gaia.dr3lite' : 'gaiadr3.gaia_source';
            return csv(route,schema.replaceAll('gaiadr4.gaia_source',table));
        }
        if (op === 'identity') return csv(route,'main_id,otype,sp_type,ids\n');
        if (op === 'field' && provider === 'gavo' && Number(q.get('ra')) > 50) return route.fulfill({status:503});
        return csv(route,fields.join(',')+'\n'+[sourceId,q.get('ra') ?? 10.685,q.get('dec') ?? 41.269,9,10,.2,1].join(','));
    });
    await openMenu(page);
    await page.locator('#gaiaExplorerToggle').check();
    const status = page.locator('#gaiaArchiveNote');
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    try {
        await expect.poll(() => requests.length).toBe(2);
        await page.locator('#gaia-dest-galaxies').selectOption('M31');
    } finally {
        finish();
    }
    await expect(status).toContainText('Data from GAVO.');
    expect(requests).toEqual([['dr4','esa','schema'],['dr3','gavo','schema'],['dr3','gavo','field']]);
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    await expect(status).toContainText('Gaia DR3 · 1 source in the loaded region. Galaxy candidate classifications are unavailable');
    expect(requests.slice(-3)).toEqual([['dr3','gavo','field'],['dr3','esa','schema'],['dr3','esa','field']]);
    await page.locator('#gaia-dest-galaxies').selectOption('M31');
    await expect(status).toContainText('Data from GAVO.');
    await page.locator('#gaiaRegion').selectOption('dr3:'+sourceId);
    const record = page.getByRole('link',{name:'Gaia DR3 source record (CSV)'});
    expect(new URL(await record.getAttribute('href')).hostname).toBe('dc.g-vo.org');
    await expect.poll(() => requests.some(([,provider,op]) => provider === 'gavo' && op === 'source')).toBe(true);
});

test('moving to another field ignores an obsolete archive failure and keeps an empty DR4 result', async ({page}) => {
    let finish, count = 0;
    const held = new Promise(resolve => { finish = resolve; });
    await page.route(endpoint, async route => {
        const q = new URL(route.request().url()).searchParams;
        expect(q.get('release')).toBe('dr4');
        if (q.get('op') === 'schema') return csv(route,schema);
        if (++count === 1) {
            await held;
            return route.fulfill({status:502}).catch(()=>{});
        }
        return csv(route,fields.join(',')+'\n');
    });
    await openMenu(page);
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    await expect.poll(() => count).toBe(1);
    await page.locator('#gaia-dest-galaxies').selectOption('M31');
    const note = page.locator('#gaiaArchiveNote');
    await expect(note).toContainText('Gaia DR4 · 0 sources');
    finish();
    await expect(page.locator('#gaiaFieldTitle')).toContainText('Andromeda');
    await expect(page.locator('#gaiaRetry')).toBeHidden();
    expect(count).toBe(2);
});

test('a shared 503 delay defers DR3 and shows Hipparcos when both releases are unavailable', async ({page}) => {
    await openMenu(page);
    await pauseArchiveClock(page);
    const attempts = [];
    await page.route(endpoint, route => {
        const q = new URL(route.request().url()).searchParams, release = q.get('release');
        attempts.push(q.get('provider') ?? release);
        return release === 'dr4' ? route.fulfill({status:503,headers:{'Retry-After':'5'}}) : route.fulfill({status:502});
    });
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    const status = page.locator('#gaiaArchiveNote');
    await expect(status).toContainText('HTTP 503');
    await expect(page.locator('#gaiaRetry')).toBeDisabled();
    await page.clock.fastForward(4999);
    expect(attempts).toEqual(['dr4']);
    await page.clock.fastForward(1);
    await expect(status).toContainText('Gaia DR3 unavailable. Archive request failed (HTTP 502)');
    await expect(status).toContainText('Showing the Hipparcos reference sky');
    await expect(page.locator('#gaiaLabels')).toContainText('Maia');
    expect(attempts).toEqual(['dr4','dr3','gavo']);
    await page.locator('#gaia-dest-galaxies').selectOption('M31');
    await page.clock.fastForward(29999);
    expect(attempts).toEqual(['dr4','dr3','gavo']);
    await page.clock.fastForward(1);
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    await expect.poll(() => attempts.length).toBe(5);
    expect(attempts.slice(-2)).toEqual(['dr3','gavo']);
});

test('zooming out loads a wider cone and returning to the deep field reuses its cache', async ({page}) => {
    const radii = [];
    await page.route(endpoint, route => {
        const q = new URL(route.request().url()).searchParams;
        if (q.get('op') === 'schema') return csv(route,schema);
        radii.push(Number(q.get('radius')));
        const rows = radii.map((_,i) => [String(BigInt(sourceId)+BigInt(i)),q.get('ra'),q.get('dec'),10,5,.1,1].join(','));
        return csv(route,fields.join(',')+'\n'+rows.join('\n'));
    });
    await openMenu(page);
    await pauseArchiveClock(page);
    await page.locator('#gaiaExplorerToggle').check();
    await expect(page.locator('#gaiaViewport canvas')).toBeVisible();
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Hipparcos reference sky');
    const status = page.locator('#gaiaArchiveNote');
    await zoomSky(page, '+', 10);
    await page.clock.fastForward(299);
    expect(radii).toHaveLength(0);
    await page.clock.fastForward(1);
    await expect(status).toContainText('Gaia DR4 · 1 source in');
    await zoomSky(page, '-', 3);
    await page.clock.fastForward(300);
    await expect(status).toContainText('Gaia DR4 · 2 sources in');
    expect(radii[1]).toBeGreaterThan(radii[0]);
    await zoomSky(page, '+', 3);
    await expect(page.locator('#gaiaRegion option[value^="dr4:"]')).toHaveCount(1);
    await page.clock.fastForward(300);
    await expect(status).toContainText('Gaia DR4 · 1 source in');
    expect(radii).toHaveLength(2);
});

test('429 pulse, stop choice and Retry-After use independent wall-clock deadlines', async ({page}) => {
    test.setTimeout(120000);
    await openMenu(page);
    await pauseArchiveClock(page);
    let attempts = 0;
    await page.route(endpoint, route => {
        attempts++;
        if (attempts === 1) return route.fulfill({status:429, headers:{'Retry-After':'60'}});
        if (attempts === 2) return route.fulfill({status:429});
        return csv(route,schema);
    });
    const toggle = page.locator('#gaiaExplorerToggle');
    const warning = page.locator('#gaiaBusyWarning');
    const retry = page.locator('#gaiaRetry');
    await toggle.check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    await expect(warning).toHaveText('Gaia DR4 unavailable. Archive is busy (HTTP 429).');
    await expect(warning).toHaveCSS('font-weight','700');
    await expect(warning).toHaveCSS('animation-name','gaia-busy-pulse');
    await expect(retry).toBeDisabled();
    await page.clock.fastForward(8000);
    await toggle.uncheck();
    await toggle.check();
    await page.clock.fastForward(1000);
    await expect(warning).toHaveClass('pulsing');
    await page.clock.fastForward(1000);
    await expect(warning).toHaveCSS('animation-name','none');
    await expect(retry).toBeDisabled();
    await page.clock.fastForward(50000);
    await expect(retry).toBeEnabled();
    expect(attempts).toBe(1);
    await retry.click();
    await expect(retry).toBeEnabled();
    await expect(warning).toHaveCSS('animation-name','none');
    await retry.click();
    await expect(warning).toBeEmpty();
});

test('the Gaia warning respects reduced motion and a keyboard stop across reopening', async ({page}) => {
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.route(endpoint, route => route.fulfill({status:429}));
    await openMenu(page);
    const toggle = page.locator('#gaiaExplorerToggle');
    await toggle.check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    const warning = page.locator('#gaiaBusyWarning');
    await expect(warning).toContainText('429');
    await expect(warning).toHaveCSS('animation-name','none');
    await page.emulateMedia({reducedMotion:'no-preference'});
    const stop = page.getByRole('button',{name:'Stop blinking'});
    await stop.focus();
    await page.keyboard.press('Enter');
    await toggle.uncheck();
    await toggle.check();
    await expect(warning).toHaveCSS('animation-name','none');
    await expect(stop).toBeHidden();
});

test('left Gaia panel centres then orbits, loads bounded regions and enriches only the pinned object', async ({page})=>{
    test.setTimeout(120000);
    const ops=[], errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(endpoint,async route=>{
        const q=new URL(route.request().url()).searchParams, op=q.get('op');
        ops.push(op);
        if(op==='schema') return csv(route,schema);
        if(op==='field') {
            const rows=Array.from({length:400},(_,i)=>[
                (BigInt(sourceId)+BigInt(i)).toString(),56.72+(i%20)*.005,24.12+Math.floor(i/20)*.005,
                i===0?5:12,10,.2,1].join(','));
            return csv(route,fields.join(',')+'\n'+rows.join('\n'));
        }
        if(op==='identity') {
            const ids = q.get('identifier') === 'HIP 17573' ? 'HIP 17573|Gaia DR4 ' + sourceId : 'HIP 12345';
            return csv(route,'main_id,otype,sp_type,ids\nFixture host,*,G2,' + ids);
        }
        if(op==='planets') return csv(route,'pl_name,hostname\nFixture b,Fixture host');
        if(op==='source') return csv(route,fields.join(',')+'\n'+sourceId+',56.72,24.12,5,10,.2,1');
        throw Error('Unexpected TAP operation '+op);
    });
    await openMenu(page);
    const toggle=page.locator('#gaiaExplorerToggle'), panel=page.locator('#gaiaExplorerPanel');
    await expect(toggle).not.toBeChecked();
    await expect(panel).toBeHidden();
    expect(ops).toEqual([]);
    await page.locator('#solarSystemOverviewToggle').check();
    const before=await page.evaluate(()=>window.camera.position.toArray());
    await toggle.check();
    await expect(panel).toBeVisible();
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Zoom in to load Gaia DR4');
    expect(ops).toEqual([]);
    await expect(page.locator('#gaiaViewport canvas')).toBeVisible();
    const left=await panel.boundingBox(),sky=await page.locator('#gaiaViewport').boundingBox();
    expect(left.x+left.width).toBeLessThanOrEqual(sky.x);
    await expect(page.locator('#rightPanels.floating')).toBeVisible();
    expect(sky.x+sky.width).toBeLessThanOrEqual((await page.locator('#rightPanels').boundingBox()).x);
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Brightest sources shown. Zoom in for fainter sources.');
    await page.locator('#gaiaReset').click();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Brightest sources shown');
    expect(ops).toEqual(['schema','field']);
    await page.locator('#gaiaRegion').selectOption('dr4:'+sourceId);
    await expect(page.locator('#gaiaObject')).toContainText('Fixture b');
    await expect(page.locator('#gaiaObject')).toContainText('100 pc');
    await expect(page.locator('#gaiaFieldScale')).toContainText('Sky from the Sun');
    await page.locator('#gaiaOrbit').click();
    await expect(page.locator('#gaiaFieldScale')).toContainText('Star-centred orbit');
    await zoomSky(page, '+');
    await page.locator('#gaiaReset').click();
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    await page.locator('#gaiaRegion').selectOption('hip:17573');
    await expect(page.locator('#gaiaObject')).toContainText('Hipparcos · Gaia DR4');
    await expect(page.locator('#gaiaObject')).toContainText('100 pc');
    await expect(page.locator('#gaiaFieldScale')).toContainText('Sky from the Sun');
    await page.locator('#gaiaClose').click();
    await expect(panel).toBeHidden();
    await expect(toggle).not.toBeChecked();
    await expect(page.locator('#solarSystemOverviewToggle')).toBeChecked();
    await expect(page.locator('#viewContent')).toBeVisible();
    expect(await page.evaluate(()=>window.camera.position.toArray())).toEqual(before);
    expect(errors).toEqual([]);
});

test('mobile reference sky survives unavailable DR4 and stale selection replies', async ({page})=>{
    test.setTimeout(120000);
    await page.setViewportSize({width:390,height:844});
    let attempts=0, releaseSlow;
    const slow=new Promise(resolve=>releaseSlow=resolve);
    const requested=[];
    await page.route(endpoint,async route=>{
        const q=new URL(route.request().url()).searchParams,op=q.get('op'),id=q.get('identifier');
        requested.push([op,id]);
        if(op==='schema' && ++attempts===1) return route.fulfill({status:429,body:'busy'});
        if(op==='schema') return csv(route,schema);
        if(op==='identity' && id==='HIP 113357') {
            await slow; return csv(route,'main_id,otype,sp_type,ids\nLate star,*,G,HIP 113357').catch(()=>{});
        }
        return csv(route,op==='planets'?'pl_name,hostname\n':'main_id,otype,sp_type,ids\n');
    });
    await openMenu(page);
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaiaSearch').fill('51 Pegasi system');
    await page.locator('#gaiaSearch').press('Enter');
    await expect(page.locator('#gaiaArchiveStatus')).toContainText('429');
    await expect(page.locator('#gaiaLicence')).not.toHaveAttribute('open','');
    await expect(page.locator('#gaiaReleaseCredit')).toContainText('ESA/Gaia/DPAC');
    await page.locator('#gaiaRegion').selectOption('hip:113357');
    await expect.poll(()=>requested.some(([op,id])=>op==='identity' && id==='HIP 113357')).toBe(true);
    await page.locator('#gaia-dest-star-clusters').selectOption('M45');
    const canvas = await page.locator('#gaiaViewport canvas').boundingBox();
    const pointing = await page.locator('#gaiaPointing').textContent();
    await page.mouse.move(canvas.x + canvas.width * .75, canvas.y + canvas.height * .8);
    await expect(page.locator('#gaiaPointing')).not.toHaveText(pointing);
    expect(requested.filter(([op]) => op === 'identity')).toHaveLength(1);
    const label = page.locator('#gaiaLabels .gaia-label').filter({hasText: /^Maia$/});
    await expect(label).toBeVisible();
    const position = await label.evaluate(node => {
        const bounds = node.getBoundingClientRect();
        return {x:bounds.left, y:bounds.top + 7};
    });
    await page.mouse.click(position.x, position.y);
    await expect(page.locator('#gaiaRegion')).toHaveValue('hip:17573');
    releaseSlow();
    await expect(page.locator('#gaiaObject')).toContainText('Maia');
    await expect(page.locator('#gaiaObject')).not.toContainText('Late star');
    await expect(page.locator('#gaiaOrbit')).toBeHidden();
    await expect(page.locator('#gaiaFieldTitle')).toContainText('Pleiades');
    await expect(page.locator('#gaiaScaleBar')).toBeVisible();
    await page.locator('#gaia-dest-galaxies').selectOption('LMC');
    await expect(page.locator('#gaiaLabels .pinned')).toHaveCount(0);
    await page.locator('#gaiaReset').click();
    await page.locator('#gaiaRetry').click();
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Zoom in to load Gaia DR4');
    const size=await page.locator('#gaiaViewport canvas').boundingBox();
    expect(size.width).toBeGreaterThan(280);
    expect(size.height).toBeGreaterThan(180);
    const menu = await page.locator('#ob_menu').boundingBox();
    await expect(page.locator('#timeWarpBox')).toBeHidden();
    const clock = await page.locator('#utcClockDisplay').boundingBox();
    expect(menu.y).toBeGreaterThanOrEqual(clock.y + clock.height - 1);
    expect(size.y).toBeGreaterThanOrEqual(menu.y + menu.height);
    expect(size.y+size.height).toBeLessThanOrEqual((await page.locator('#rightPanels').boundingBox()).y);
    await page.locator('#gaiaClose').click();
    await expect(page.locator('#gaiaViewport')).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
