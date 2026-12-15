import { expect, test } from '@playwright/test';
import { zoomSky } from './fixtures/gaiaNavigation.js';

async function open(page) {
    await page.route('**/hips-image-services/**',r=>r.abort());
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#versionDisplay a');
}

test('a half-degree field labels offline Hipparcos stars and Gaia mode preserves the satellite drawer', async ({page})=>{
    await page.route('**/api/gaia/tap?**',r=>r.fulfill({status:503}));
    await open(page);
    await expect(page.locator('#trackedResultsDrawer')).toBeVisible({timeout:60000});
    const drawer=page.locator('#trackedResultsDrawer'), panel=page.locator('#catalogPanel');
    await expect(drawer).toBeVisible();
    await page.locator('#gaiaExplorerToggle').check();
    await expect(panel).toBeHidden();
    await page.locator('#gaia-dest-star-clusters').selectOption('M7');
    await zoomSky(page, '+', 2);
    await expect(page.locator('#gaiaFieldScale')).toContainText('0.514');
    await expect(page.locator('#gaiaBusyWarning')).toContainText('503');
    await expect(page.locator('#gaiaRetry')).toBeVisible();
    await expect(page.locator('#gaiaLabels')).toContainText('HIP 87567');
    const labels=page.locator('#gaiaLabels .gaia-label');
    expect(await labels.count()).toBeGreaterThan(2);
    await page.locator('#gaiaRegion').selectOption('hip:87567');
    await expect(page.locator('#gaiaObject')).toContainText('HIP 87567');
    await expect(page.locator('#gaiaLabels .pinned')).toContainText('HIP 87567');
    await page.locator('#gaiaSurveyMarkers').uncheck();
    await expect(page.locator('#gaiaLabels')).toBeHidden();
    await expect(page.locator('#gaiaLabelStatus')).toBeHidden();
    await page.locator('#gaiaClose').click();
    await expect(panel).toBeVisible();
    await expect(drawer).toBeVisible();
});

test('live field labels retain exact Gaia IDs and a successful empty query is identified', async ({page})=>{
    const id='6049528723541981825';
    const cols='source_id,ra,dec,phot_g_mean_mag';
    await page.route('**/api/gaia/tap?**',r=>{
        const q=new URL(r.request().url()).searchParams, op=q.get('op');
        const body=op==='schema' ? 'table_name,column_name\n'+cols.split(',').map(c=>'gaiadr4.gaia_source,'+c).join('\n') :
            op==='identity' ? 'main_id,otype,sp_type,ids\n' :
            cols+(op==='source' || Number(q.get('ra'))>260 ? '\n'+id+',268.41,-34.9,14' : '');
        return r.fulfill({contentType:'text/csv',body});
    });
    await open(page);
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M7');
    await expect(page.locator('#gaiaLabels')).toContainText('Gaia DR4 '+id);
    await page.locator('#gaiaRegion').selectOption('dr4:'+id);
    await expect(page.locator('#gaiaObject')).toContainText('Gaia DR4 '+id);
    await page.locator('#gaia-dest-nebulae').selectOption('M42');
    await expect(page.locator('#gaiaLabelStatus')).toContainText('The Gaia query returned no sources.');
    await expect(page.locator('#gaiaLabelStatus')).not.toContainText('unavailable');
});

test('timed-out DR3 field loads bright labels from VizieR with its provider and magnitude limit', async ({page})=>{
    const id='4040800030606048384', queryHeaders='Source\tRA_ICRS\tDE_ICRS\tGmag\tPlx\te_Plx\tRUWE';
    await page.route('**/api/gaia/tap?**',r=>{
        const q=new URL(r.request().url()).searchParams;
        if (q.get('provider')!=='gavo') return r.fulfill({status:503});
        return q.get('op')==='schema' ? r.fulfill({body:'table_name,column_name\n'+
            ['source_id','ra','dec','phot_g_mean_mag'].map(c=>'gaia.dr3lite,'+c).join('\n')})
            : r.fulfill({status:500});
    });
    await page.route('https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?**',r=>{
        const q=new URL(r.request().url()).searchParams;
        expect(q.get('-source')).toBe('I/355/gaiadr3');
        expect(q.get('-out.max')).toBe('400');
        return r.fulfill({contentType:'text/plain',body:[queryHeaders,' \tdeg\tdeg\tmag\tmas\tmas\t ',
            '-------------------\t-------\t-------\t-----\t---\t---\t----',id+'\t268.41\t-34.9\t9.5\t\t\t'].join('\n')});
    });
    await open(page);
    await page.locator('#gaiaExplorerToggle').check();
    await page.locator('#gaia-dest-star-clusters').selectOption('M7');
    await expect(page.locator('#gaiaArchiveNote')).toContainText('Bright-star field from VizieR through G magnitude');
    await expect(page.locator('#gaiaLabels')).toContainText('Gaia DR3 '+id);
});
