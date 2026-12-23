import { expect, test } from '@playwright/test';
import { APP_VERSION } from '../js/releaseVersion.js';

test('README navigation, gallery captions and license links work in Help', async ({page}) => {
    await page.goto('/markdown_viewer.html?source=README.md#quick-start');
    const content = page.locator('#markdownContent');
    await expect(content.locator('#quick-start')).toBeInViewport();
    await content.getByRole('link', {name:'Explore the gallery'}).click();
    await expect(content.locator('#explore-openbexi-earth-orbit')).toBeInViewport();
    const thumbnails = content.locator('tbody img');
    await expect(thumbnails).toHaveCount(36);
    const captions = await content.locator('tbody tr:nth-child(2) td').allTextContents();
    expect(captions).toHaveLength(36);
    expect(captions.every(caption => caption.trim())).toBe(true);
    await content.getByRole('link', {name:'Licenses', exact:true}).click();
    await expect(content.locator('#licenses')).toBeInViewport();
    await expect(content.getByRole('link', {name:'project license'})).toHaveAttribute('href', /source=LICENSE.md$/);
    await expect(content.getByRole('link', {name:'MIT license'})).toHaveAttribute('href', /licenses\/LEGACY_MIT.txt$/);
});

test('Kuiper flight inventory opens from packaged Help with its tables, image and model links', async ({page}) => {
    await page.goto('/markdown_viewer.html?source=README.md');
    const guide = page.getByRole('link', {name: 'User guide', exact: true});
    await page.goto(await guide.getAttribute('href'));
    await expect(page.locator('#rawDocumentLink')).toHaveAttribute('href', 'docs/USER_GUIDE.md');
    const report = page.getByRole('link', {name:'Kuiper flight inventory', exact:true});
    const link = new URL(await report.getAttribute('href'));
    expect(link.origin).toBe(new URL(page.url()).origin);
    expect(link.searchParams.get('source')).toBe('docs/KUIPER_MODEL_REVIEW.md');
    await page.goto(link.href);
    const content = page.locator('#markdownContent');
    const prototype = content.getByRole('row').filter({has: page.getByRole('link', {name:'58013', exact:true})});
    await expect(prototype).toContainText('KuiperSat-2');
    await expect(prototype).toContainText('2025-04-29');
    await expect(prototype.getByRole('link', {name:'58013'})).toHaveAttribute('href', /display_satellite\.html\?norad=58013$/);
    const le04 = content.getByRole('row').filter({hasText:'2026-264AD'});
    await expect(le04).toContainText('101486');
    await expect(content.locator('tbody tr').filter({has:page.locator('a[href*="satcat/records.php?CATNR="]')})).toHaveCount(434);
    await expect.poll(() => content.locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
});

test('moved Help pages resolve links and retain accuracy and upstream notices', async ({ page, request }) => {
    const failures = [];
    page.on('pageerror', error => failures.push(error.message));
    await page.goto('/markdown_viewer.html?source=docs/RELEASE_NOTES.md');
    const content = page.locator('#markdownContent');
    const headings = content.getByRole('heading', { level: 2 });
    await expect(headings.first()).toContainText(`v${APP_VERSION}`);
    await expect(headings.nth(1)).toContainText('v2.7.4');
    for (const format of ['ZIP', 'TAR.GZ']) {
        await expect(content.getByRole('link', {name:format, exact:true})).toHaveAttribute('href',
            `https://github.com/arcazj/openbexi_earth_orbit/releases/download/v${APP_VERSION}/openbexi-earth-orbit-${APP_VERSION}.${format.toLowerCase()}`);
    }
    const replayGuide = await content.getByRole('link', { name: 'IS-1002 / MEV-2 docking', exact: true }).getAttribute('href');
    expect(new URL(replayGuide).searchParams.get('source')).toBe('docs/spacecraft/DOCKING_REPLAY.md');
    await page.goto(replayGuide);
    await expect(content.getByRole('heading', {level: 1})).toContainText('Historic Docking Replay');
    await page.goBack();
    const modelViewer = await content.getByRole('link', { name: 'Satellite Model Viewer', exact: true }).getAttribute('href');
    expect(new URL(modelViewer).pathname).toBe('/display_satellite.html');
    expect((await request.head(modelViewer)).status()).toBe(200);
    const license = content.getByRole('link', { name: 'license', exact: true });
    const licenseUrl = await license.getAttribute('href');
    expect(new URL(licenseUrl).searchParams.get('source')).toBe('LICENSE.md');
    await page.goto(licenseUrl);
    await expect(content).toContainText('Accuracy, reliance and limitation of liability');
    await expect(content).toContainText('Jean-Christophe Arcaz');
    await expect(content).toContainText('Nothing in this notice excludes or limits liability');
    await page.goto('/markdown_viewer.html?source=docs/THIRD_PARTY_NOTICES.md');
    await expect(content).toContainText('Historical MIT notice');
    await page.goto('/markdown_viewer.html?source=docs/SWAGGER.md');
    const apiReference = await content.getByRole('link', { name: 'Rendered local Markdown reference' }).getAttribute('href');
    await page.goto(apiReference);
    await expect(page.locator('#rawDocumentLink')).toHaveAttribute('href', 'docs/SWAGGER.md');
    await expect(content.getByRole('heading', { name: 'Satellite model manifest' })).toBeVisible();
    await page.goto('/swagger.html');
    const catalogReference = page.locator('#catalog-models');
    const schemaUrl = await catalogReference.getByRole('link', { name: 'OpenAPI contract' }).getAttribute('href');
    const schema = await (await request.get(schemaUrl)).json();
    const live = await (await request.get('/openapi.json')).json();
    for (const [path, definition] of Object.entries(schema.paths)) {
        expect(live.paths[path]).toEqual(definition);
        await expect(catalogReference.getByText(path, { exact: true })).toBeVisible();
    }
    const operation = page.locator('details.operation').filter({ has: page.getByText('/api/display-satellite-models', { exact: true }) });
    const example = JSON.parse(await operation.locator('pre code').textContent());
    const manifestResponse = await request.get('/api/display-satellite-models');
    expect(manifestResponse.status()).toBe(200);
    const manifest = await manifestResponse.json();
    expect(example.basePath).toBe(manifest.basePath);
    expect(example.models.length).toBeGreaterThan(0);
    for (const profile of example.models) {
        expect(manifest.models.find(entry => entry.id === profile.id)?.files, profile.id).toEqual(profile.files);
    }
    for (const url of ['/docs/SWAGGER.md', '/licenses/LEGACY_MIT.txt', '/vendor/three/0.187.0/LICENSE', '/vendor/satellite.js/7.1.0/LICENSE.md']) {
        expect((await request.get(url)).status(), url).toBe(200);
    }
    for (const url of ['/ROADMAP.md', '/PROMPT_History.md', '/docs/engineering/THREAT_MODEL.md', '/commercial/COMMERCIAL_AGREEMENT_DRAFT.md']) {
        expect((await request.get(url)).status(), url).toBe(404);
    }
    await page.goto('/markdown_viewer.html?source=../../.git/config');
    await expect(page.locator('#rawDocumentLink')).toHaveAttribute('href', 'README.md');
    await expect(content).toContainText('OpenBEXI Earth Orbit');
    expect(failures).toEqual([]);
});
