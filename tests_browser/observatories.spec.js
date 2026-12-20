import {expect,test} from '@playwright/test';
import fs from 'node:fs';

const data=JSON.parse(fs.readFileSync('data/ephemeris/observatories/catalog.json','utf8'));
const rows='#trackedResultsRows [data-object]';
const target=(page,id)=>page.locator(rows).filter({visible:true}).and(page.locator('[data-object="'+id+'"]'));
const category=(page,name)=>page.getByRole('button',{name,exact:true});
const at=async(page,value)=>{
    await page.locator('#observatoryAt').fill(value);
    await page.locator('#observatoryGo').click();
};
async function start(page,where='index.html') {
    await page.goto('/'+where,{waitUntil:'domcontentloaded'});
    await expect(category(page,'Telescope')).toBeVisible({timeout:60000});
}

test('default Earth camera opens sunward at summer and winter UTC and can turn away', async ({page}) => {
    test.setTimeout(120000);
    for (const iso of ['2026-06-21T12:00:00Z', '2026-12-02T00:00:00Z']) {
        await page.clock.setFixedTime(new Date(iso));
        await start(page);
        const alignment = () => page.evaluate(async () => {
            const {sunSceneVectorFromJD} = await import('/js/drawDayNight.js');
            const sun = sunSceneVectorFromJD(Date.now()/86400000 + 2440587.5).normalize();
            return window.camera.position.clone().normalize().dot(sun);
        });
        expect(await alignment()).toBeGreaterThan(.99999);
        const canvas=await page.locator('body > canvas').boundingBox();
        const x=canvas.x+canvas.width/2, y=canvas.y+canvas.height/2;
        await page.mouse.move(x,y);
        await page.mouse.down();
        await page.mouse.move(x+canvas.width/4,y,{steps:5});
        await page.mouse.up();
        await expect.poll(alignment).toBeLessThan(.95);
    }
});

test('globe preserves the previous camera and clock, offers both L2 scales, and keeps retired models available',async({page})=>{
    test.setTimeout(150000);
    const errors=[],downloads=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('request',req=>{if(req.url().includes('/telescopes/webb.glb')) downloads.push(req.url());});
    await start(page);
    await page.locator('#timeWarpPause').click();
    await expect(page.locator('#timeWarpVal')).toContainText('Paused');
    await expect.poll(()=>page.locator('#utcClockDisplay').innerText()).toMatch(/UTC/);
    const before=await page.locator('#utcClockDisplay').innerText();
    const camera=await page.evaluate(()=>window.camera.position.toArray());
    await category(page,'Telescope').click();
    await expect(page.locator(rows)).toHaveCount(15);
    await expect(page.locator('.observatory-count')).toHaveText('15 / 15');
    await page.locator('#trackedResultsSearch').fill('JWST');
    await page.locator('#trackedResultsSearch').press('ArrowDown');
    await expect(page.locator('#trackedResultsViewport')).toBeFocused();
    await expect(page.locator('#trackedResultsViewport')).toHaveAttribute('aria-activedescendant', await target(page,'webb').getAttribute('id'));
    await page.keyboard.press('Enter');
    await at(page,'2026-12-02T00:00:00');
    await expect(page.locator('#observatoryStatus')).toContainText('NASA/JPL Horizons');
    await expect(page.locator('.observatory-marker.l2')).toBeVisible();
    const sameTime=await page.locator('#observatoryAt').inputValue();
    await category(page,'Show Sun and Earth').click();
    await expect(page.locator('.observatory-marker.sun')).toBeVisible();
    await category(page,'Return to local orbit').click();
    await expect(page.locator('#observatoryAt')).toHaveValue(sameTime);
    expect(downloads).toHaveLength(0);
    await category(page,'Inspect model').click();
    await expect(page.frameLocator('#selectedModelPreview iframe').locator('#statusMessage')).toContainText('webb.glb');
    await expect(page.locator('#observatoryDownload')).toHaveAttribute('href','obj/exports/telescope-webb.zip');
    await category(page,'Back').click();
    await expect(page.locator('#observatoryViewport')).toBeHidden();
    await expect(page.locator('#utcClockDisplay')).toHaveText(before);
    expect(await page.evaluate(()=>window.camera.position.toArray())).toEqual(camera);
    await expect(page.locator('#trackedResultsSearch')).toHaveValue('JWST');
    await page.locator('#trackedResultsSearch').fill('NEOWISE');
    await target(page,'wise').click();
    await at(page,'2026-12-02T00:00:00');
    await expect(page.locator('#observatoryStatus')).toContainText('Position unavailable for this date');
    await expect(category(page,'Inspect model')).toBeEnabled();
    await page.locator('#observatoryHistory').click();
    await expect(page.locator('#observatoryFrame')).toContainText('Earth-centred');
    await expect(page.locator('#observatoryStatus')).toContainText('2017-06');
    await category(page,'Back').click();
    await page.locator('#trackedResultsSearch').fill('Hipparcos');
    await target(page,'hipparcos').click();
    await page.locator('#observatoryHistory').click();
    await expect(page.locator('#observatoryStatus')).toContainText('1991-03');
    await expect(page.locator('.observatory-marker.earth')).toBeVisible();
    await category(page,'Back').click();
    await page.locator('#trackedResultsSearch').fill('Gaia');
    await target(page,'gaia').click();
    await at(page,'2025-03-15T00:00:00');
    await expect(page.locator('.observatory-marker.l2')).toBeVisible();
    await at(page,'2025-04-15T00:00:00');
    await expect(page.locator('.observatory-marker.sun')).toBeVisible();
    await expect(page.locator('#observatoryFrame')).toContainText('Sun-centred');
    await page.locator('#orbitTypeFilter [data-orbit-filter="MEO"]').click();
    await page.locator('#closeTrackedResults').click();
    await expect(page.locator('#trackedResultsDrawer')).toBeHidden();
    await expect(category(page,'Telescope')).toHaveAttribute('aria-pressed','false');
    expect(errors).toEqual([]);
});

test('standalone viewer loads all 15 GLBs, serves each OBJ, and carries UTC into the orbit viewer',async({page,request})=>{
    test.setTimeout(240000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await start(page,'display_satellite.html?at=2017-06-01T00:00:00Z');
    await category(page,'Telescope').click();
    await expect(page.locator(rows)).toHaveCount(15);
    for (const item of data.telescopes) {
        await target(page,item.id).click();
        const asset=item.model||'telescopes/'+item.id+'.glb';
        await expect(page.locator('#statusMessage')).toContainText(asset);
        await expect(page.locator('#statusPill')).not.toHaveText(/Loading|Error/i);
        await expect(page.locator('#wavefrontDownload')).toHaveAttribute('href','obj/exports/telescope-'+item.id+'.zip');
        const archive=await request.get('/obj/exports/telescope-'+item.id+'.zip');
        expect(archive.ok()).toBe(true);
        expect((await archive.body()).readUInt16LE()).toBe(0x4b50);
        await expect(page.locator('#observatoryViewOrbit')).toHaveAttribute('href',new RegExp('observatory='+item.id));
        await category(page,'Back to results').click();
    }
    await page.locator('#trackedResultsSearch').fill('K2');
    await expect(page.locator(rows)).toHaveCount(1);
    await target(page,'kepler').click();
    const link=page.locator('#observatoryViewOrbit');
    expect(new URL(await link.getAttribute('href')).searchParams.get('at')).toBe('2017-06-01T00:00:00Z');
    const close=page.getByRole('link',{name:'View spacecraft in orbit'});
    const destination=new URL(await close.getAttribute('href'));
    expect(destination.searchParams.get('observatory')).toBe('kepler');
    expect(destination.searchParams.get('at')).toBe('2017-06-01T00:00:00Z');
    await close.click();
    await expect(page.locator('#observatoryName')).toHaveText('Kepler / K2',{timeout:60000});
    await expect(page.locator('#observatoryFrame')).toContainText('Sun-centred');
    await expect(page.locator('#observatoryStatus')).toContainText('NASA/JPL Horizons',{timeout:45000});
    await expect(page.locator('#observatoryAt')).toHaveValue(/^2017-06-01T00:00/);
    await expect(page.locator('.observatory-marker.model-caption')).toHaveText('Kepler / K2',{timeout:45000});
    await expect(page.locator('#observatoryFollow')).toHaveText('View full orbit');
    expect(errors).toEqual([]);
});

test('phone categories fit, comet lookup requires explicit selection, and the standalone link opens the chosen comet',async({page})=>{
    test.setTimeout(120000);
    await page.setViewportSize({width:390,height:844});
    const lookups=[];
    await page.route('**/api/observatory/orbit?designation=*',async route=>{
        lookups.push(new URL(route.request().url()).searchParams.get('designation'));
        await route.fulfill({json:{id:'12P',name:'12P/Pons-Brooks'}});
    });
    await start(page,'display_satellite.html?at=2026-12-02T00:00:00Z');
    const labels=await Promise.all(['Space station','Telescope','Comets'].map(n=>category(page,n).boundingBox()));
    expect(labels.every(b=>Math.abs(b.y-labels[0].y)<2 && Math.abs(b.width-labels[0].width)<2)).toBe(true);
    await category(page,'Comets').click();
    await expect(page.locator(rows)).toHaveCount(4);
    await page.locator('#trackedResultsSearch').fill('12P');
    await expect(page.locator('#observatoryLookup')).toBeVisible();
    expect(lookups).toEqual([]);
    await page.locator('#observatoryLookup').click();
    await expect(page.locator('#observatoryViewOrbit')).toHaveText('Open in Solar System');
    await expect(page.locator('#observatoryViewOrbit')).toHaveAttribute('href',/observatory=12P/);
    expect(lookups).toEqual(['12P']);
    await expect(page.getByRole('link',{name:'Follow comet'})).toHaveAttribute('href',/observatoryView=object/);
    await category(page,'Back to results').click();
    await page.locator('#trackedResultsSearch').fill('Halley');
    await target(page,'1P').click();
    await page.locator('#observatoryViewOrbit').click();
    await expect(page.locator('#observatoryName')).toHaveText('1P/Halley',{timeout:60000});
    await expect(page.locator('#observatoryFollow')).toBeEnabled({timeout:45000});
    await expect(page.locator('.observatory-marker.target')).toHaveText('1P/Halley');
    await expect(page.locator('#observatoryStatus')).toContainText('NASA/JPL Horizons');
    await category(page,'Back to model').click();
    await expect(page.locator('#observatoryFollow')).toHaveText('View full orbit');
    await expect(page.locator('.observatory-marker.target')).toBeVisible();
    const sky=await page.locator('#observatorySky').boundingBox();
    const panel=await page.locator('#catalogPanel').boundingBox();
    expect(sky.height).toBeGreaterThan(120);
    expect(sky.y+sky.height).toBeLessThanOrEqual(panel.y+1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('satellite camera presets follow Hubble in the main scene and retain manual pan during playback',async({page})=>{
    test.setTimeout(150000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await start(page,'index.html?observatory=hubble&at=2026-12-02T00:00:00Z');
    const follow=page.locator('#observatoryFollow');
    await expect(page.locator('#observatoryName')).toHaveText('Hubble Space Telescope',{timeout:60000});
    await expect(follow).toBeEnabled({timeout:45000});
    const utc=await page.locator('#observatoryAt').inputValue();
    const bar=page.locator('#observatoryOrbitBar');
    await expect(bar.getByRole('button',{name:'View full orbit',exact:true})).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('#observatoryIdentity')).toContainText('20580');
    await expect(page.locator('#observatoryRange')).toContainText('6,843.9 km');
    await expect(page.locator('#catalogPanel #observatoryShowOrbit')).toHaveCount(0);
    await bar.getByLabel('Show Earth').uncheck();
    await bar.getByRole('button',{name:'Back to model'}).click();
    await expect(bar.getByLabel('Show Earth')).toBeChecked();
    await expect(bar.getByRole('button',{name:'Earth behind Hubble Space Telescope'})).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.observatory-marker.earth')).toBeHidden();
    const model=page.locator('#observatorySky .model-caption');
    await expect(model).toHaveText('Hubble Space Telescope',{timeout:45000});
    await expect(page.locator('#selectedModelPreview iframe')).toHaveCount(0);
    await expect(follow).toHaveText('View full orbit');
    const canvas=page.locator('#observatorySky canvas');
    const outward=await canvas.screenshot();
    await bar.getByRole('button',{name:'Earth-facing side'}).click();
    await expect(bar.getByRole('button',{name:'Earth-facing side'})).toHaveAttribute('aria-pressed','true');
    expect(outward.equals(await canvas.screenshot())).toBe(false);
    await bar.getByRole('button',{name:'Side view'}).click();
    await expect(page.locator('#observatoryAt')).toHaveValue(utc);
    const box=await canvas.boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    const original=await model.boundingBox();
    await page.mouse.move(x,y);
    await page.mouse.down({button:'right'});
    await page.mouse.move(x+50,y+12,{steps:5});
    await page.mouse.up({button:'right'});
    const panned=await model.boundingBox();
    expect(Math.abs(panned.x-original.x)).toBeGreaterThan(25);
    await page.locator('#timeWarpUnit').selectOption('60000');
    await page.locator('#timeWarpSlider').fill('1');
    await expect(page.locator('#observatoryAt')).not.toHaveValue(utc);
    await expect(page.locator('#observatoryRange')).not.toHaveText('6,843.9 km');
    expect(Math.abs((await model.boundingBox()).x-panned.x)).toBeLessThan(15);
    await page.locator('#timeWarpPause').click();
    await follow.click();
    await expect(model).toHaveCount(0);
    const orbit=await canvas.screenshot();
    await page.locator('#observatoryShowOrbit').uncheck();
    expect(orbit.equals(await canvas.screenshot())).toBe(false);
    await bar.getByRole('button',{name:'Fit Earth'}).click();
    await expect(bar.getByRole('button',{name:'Fit Earth'})).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.observatory-marker.earth')).toBeVisible();
    expect(errors).toEqual([]);
});

test('telescope lighting follows UTC and preserves time for optical and spin axes', async({page})=>{
    test.setTimeout(240000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if (/Shader Error|VALIDATE_STATUS|GL_INVALID/.test(m.text())) errors.push(m.text());});
    const light=page.locator('#observatoryLightMode');
    const label=page.locator('#observatorySunlight');
    const canvas=page.locator('#observatorySky canvas');
    const clock=page.locator('#observatoryAt');
    const camera=name=>page.locator('#observatoryOrbitBar [data-camera="'+name+'"]');
    for (const id of ['hubble','webb','chandra','gaia']) {
        const day=id==='gaia'?'2020-06-01':'2026-12-02';
        await start(page,'index.html?observatory='+id+'&at='+day+'T00:00:00Z&observatoryView=object');
        await expect(page.locator('#observatorySky .model-caption')).toBeVisible({timeout:45000});
        await expect(light).toHaveValue('photo');
        await expect(page.locator('#observatoryAxis')).toHaveText(id==='gaia'?'Spin axis to Sun':'Optical axis to Sun');
        if (id==='hubble') {
            await expect(label).toContainText('Umbra');
            await at(page,'2026-12-02T00:23:58');
            await expect(label).toContainText('Penumbra');
            await at(page,'2026-12-02T00:40:00');
        } else {
            await expect(camera('object')).toHaveAttribute('aria-pressed','true');
            if (id==='webb') await expect(page.locator('#observatoryAngle')).toHaveAttribute('max','135');
            else await expect(camera('object')).toHaveText('Instrument view');
        }
        await expect(label).toHaveText('Full sunlight');
        const utc=await clock.inputValue();
        const original=await canvas.screenshot();
        await light.selectOption('scientific');
        expect(original.equals(await canvas.screenshot())).toBe(false);
        await light.selectOption('inspection');
        await expect(label).toHaveText('Fixed studio lighting');
        const angle=id==='gaia'?'122':'100';
        await page.locator('#observatoryAngle').fill(angle);
        await expect(page.locator('#observatoryDegrees')).toHaveText(angle+'°');
        await light.selectOption('photo');
        await camera('sunward').evaluate(button=>button.click());
        await expect(camera('sunward')).toHaveAttribute('aria-pressed','true');
        expect(original.equals(await canvas.screenshot())).toBe(false);
        await expect(clock).toHaveValue(utc);
        await page.locator('#observatoryFollow').click();
        await expect(light).toBeHidden();
    }
    expect(errors).toEqual([]);
});

test('Back restores the selected space station, its model link and its paused camera',async({page})=>{
    test.setTimeout(150000);
    await start(page);
    await category(page,'Space station').click();
    const station=page.locator('#trackedResultsDrawer').getByRole('option').filter({hasText:'Tiangong Space Station'});
    await station.click({timeout:60000});
    const link=page.locator('#selectedModelViewerLink');
    await expect(link).toHaveAttribute('href',/norad=48274/);
    await page.locator('#timeWarpPause').click();
    await expect(page.locator('#timeWarpVal')).toContainText('Paused');
    await page.waitForFunction(()=>{
        const state=window.openbexiSimulation.snapshot();
        return state.selectedNoradId==='48274' && state.selectedDetailedModelVisible &&
            state.selectedPosition?.some(value=>value!==0) && !state.cameraTransitionActive;
    },undefined,{timeout:60000});
    const href=await link.getAttribute('href');
    const original=await page.evaluate(()=>window.openbexiSimulation.snapshot());
    await category(page,'Telescope').click();
    await target(page,'webb').click();
    await expect(page.locator('#observatoryFollow')).toBeEnabled({timeout:45000});
    await category(page,'Back to model').click();
    await expect(page.locator('.observatory-marker.model-caption')).toBeVisible({timeout:45000});
    await category(page,'Back').click();
    await expect(page.locator('#observatoryViewport')).toBeHidden();
    await expect(link).toHaveAttribute('href',href);
    const restored=await page.evaluate(()=>window.openbexiSimulation.snapshot());
    expect(restored.selectedNoradId).toBe('48274');
    for (const key of ['cameraPosition','cameraTarget']) {
        expect(Math.hypot(...restored[key].map((v,i)=>v-original[key][i]))).toBeLessThan(1e-9);
    }
    await expect(page.locator('#timeWarpVal')).toContainText('Paused');
});
