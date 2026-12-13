import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

for (const [norad, asset, zip, detail, label] of [
    ['36581','astra-3b','astra-3b','apertures','Aft-mounted reflectors'],
    ['44625','mev','mev-1','docking','Docking face']
]) {
    test(zip+' loads its flight exterior, inspection view and OBJ archive', async ({page}) => {
        test.setTimeout(90_000);
        const errors = [];
        page.on('pageerror',error=>errors.push(error.message));
        const model = page.waitForResponse(r=>r.url().endsWith('/obj/geo/'+asset+'.glb'));
        await page.goto('/display_satellite.html?norad='+norad,{waitUntil:'domcontentloaded'});
        expect((await model).ok()).toBe(true);
        await expect(page.locator('#statusPill')).toHaveText('Ready',{timeout:45_000});
        const inspection = page.getByRole('button',{name:label,exact:true});
        await inspection.click();
        await expect(inspection).toHaveAttribute('aria-pressed','true');
        expect(new URL(page.url()).searchParams.get('detail')).toBe(detail);
        const path = 'obj/exports/'+zip+'.zip';
        await expect(page.locator('#wavefrontDownload')).toHaveAttribute('href',path);
        const download = await page.request.get('/'+path);
        expect(download.ok()).toBe(true);
        expect((await download.body()).equals(readFileSync(path))).toBe(true);
        await page.setViewportSize({width:390,height:844});
        await page.getByRole('button',{name:'Front view',exact:true}).click();
        await expect(inspection).toHaveAttribute('aria-pressed','false');
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
        expect(errors).toEqual([]);
    });
}
