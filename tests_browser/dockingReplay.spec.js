import {test,expect} from '@playwright/test';

test('dock filter uses documented pairs and the replay restores the map slider and keyboard focus',async({page})=>{
    test.setTimeout(120000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    const filter=page.getByRole('button',{name:'Docked satellites',exact:true});
    await expect(filter).toBeAttached({timeout:40000});
    await page.locator('#catalogPanel').evaluate(panel=>{
        if (!panel.getClientRects().length)document.querySelector('[data-collapsible-target="catalogPanel"]')?.click();
    });
    await filter.click();
    const list=page.locator('#dockDirectory');
    await expect(list).toBeVisible();
    await expect(list).not.toContainText('ASTRA 3B');
    const simulation=page.locator('#dockSimulation');
    await expect(simulation).toContainText('Simulated approach');
    await simulation.getByRole('button',{name:'Docking replay'}).click();
    await expect(page.locator('#dockReplay[data-ready="true"] .dock-tile:visible')).toHaveCount(4,{timeout:45000});
    await page.locator('#dockReplay [data-exit]').click();
    await expect(page.locator('#dockReplay')).toHaveCount(0);
    await page.locator('#includeHistoricalTrackedObjects').check();
    await expect(list).toContainText('Intelsat 901');
    await expect(list.getByRole('link',{name:/Intelsat 901/})).toHaveAttribute('href',/norad=26824&compare=44625/);
    await filter.click();
    await page.locator('#openTrackedResults').click();
    const search=page.locator('#trackedResultsSearch');
    const launch=page.getByRole('button',{name:'Docking replay',exact:true});
    await search.fill('MEV-2');await expect(launch).toHaveCount(0);
    for(const query of ['ASTRA-3B','MEV1','36581','MEV 1']){
        await search.fill(query);await expect(launch).toBeVisible();
    }
    const old=await page.locator('#timeWarpSlider').inputValue();
    await launch.click();
    const dialog=page.locator('#dockReplay');
    await expect(dialog).toHaveAttribute('data-ready','true',{timeout:45000});
    await expect(dialog.locator('canvas')).toHaveCount(1);
    await expect(dialog.locator('.dock-tile:visible')).toHaveCount(4);
    await expect(dialog.locator('.dock-data output')).toHaveText([/GEO.*km/,/Gap.*m/,/Closing.*m\/s/,/Axis.*Offset/]);
    await expect(dialog.locator('.dock-badge')).toHaveText(Array(4).fill('SIM · Align'));
    await dialog.getByRole('button',{name:'Maximize Side view'}).click();
    await expect(dialog.locator('.dock-tile:visible')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog.locator('.dock-tile:visible')).toHaveCount(4);
    const time=dialog.locator('time');
    const before=await time.innerText();
    await dialog.locator('[data-play]').click();
    await expect(time).not.toHaveText(before);
    await dialog.locator('[data-play]').click();
    await dialog.locator('#timeWarpSlider').press('End');
    await expect(dialog.locator('[data-phase]')).toHaveText('Connected');
    await expect(dialog.locator('.dock-readings strong').first()).toHaveText('0 cm');
    await dialog.locator('[data-prev]').click();
    await expect(dialog.locator('[data-phase]')).toHaveText('Capture');
    await dialog.locator('[data-mode=history]').click();
    await expect(dialog.locator('.dock-readings label').first()).toHaveText('Centre separation');
    await expect(dialog.locator('[data-quality]')).not.toHaveText('SIMULATION');
    await dialog.locator('[data-mode=live]').click();
    await expect(dialog.locator('#timeWarpSlider')).toBeDisabled();
    await dialog.locator('[data-exit]').click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('#timeWarpBox #timeWarpSlider')).toHaveValue(old);
    await expect(launch).toBeFocused();
    expect(errors).toEqual([]);
});

test('static replay is responsive and restores a bookmarked simulated instant',async({page})=>{
    test.setTimeout(90000);
    await page.setViewportSize({width:390,height:844});
    await page.route('**/api/docking-history',route=>route.abort());
    await page.goto('/index.html?replay=docking&mode=sim&v=1&frame=45990',{waitUntil:'domcontentloaded'});
    const dialog=page.locator('#dockReplay');
    await expect(dialog.locator('[data-phase]')).toHaveText('Final',{timeout:45000});
    await expect(dialog.getByRole('button',{name:/Exit replay/})).toBeInViewport();
    expect(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    for(const tile of await dialog.locator('.dock-tile').all())await expect(tile).toBeInViewport({ratio:.95});
    await dialog.locator('[data-mark]').click();
    await dialog.locator('[data-start]').click();
    await expect(dialog.locator('[data-phase]')).toHaveText('Drift');
    await dialog.locator('[aria-label="Go to bookmark"]').selectOption('0');
    await expect(dialog.locator('[data-phase]')).toHaveText('Final');
    const home=dialog.getByRole('button',{name:'Back to model'});
    await expect(home).toBeInViewport();
    await home.click();
    await expect(page).toHaveURL(/display_satellite\.html\?norad=36581/);
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('#modelEarth')).toBeChecked();
    await expect(page.locator('#modelBehindEarth')).toHaveAttribute('aria-pressed','true',{timeout:30000});
});

test('Andromeda live gallery opens Gaia and can navigate to a different field',async({page})=>{
    test.setTimeout(90000);
    await page.goto('/index.html?demo=andromeda',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#gaiaFieldTitle')).toContainText('Andromeda',{timeout:45000});
    await page.locator('#gaiaSearch').fill('M45');
    await page.getByRole('option',{name:/Pleiades/i}).first().click();
    await expect(page.locator('#gaiaFieldTitle')).toContainText('Pleiades');
});
