import {expect} from '@playwright/test';

// Exercise the same catalog path that is available in both viewers.
export async function selectCatalogIss(page) {
    if(await page.locator('#catalogToggle').getAttribute('aria-expanded')!=='true')await page.locator('#catalogToggle').click();
    if(!await page.locator('#trackedResultsDrawer').isVisible())await page.locator('#openTrackedResults').click();
    await page.locator('#trackedResultsTabs [data-result-mode="ALL"]').click();
    await page.locator('#trackedResultsSearch').fill('25544');
    await page.locator('#trackedResultsRows [data-norad-id="25544"]').click({timeout:45000});
    await expect(page.locator('#trackedResultsDrawer')).toBeHidden();
}
