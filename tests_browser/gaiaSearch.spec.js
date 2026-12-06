import { expect, test } from '@playwright/test';
import { zoomSky } from './fixtures/gaiaNavigation.js';

for (const [viewer,width] of [['main',1280],['main',390],['standalone',1280],['standalone',390]]) {
    test(viewer+' keeps search first and pairs the last two catalogue menus at '+width+'px',async ({page,context})=>{
        await page.setViewportSize({width,height:900});
        if (viewer==='main') {
            await page.goto('/index.html',{waitUntil:'domcontentloaded'});
            await page.locator('#gaiaExplorerToggle').check();
        } else {
            await context.setOffline(true);
            await page.goto(new URL('../gaia-standalone.html',import.meta.url).href);
        }
        const panel=page.locator('#gaiaExplorerPanel');
        const overview=panel.locator('#gaiaOverview');
        const search=panel.getByRole('combobox',{name:'Search the sky'});
        await expect(search).toBeEnabled();
        await expect(overview).toHaveJSProperty('open',false);
        await overview.locator('summary').click();
        await expect(overview.getByRole('link',{name:'Gaia mission'})).toBeVisible();
        await overview.locator('summary').click();
        const controls=[
            search,
            panel.getByRole('combobox',{name:'Galaxies',exact:true}),
            panel.getByRole('combobox',{name:'Black holes, quasars and other objects'}),
            panel.getByRole('combobox',{name:'Exoplanets'})
        ];
        const [input,galaxies,blackHoles,planets]=await Promise.all(controls.map(control=>control.boundingBox()));
        expect(input.y+input.height).toBeLessThanOrEqual(galaxies.y);
        expect(blackHoles.x+blackHoles.width).toBeLessThanOrEqual(planets.x);
        expect(Math.abs(blackHoles.y+blackHoles.height-planets.y-planets.height)).toBeLessThan(2);
        expect(planets.x+planets.width).toBeLessThanOrEqual(width);
        const navigation=panel.getByRole('region',{name:'Navigation'});
        await expect(navigation.getByRole('combobox',{name:'Quick destinations'})).toHaveCount(0);
        await expect(navigation.getByRole('button',{name:/^Zoom (in|out)$/i})).toHaveCount(0);
        await expect(navigation.getByRole('link',{name:/DSS2/})).toHaveCount(0);
        await expect(panel.locator('#gaiaLicence a[href*="DSSColor"]')).toHaveCount(1);
        await expect(panel.getByRole('combobox',{name:'Explore this region'})).toBeVisible();
        await expect(panel.getByRole('checkbox',{name:'Catalogue markers'})).toBeChecked();
        await expect(panel.getByRole('heading',{name:'Object and sky information'})).toBeVisible();
        await expect(panel.locator('#gaiaArchiveStatus')).toBeHidden();
        const scale=page.locator('#gaiaFieldScale'), original=await scale.textContent();
        await search.fill('M-');
        await search.press('Minus');
        await expect(search).toHaveValue('M--');
        await expect(scale).toHaveText(original);
        await zoomSky(page,'+');
        await expect(scale).not.toHaveText(original);
        const zoomed=await scale.textContent();
        await zoomSky(page,'-');
        await expect(scale).not.toHaveText(zoomed);
    });
}

test('offline search follows aliases, planet hosts and camera movement', async ({page,context})=>{
    const remote=[];
    page.on('request',req=>{ if (/^https?:/.test(req.url())) remote.push(req.url()); });
    await context.setOffline(true);
    await page.goto(new URL('../gaia-standalone.html',import.meta.url).href);
    const search=page.getByRole('combobox',{name:'Search the sky'});
    const pointing=page.locator('#gaiaPointing'), details=page.locator('#gaiaObject');
    for (const [query,title] of [['The Pleiades (M45)','Pleiades'],['Large Magellanic Cloud','Large Magellanic Cloud'],['51 Pegasi system','51 Pegasi system']]) {
        await search.fill(query);
        await search.press('Enter');
        await expect(page.locator('#gaiaFieldTitle')).toContainText(title);
    }
    for (const query of ['M31','M 31','NGC 224','Andromeda Galaxy']) {
        await search.fill(query);
        const option=page.getByRole('option',{name:'Andromeda Galaxy · Galaxy · M31',exact:true});
        await expect(option).toBeVisible();
        await search.press('ArrowDown');
        await expect(option).toHaveAttribute('aria-selected','true');
        await search.press('Enter');
        await expect(pointing).toContainText('10.6847°');
        await expect(details).toContainText('Andromeda Galaxy');
    }
    await search.fill('NGC 1976');
    await page.getByRole('option',{name:'Orion Nebula · Nebula · M42'}).click();
    await expect(details).toContainText('Orion Nebula');
    await expect(pointing).toContainText('83.8201°');
    await expect(page.locator('#gaiaFieldScale')).toContainText('2.0°');
    const planets=page.getByRole('combobox',{name:'Exoplanets'});
    await planets.selectOption('51 Peg b');
    await expect(pointing).toContainText('344.3675°');
    await expect(details).toContainText('4.2307966 days');
    await expect(page.locator('#gaiaTargetMarker')).toHaveAttribute('data-label','51 Peg');
    await search.fill('trappist 1 e');
    await search.press('Enter');
    await expect(planets).toHaveValue('TRAPPIST-1 e');
    await expect(pointing).toContainText('346.6264°');
    await expect(details).toContainText('6.101013 days');
    const marker=page.locator('#gaiaTargetMarker');
    await expect(marker).toBeVisible();
    await expect(marker).toHaveAttribute('data-label','TRAPPIST-1');
    const before=await marker.boundingBox();
    const box=await page.locator('#gaiaViewport canvas').boundingBox();
    const x=box.x+box.width/2, y=box.y+box.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+65,y,{steps:4});
    await page.mouse.up();
    await expect.poll(async()=>(await marker.boundingBox()).x).toBeGreaterThan(before.x+55);
    const scale=await page.locator('#gaiaFieldScale').textContent();
    await zoomSky(page, '+');
    await expect(page.locator('#gaiaFieldScale')).not.toHaveText(scale);
    await search.fill('Gaia DR3 380406288496169728');
    await search.press('Enter');
    await expect(details).toContainText('Gaia DR3 380406288496169728');
    await search.fill('HIP 2');
    await search.press('Enter');
    await expect(page.locator('#gaiaFieldTitle')).toHaveText('HIP 2');
    await search.fill('an unknown object 71234');
    await expect(page.locator('#gaiaSearchStatus')).toHaveText('No matches in the offline catalogue.');
    expect(remote).toEqual([]);
});

test('main explorer resolves an online name and distinguishes a miss from an outage', async ({page})=>{
    let attempts=0;
    await page.route('**/nph-sesame/**',route=>{
        const name=decodeURIComponent(new URL(route.request().url()).search.slice(1));
        if (name==='service down' && ++attempts===1) return route.fulfill({status:503});
        const result=name==='NGC 7331'
            ? '<Resolver><oname>NGC  7331</oname><otype>LIN</otype><MType>SAb</MType><jradeg>339.26687752</jradeg><jdedeg>34.4157778</jdedeg></Resolver>'
            : '<INFO>*** NNNothing found ***</INFO>';
        return route.fulfill({contentType:'application/xml',body:'<Sesame><Target>'+result+'</Target></Sesame>'});
    });
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await page.locator('#gaiaExplorerToggle').check();
    const search=page.getByRole('combobox',{name:'Search the sky'});
    await search.fill('NGC 7331');
    await search.press('Enter');
    await expect(page.locator('#gaiaObject')).toContainText('NGC 7331');
    await expect(page.locator('#gaiaPointing')).toContainText('339.2669°');
    await expect(page.locator('#gaiaFieldTitle')).toHaveText('NGC 7331');
    await search.fill('missing object');
    await expect(page.locator('#gaiaSearchStatus')).toHaveText('No matches found.');
    await search.fill('service down');
    await expect(page.locator('#gaiaSearchStatus')).toHaveText('Online name lookup unavailable.');
    const retry=page.getByRole('button',{name:'Retry name lookup'});
    await search.press('Tab');
    await expect(retry).toBeFocused();
    await retry.press('Enter');
    await expect(page.locator('#gaiaSearchStatus')).toHaveText('No matches found.');
    await expect(retry).toBeHidden();
    expect(attempts).toBe(2);
    await search.fill('Nebula');
    await search.press('ArrowDown');
    await search.press('Escape');
    await expect(search).toHaveAttribute('aria-expanded','false');
    await expect(page.locator('#gaiaExplorerPanel')).toBeVisible();
});
