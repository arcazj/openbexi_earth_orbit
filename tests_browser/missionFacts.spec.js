import {test, expect} from '@playwright/test';

test('Intelsat 19 shows dated mission facts in the globe and spacecraft viewer', async ({page}, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize({width: 1440, height: 960});
    await page.route('**/refresh-elements', route => route.fulfill({json: {element_set: null}}));
    for (const [path, selector] of [
        ['/index.html?share=1&sat=38356&orbit=GEO&objects=PAYLOAD&view3D=1', '#selectedSatelliteDetailPanel'],
        ['/display_satellite.html?norad=38356', '#satelliteFactsGrid']
    ]) {
        await page.goto(path, {waitUntil: 'domcontentloaded'});
        const facts = page.locator(selector);
        await expect(facts).toContainText('Communications', {timeout: 50_000});
        for (const value of ['166° East', 'Zenit-3SL', 'Sea Launch', 'Space Systems/Loral', '18 years', '5,600 kg']) {
            await expect(facts).toContainText(value);
        }
        await expect(facts).toContainText('5,540 kg');
        if (selector === '#satelliteFactsGrid') await expect(page.locator('#statusPill')).toHaveText('Ready');
        const screenshot = await page.screenshot({path: testInfo.outputPath(selector.slice(1) + '.png')});
        await testInfo.attach(selector.slice(1), {body: screenshot, contentType: 'image/png'});
    }
});
