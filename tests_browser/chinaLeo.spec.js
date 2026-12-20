import {test,expect} from '@playwright/test';

test('Gaofen and Qianfan use the selected OMM for lighting, roll and downloads', async ({page,request})=>{
    test.setTimeout(170000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if (/Shader Error|VALIDATE_STATUS|GL_INVALID/.test(m.text())) errors.push(m.text());});
    await page.route('**/refresh-elements',route=>route.fulfill({json:{element_set:null}}));
    const data=await (await request.get('/json/gp/GP.json')).json();
    for (const [id,key] of [['101644','gaofen-7'],['101281','qianfan-17']]) {
        const epoch=data.find(row=>String(row.norad_id)===id).element_set.epoch;
        const utc=new Date(Date.parse(epoch)+1200000).toISOString();
        await page.goto('/display_satellite.html?norad='+id+'&earth=1&at='+utc,{waitUntil:'domcontentloaded'});
        const light=page.locator('#leoLightMode');
        const status=page.locator('#leoSunlight');
        await expect(light).toBeVisible({timeout:45000});
        await expect(light).toHaveValue('photo');
        await expect(status).toHaveText(/Full sunlight|Umbra|Penumbra/);
        const time=await page.locator('#modelOrbitPosition').innerText();
        expect(time).toContain(utc.slice(0,19).replace('T',' '));
        const download=page.locator('#wavefrontDownload');
        await expect(download).toHaveAttribute('href','obj/exports/china-'+key+'.zip');
        const zip=await request.get('/'+await download.getAttribute('href'));
        expect(zip.ok()).toBe(true);
        expect((await zip.body()).readUInt16LE()).toBe(0x4b50);
        await light.selectOption('scientific');
        await page.locator('#leoRoll').fill('56');
        await expect(page.locator('#leoDegrees')).toHaveText('56°');
        await page.locator('#leoSunward').evaluate(button=>button.click());
        await expect(page.locator('#leoSunward')).toHaveAttribute('aria-pressed','true');
        await light.selectOption('inspection');
        await expect(status).toHaveText('Fixed studio lighting');
        await expect(page.locator('#modelOrbitPosition')).toHaveText(time);
        await page.locator('#modelEarth').evaluate(box=>box.click());
        await expect(light).toBeHidden();
        await page.locator('#modelEarth').evaluate(box=>box.click());
        await expect(light).toHaveValue('photo');
        await expect(page.locator('#leoDegrees')).toHaveText('0°');
    }
    expect(errors).toEqual([]);
});
