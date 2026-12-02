import { expect, test } from '@playwright/test';

const endpoint = '**/api/gaia/tap?**';
const sourceId = '65283232316451328';
const fields = ['source_id','ra','dec','phot_g_mean_mag','parallax','parallax_error','ruwe'];
const schema = 'table_name,column_name\n' + fields.map(col=>'gaiadr4.gaia_source,'+col).join('\n');
const csv = (route,body) => route.fulfill({contentType:'text/csv',body});

async function openMenu(page) {
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#versionDisplay a'));
    await page.locator('#viewAccordionHeader').click();
}

test('429 pulse, stop choice and Retry-After use independent wall-clock deadlines', async ({page}) => {
    test.setTimeout(120000);
    await openMenu(page);
    await page.clock.install({time:new Date('2026-12-02T00:00:00Z')});
    await page.clock.pauseAt(new Date('2026-12-02T00:00:05Z'));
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
    await expect(page.locator('#gaiaArchiveStatus')).toContainText('Zoom in to load Gaia DR4');
    expect(ops).toEqual(['schema']);
    await expect(page.locator('#gaiaViewport canvas')).toBeVisible();
    const left=await panel.boundingBox(),sky=await page.locator('#gaiaViewport').boundingBox();
    expect(left.x+left.width).toBeLessThanOrEqual(sky.x);
    await page.locator('#gaiaDestination').selectOption('pleiades');
    await expect(page.locator('#gaiaArchiveStatus')).toContainText('Showing a sample. Zoom in for more stars.');
    await page.locator('#gaiaReset').click();
    await page.locator('#gaiaDestination').selectOption('pleiades');
    await expect(page.locator('#gaiaArchiveStatus')).toContainText('Showing a sample');
    expect(ops).toEqual(['schema','field']);
    await page.locator('#gaiaRegion').selectOption('dr4:'+sourceId);
    await expect(page.locator('#gaiaObject')).toContainText('Fixture b');
    await expect(page.locator('#gaiaObject')).toContainText('100 pc');
    await expect(page.locator('#gaiaFieldScale')).toContainText('Sky from the Sun');
    await page.locator('#gaiaOrbit').click();
    await expect(page.locator('#gaiaFieldScale')).toContainText('Star-centred orbit');
    await page.locator('#gaiaZoomIn').click();
    await page.locator('#gaiaReset').click();
    await page.locator('#gaiaDestination').selectOption('pleiades');
    await page.locator('#gaiaRegion').selectOption('hip:17573');
    await expect(page.locator('#gaiaObject')).toContainText('Hipparcos · Gaia DR4');
    await expect(page.locator('#gaiaObject')).toContainText('100 pc');
    await expect(page.locator('#gaiaFieldScale')).toContainText('Sky from the Sun');
    await page.locator('#gaiaClose').click();
    await expect(panel).toBeHidden();
    await expect(toggle).not.toBeChecked();
    await expect(page.locator('#solarSystemOverviewToggle')).toBeChecked();
    await expect(page.locator('#viewAccordionHeader')).toHaveAttribute('aria-expanded','true');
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
    await expect(page.locator('#gaiaArchiveStatus')).toContainText('429');
    await expect(page.locator('#gaiaLicence')).not.toHaveAttribute('open','');
    await expect(page.locator('#gaiaReleaseCredit')).toContainText('ESA/Gaia/DPAC');
    await page.locator('#gaiaDestination').selectOption('pegasi');
    await page.locator('#gaiaRegion').selectOption('hip:113357');
    await expect.poll(()=>requested.some(([op,id])=>op==='identity' && id==='HIP 113357')).toBe(true);
    await page.locator('#gaiaDestination').selectOption('pleiades');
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
    await page.locator('#gaiaDestination').selectOption('lmc');
    await expect(page.locator('#gaiaLabels .pinned')).toHaveCount(0);
    await page.locator('#gaiaReset').click();
    await page.locator('#gaiaRetry').click();
    await expect(page.locator('#gaiaArchiveStatus')).toContainText('Zoom in to load Gaia DR4');
    const size=await page.locator('#gaiaViewport canvas').boundingBox();
    expect(size.width).toBeGreaterThan(280);
    expect(size.height).toBeGreaterThan(180);
    const menu = await page.locator('#ob_menu').boundingBox();
    const clockControls = await page.locator('#timeWarpBox').boundingBox();
    expect(menu.y).toBeGreaterThanOrEqual(clockControls.y + clockControls.height - 1);
    expect(size.y).toBeGreaterThanOrEqual(menu.y + menu.height);
    await page.locator('#gaiaClose').click();
    await expect(page.locator('#gaiaViewport')).toBeHidden();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
