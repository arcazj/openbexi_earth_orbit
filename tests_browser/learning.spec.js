import {selectCatalogIss} from './catalogSelection.js';
import {test,expect} from '@playwright/test';
import {scenes,sections} from '../js/learning/scenes.js';

test.describe.configure({timeout:360000});
async function speed(page,rate){
    const toolbar=page.locator('.model-toolbar:visible').filter({has:page.locator('[data-play-live]:visible')});
    const compact=toolbar.locator('.play-speeds select');
    if(await compact.isVisible())await compact.selectOption(String(rate));
    else await toolbar.locator('[data-speed="'+rate+'"]').click();
    await expect(page.locator('#timeWarpSlider')).toHaveValue(String(rate));
    await expect(page.locator('#timeWarpBox')).toHaveAttribute('data-motion',rate===1?'playing':'fast');
}

test('speed presets and Follow object preserve the selected spacecraft and UTC',async({page,isMobile})=>{
    await page.goto('/index.html?share=1&sat=44714&view3D=1&orbit=LEO&onlySelected=1&time=2026-12-20T00:28:00Z&warp=0',{waitUntil:'domcontentloaded'});
    const follow=page.locator('#selectedOrbitBar [data-follow-object]');
    await expect(follow).toBeVisible({timeout:90000});
    if(isMobile)await expect(page.locator('#sceneTools summary')).toBeVisible();
    const clock=()=>page.evaluate(()=>window.openbexiSimulation.snapshot());
    const instant=(await clock()).timeMs;
    await follow.click({timeout:25000});
    await expect(follow).toHaveAttribute('aria-pressed','true');
    for(const rate of [10,60,1]){
        await speed(page,rate);
        expect((await clock()).speedMultiplier).toBe(rate);
    }
    await page.locator('#timeWarpPause').click();
    const end=await clock();
    expect(end.timeMs).toBeGreaterThan(instant);
    expect(end.timeMs-instant).toBeLessThan(3600000);
    await expect(page.locator('#subject')).toContainText(/Starlink/i);
    await follow.click({timeout:25000});
    await expect(page.locator('#orbitViewButton')).toHaveAttribute('aria-pressed','true');
    await expect(follow).toHaveAttribute('aria-pressed','false');
    expect((await clock()).timeMs).toBe(end.timeMs);
});

test('guided lesson offers demonstrations and checks predictions before advancing',async({page,isMobile})=>{
    await page.goto('/display_satellite.html?model=leo%2Fstarlink_v3.glb',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#modelEarthStatus')).toContainText('Reference altitude',{timeout:90000});
    await speed(page,10);
    await expect(page.locator('#questions')).toContainText('speed setting');
    await page.locator('#timeWarpPause').click();
    await page.locator('#learn').click();
    await page.locator('#show3d').click({timeout:20000});
    await expect(page.locator('[data-detail=top]')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('#guide #answers')).toBeVisible();
    await page.locator('[data-pane=lessons]').click();
    await page.locator('#guided').click({timeout:20000});
    await expect(page.locator('#lessonTitle')).toContainText('Beginner');
    await page.locator('#demonstrate button').first().click({timeout:20000});
    await page.locator('#stepNext').click({timeout:20000});
    await expect(page.locator('#lessonTitle')).toContainText('Intermediate');
    await page.locator('#stepNext').click({timeout:20000});
    await expect(page.locator('#stepNext')).toBeDisabled();
    await page.locator('#choices button').filter({hasText:'panels cool'}).click({timeout:20000});
    await expect(page.locator('#feedback')).toContainText('Try again');
    await expect(page.locator('#stepNext')).toBeDisabled();
    await page.locator('#choices button').filter({hasText:'Batteries'}).click({timeout:20000});
    await page.locator('#stepNext').click({timeout:20000});
    await expect(page.locator('#lessonTitle')).toContainText('Expert');
    await page.locator('#stepNext').click({timeout:20000});
    await expect(page.locator('#guided')).toHaveText('Guided lesson');
});

test('pin an object and compare the next selection at a common UTC',async({page,isMobile})=>{
    await page.goto('/display_satellite.html?norad=48274&earth=1&at=2026-12-20T02:30:00Z',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#modelOrbitPosition')).toContainText('02:30:00',{timeout:90000});
    await page.locator('#sceneTools summary').click();
    await page.locator('#pinObject').click({timeout:20000});
    await expect(page.locator('#compareSummary')).toContainText('pinned');
    await selectCatalogIss(page);
    await expect(page.locator('#subject')).toContainText(/ISS|International Space Station/i,{timeout:60000});
    await expect(page.locator('#questions button').first()).toContainText(/compare.*ISS.*Tiangong/i);
    await page.locator('#compareObjects').click({timeout:20000});
    await expect(page.locator('.pair-stage canvas')).toBeVisible({timeout:60000});
    await expect(page.locator('#compareSummary')).toContainText('altitudes differ',{timeout:45000});
    await expect(page.locator('#compareSummary')).toContainText(/ISS.*higher/);
    if(!isMobile)await expect(page.locator('#share')).toBeEnabled();
    await expect(page.locator('#questions')).toContainText('compare');
    await expect(page.locator('.pair-time time')).toContainText('02:30:00');
    await page.locator('#endPair').click({timeout:20000});
    await expect(page.locator('.pair-stage')).toHaveCount(0);
    await page.locator('#unpinObject').click({timeout:20000});
    await expect(page.locator('#pinObject')).toBeVisible();
});
async function open(page,id) {
    await page.goto('/index.html?scene='+id,{waitUntil:'domcontentloaded'});
    await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:130000});
}
const loaded=async(page,id)=>{
    await expect(page).toHaveURL(new RegExp('scene='+id+'$'));
    await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:130000});
};
test('right sidebar opens the catalog by default and keeps all 36 demos in one workspace',async({page})=>{
    await page.goto('/index.html',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#satelliteSelectionContent')).toHaveAttribute('aria-busy','false',{timeout:90000});
    await expect(page.locator('.study .bar,#controlsContainer #interactiveDemos')).toHaveCount(0);
    const pane=page.locator('#catalogPanel #rightPanels');
    await expect(pane.locator('[data-pane]')).toHaveText([
        /AI Support.*Disconnected/,'Interactive Demos',...sections.slice(-3),'Catalog and object information'
    ]);
    await expect(pane.locator('[aria-expanded=true][data-pane]')).toHaveId('catalogToggle');
    await expect(pane.locator('#connectionStatus')).toBeInViewport();
    await expect(pane.locator('#catalogToggle')).toBeInViewport();
    const widths=await page.evaluate(()=>['controlsContainer','catalogPanel'].map(id=>document.getElementById(id).offsetWidth));
    expect(widths[1]).toBe(widths[0]);
    const cards=pane.locator('a[data-demo]');
    await expect(cards).toHaveCount(0);
    for(const [id,count] of [['interactiveDemos',24],['lessons',4],['explore',4],['playback',4]]){
        const header=pane.locator('[data-pane="'+id+'"]');
        await header.press('Enter');
        await expect(pane.locator('[aria-expanded=true][data-pane]')).toHaveCount(1);
        await expect(pane.locator('#'+id+' a[data-demo]')).toHaveCount(count);
        await expect(page.locator('#trackedResultsDrawer')).toBeHidden();
    }
    await expect(cards).toHaveText(scenes.map(shot=>shot.title));
    expect(await cards.evaluateAll(links=>links.map(a=>[a.search,a.querySelector('img').src.split('/').pop()])))
        .toEqual(scenes.map(shot=>['?scene='+shot.id,shot.id+'.jpg']));
    await pane.locator('[data-pane=lessons]').click();
    await pane.locator('[data-demo="starlink-v3"]').click();
    await loaded(page,'starlink-v3');
    const app=page.frameLocator('#simulation');
    const menu=app.locator('#rightPanels');
    await expect(menu.locator('#guide')).toBeVisible();
    await menu.locator('[data-pane=playback]').click();
    await menu.locator('[data-demo="guided-quiz"]').click();
    await loaded(page,'guided-quiz');
    await expect(menu.locator('#choices button')).toHaveCount(2);
    await menu.locator('[data-pane=interactiveDemos]').click();
    await menu.locator('[data-demo="hubble"]').press('Enter');
    await loaded(page,'hubble');
    await expect(app.locator('#simulation,#viewerDemos')).toHaveCount(0);
    await expect(menu.locator('#catalogToggle')).toHaveAttribute('aria-expanded','true');
    await menu.locator('#learn').click();
    await app.locator('#viewerOrbitFilter [value=LEO]').click();
    await expect(menu.locator('#guide')).toBeHidden();
    await expect(app.locator('#trackedResultsDrawer')).toBeVisible();
});

test('activity links, tablet rotation and Reset preserve a usable workspace',async({page,isMobile})=>{
    const requests=[];
    await page.route('**/ai/**',route=>{requests.push(route.request().url());return route.abort();});
    const app=page.frameLocator('#simulation');
    async function checkPanels(){
        await expect(page.locator('.bar')).toHaveCount(0);
        await expect.poll(()=>app.locator('#rightPanels').evaluate(el=>{
            const r=el.getBoundingClientRect();
            return el.scrollWidth<=el.clientWidth+1&&r.right<=el.ownerDocument.defaultView.innerWidth;
        })).toBe(true);
    }
    if(!isMobile)await page.setViewportSize({width:1024,height:768});
    await open(page,'live-follow');
    await checkPanels();
    const box=app.locator('#timeWarpBox');
    const follow=app.locator('#modelViewBar [data-follow-object]');
    await expect(box).toHaveAttribute('data-motion','playing');
    await expect(follow).toHaveAttribute('aria-pressed','true');
    await app.locator('#timeWarpPause').click();
    await expect(box).toHaveAttribute('data-motion','paused');
    await follow.click();
    await expect(app.locator('#modelFullOrbit')).toHaveAttribute('aria-pressed','true');
    await app.locator('#sceneTools summary').click();
    await app.locator('#reset').click();
    await expect(box).toHaveAttribute('data-motion','playing',{timeout:90000});
    await expect(follow).toHaveAttribute('aria-pressed','true');
    if(!isMobile)await page.setViewportSize({width:768,height:1024});
    await checkPanels();
    await open(page,'ai-assistant');
    await expect(app.locator('#byline')).toContainText('Recorded AI answer');
    await expect(app.locator('#explanation')).toContainText('Batteries');
    expect(requests).toEqual([]);
    await open(page,'guided-quiz');
    await expect(app.locator('#choices button')).toHaveCount(2);
    await app.locator('#choices button').filter({hasText:'Batteries'}).click();
    await expect(app.locator('#stepNext')).toBeEnabled();
    await open(page,'station-comparison');
    await expect(app.locator('.pair-stage')).toHaveAttribute('data-model-count','2',{timeout:60000});
    await expect(app.locator('#compareSummary')).toContainText('altitudes differ');
    await checkPanels();
    await app.locator('#catalogToggle').click();
    await expect(app.locator('#viewerSelectionPanel')).toBeVisible();
});

test('offline lessons follow selection and preserve the workspace, camera, level and history',async({page,isMobile})=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await open(page,'starlink-v3');
    const frame=page.frameLocator('#simulation');
    const menu=frame.locator('#rightPanels');
    await expect(frame.locator('#subject')).toContainText('Starlink V3');
    await expect(menu.locator('#questions')).toContainText('Starlink V3');
    await menu.locator('#questions button').first().click();
    await expect(menu.locator('#explanation')).toContainText('horizon');
    await menu.locator('#level').selectOption({index:1});
    await menu.locator('#questions button').first().click();
    await expect(menu.locator('#explanation')).toContainText('geometric');
    await menu.locator('#closeAnswer').click();
    await menu.locator('[data-pane=lessons]').click();
    await menu.locator('#quiz').click();
    await menu.locator('#demonstrate button').last().click();
    await expect(menu.locator('#byline')).toContainText('Offline guide');
    await frame.locator('#sceneTools summary').click();
    await frame.locator('#commands').getByText('Top view',{exact:true}).click();
    await expect(frame.locator('[data-detail=top]')).toHaveAttribute('aria-pressed','true');
    await menu.locator('#catalogToggle').click();
    await expect(menu.locator('#guide')).toBeHidden();
    await menu.locator('#learn').click();
    await expect(menu.locator('#level')).toHaveValue('Intermediate');
    await expect(menu.locator('#answers')).toBeVisible();
    if(!isMobile&&await frame.locator('#full').isVisible()){
        await frame.locator('#full').click();
        await expect.poll(()=>page.evaluate(()=>!!document.fullscreenElement)).toBe(true);
        await frame.locator('#full').click();
    }
    await frame.locator('#save').click();
    await menu.locator('[data-pane=interactiveDemos]').click();
    const image=menu.locator('.demo-tiles img').first();
    await image.scrollIntoViewIfNeeded();
    await expect.poll(()=>image.evaluate(el=>el.naturalWidth)).toBe(480);
    await image.evaluate(el=>el.decode());
    await menu.locator('[data-demo=hubble]').click();
    await loaded(page,'hubble');
    await menu.locator('#learn').click();
    await expect(menu.locator('#questions')).toContainText('shadow');
    await expect(menu.locator('#questions')).not.toContainText('Starlink');
    for(const [action,id] of [['back','starlink-v3'],['next','hubble'],['home','globe']]){
        await frame.locator('#sceneTools summary').click();
        await frame.locator('#'+action).click();
        await loaded(page,id);
    }
    await expect(frame.locator('#controlsContainer')).toBeAttached();
    expect(errors).toEqual([]);
});

test('Moon commands open 3D locally, then an explicit question uses the connected model',async({page})=>{
    test.setTimeout(100000);
    const calls=[];
    await page.route('http://127.0.0.1:8787/ai/**',async route=>{
        const req=route.request();
        if(req.method()==='POST')calls.push(req.postDataJSON());
        await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'},
            json:req.url().endsWith('/models')?{models:['test-chat']}:{text:'Test answer from model'}});
    });
    await open(page,'starlink-v3');
    await page.frameLocator('#simulation').locator('#providerTitle').click();
    await page.frameLocator('#simulation').locator('#secret').fill('browser-test-only');
    await page.frameLocator('#simulation').locator('#connect').click();
    await expect(page.frameLocator('#simulation').locator('#state')).toContainText('Ready to ask');
    await page.frameLocator('#simulation').locator('#question').fill('show me the moon');
    await expect(page.frameLocator('#simulation').locator('#show3d')).toHaveText('Show Moon in 3D');
    await page.frameLocator('#simulation').locator('#ask').click();
    await expect(page.frameLocator('#simulation').locator('#subject')).toHaveText('Moon',{timeout:60000});
    await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:60000});
    expect(await page.frameLocator('#simulation').locator('body').evaluate(b=>b.ownerDocument.defaultView.orbitLesson().body)).toBe('Moon');
    await expect(page.frameLocator('#simulation').locator('#guide')).toBeVisible();
    await expect(page.frameLocator('#simulation').locator('#questions')).toContainText('How far away is the Moon?');
    await expect(page.frameLocator('#simulation').locator('#askLimit')).toHaveCount(0);
    expect(calls).toHaveLength(1);
    await page.frameLocator('#simulation').locator('#questions button').first().click();
    await page.frameLocator('#simulation').locator('#ask').click();
    await expect(page.frameLocator('#simulation').locator('#explanation')).toHaveText('Test answer from model');
    await expect(page.frameLocator('#simulation').locator('#state')).toContainText('1 reply received');
    expect(calls).toHaveLength(2);
    expect(calls[1].scene).toMatchObject({name:'Moon',kind:'body'});
});

test('a legacy loopback connection restores once, then upgrades to a sealed credential',async({page})=>{
    test.setTimeout(100000);
    const calls=[];
    await page.route('http://127.0.0.1:8787/ai/**',async route=>{
        const req=route.request();
        if(req.method()==='POST')calls.push(req.postDataJSON());
        await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'},
            json:{models:['fixture'],...(calls.length===2?{grant:'fixture-sealed'}:{})}});
    });
    await open(page,'starlink-v3');
    await page.frameLocator('#simulation').locator('#providerTitle').click();
    await page.frameLocator('#simulation').locator('#secret').fill('local-test-only');
    await page.frameLocator('#simulation').locator('#connect').click();
    await expect(page.frameLocator('#simulation').locator('#savedInfo')).toContainText('Encrypted in this browser');
    for(const count of [2,3]){
        const state=JSON.stringify(await page.context().storageState({indexedDB:true}));
        expect(state).not.toContain('local-test-only');
        expect(state).not.toContain('fixture-sealed');
        await page.reload({waitUntil:'domcontentloaded'});
        await expect(page.frameLocator('#simulation').locator('#state')).toHaveAttribute('data-status','ready');
        await expect(page.frameLocator('#simulation').locator('#provider')).not.toHaveAttribute('open','');
        expect(calls).toHaveLength(count);
    }
    expect(calls[1]).toMatchObject({credential:'local-test-only',remember:true});
    expect(calls[2].grant).toBe('fixture-sealed');
    expect(calls[2].credential).toBeUndefined();
});

test('connect, change models, submit, confirm a demonstration and forget credentials',async({page,isMobile,context,browserName})=>{
    const submitted=[];
    const secret='browser-test-only';
    await page.route('http://127.0.0.1:8787/ai/**',async route=>{
        const req=route.request();
        if(req.method()==='POST')submitted.push(req.postDataJSON());
        await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'},
            json:req.url().endsWith('/models')?{models:['alpha','beta']}:{text:'<b>Example explanation</b>',action:'top'}});
    });
    await open(page,'starlink-v3');
    await page.frameLocator('#simulation').locator('#providerTitle').click();
    await page.frameLocator('#simulation').locator('#secret').fill(secret);
    await page.frameLocator('#simulation').locator('#connect').click();
    await expect(page.frameLocator('#simulation').locator('#state')).toHaveText(/alpha.*Ready to ask/);
    await page.frameLocator('#simulation').locator('#providerTitle').click();
    await expect(page.frameLocator('#simulation').locator('#secret')).toBeHidden();
    await expect(page.frameLocator('#simulation').locator('#secret')).toHaveValue('');
    await page.frameLocator('#simulation').locator('#model').selectOption('beta');
    await page.frameLocator('#simulation').locator('#providerTitle').click();
    await page.frameLocator('#simulation').locator('#questions button').first().click();
    await expect(page.frameLocator('#simulation').locator('#question')).toHaveValue(/Starlink V3/);
    expect(submitted.length).toBe(1);
    await page.frameLocator('#simulation').locator('#ask').click();
    await expect(page.frameLocator('#simulation').locator('#guide #answers #explanation')).toHaveText('<b>Example explanation</b>');
    await expect(page.frameLocator('#simulation').locator('#guide #suggestions + #answers')).toBeVisible();
    await expect(page.frameLocator('#simulation').locator('#connectionStatus')).toHaveText('Connected');
    await expect(page.frameLocator('#simulation').locator('#guide')).not.toContainText('Learning & exploration');
    await expect(page.frameLocator('#simulation').locator('#viewerSelectionPanel')).toBeVisible();
    expect(submitted[1]).toMatchObject({model:'beta',credential:secret,scene:{name:'Starlink V3'},history:[]});
    expect(submitted[1].actions).toContain('top');
    expect(JSON.stringify(submitted[1].scene)).not.toContain(secret);
    expect(JSON.stringify(await context.storageState())).not.toContain(secret);
    const camera=page.frameLocator('#simulation').locator('[data-detail=top]');
    await expect(camera).not.toHaveAttribute('aria-pressed','true');
    await page.frameLocator('#simulation').locator('#demonstrate button').click();
    await expect(camera).toHaveAttribute('aria-pressed','true');
    await page.frameLocator('#simulation').locator('#sceneTools summary').click();
    if(browserName==='chromium'){
        await context.grantPermissions(['clipboard-read','clipboard-write']);
        await page.frameLocator('#simulation').locator('#share').click();
        await expect.poll(()=>page.evaluate(()=>navigator.clipboard.readText())).toBe(page.url());
    }else{
        // Engines without clipboard permissions must still allow manual copying.
        await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
        let link;
        page.once('dialog',async dialog=>{link=dialog.defaultValue();await dialog.dismiss();});
        await page.frameLocator('#simulation').locator('#share').click();
        expect(link).toBe(page.url());
    }
    await page.frameLocator('#simulation').locator('#providerTitle').click();
    await page.frameLocator('#simulation').locator('#disconnect').click();
    await expect(page.frameLocator('#simulation').locator('#secret')).toBeVisible();
    await expect(page.frameLocator('#simulation').locator('#explanation')).toBeEmpty();
    await expect(page.frameLocator('#simulation').locator('#state')).toContainText('Offline');
    expect(submitted.length).toBe(2);
});

test('direct Starlink model has the same workspace, time slider and learning actions',async({page})=>{
    await page.goto('/display_satellite.html?model=leo%2Fstarlink_v3.glb',{waitUntil:'domcontentloaded'});
    await expect(page.locator('#subject')).toHaveText('Starlink V3',{timeout:90000});
    await expect(page.locator('#questions')).toContainText('Starlink V3');
    await expect(page.locator('#modelEarthStatus')).toContainText('Reference altitude',{timeout:60000});
    await expect(page.locator('#viewerSelectionPanel')).toBeVisible();
    const live=page.locator('#modelViewBar [data-play-live]');
    const box=page.locator('#timeWarpBox');
    await expect(box).toHaveAttribute('data-motion','paused');
    await expect(page.locator('#playbackKind')).toHaveText('Rotation');
    const color=await box.evaluate(el=>getComputedStyle(el).backgroundColor);
    await live.click();
    await expect(live).toHaveAttribute('aria-pressed','true');
    await expect(box).toHaveAttribute('data-motion','playing');
    expect(await box.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toEqual(color);
    await page.locator('#timeWarpSlider').press('ArrowRight');
    await expect(box).toHaveAttribute('data-motion','fast');
    await expect(page.locator('#timeWarpVal')).toHaveText('2×');
    await page.locator('#timeWarpPause').click();
    await expect(box).toHaveAttribute('data-motion','paused');
    await page.locator('#learn').click();
    await expect(page.locator('.shell>.diagnostics')).toBeVisible();
    await selectCatalogIss(page);
    await expect(page.locator('#subject')).toContainText(/ISS|International Space Station/i,{timeout:60000});
    await page.locator('#learn').click();
    await expect(page.locator('#questions')).toContainText('astronauts');
    await page.locator('#sceneTools summary').click();
    await expect(page.locator('#back')).toBeEnabled();
    await page.locator('#back').click();
    await expect(page.locator('#subject')).toHaveText('Starlink V3',{timeout:60000});
    await expect(page.locator('#questions')).toContainText('Starlink V3');
});

test('tracked object Live runs at the displayed epoch and supports faster forward and reverse rates',async({page})=>{
    await page.goto('/index.html?share=1&sat=44714&view3D=1&orbit=LEO&onlySelected=1&time=2026-12-20T00:28:00Z&warp=0',{waitUntil:'domcontentloaded'});
    const live=page.locator('#selectedOrbitBar [data-play-live]');
    const box=page.locator('#timeWarpBox');
    const state=()=>page.evaluate(()=>window.openbexiSimulation.snapshot());
    await expect(live).toBeVisible({timeout:90000});
    await expect(page.locator('#subject')).toContainText(/Starlink/i);
    const start=(await state()).timeMs;
    await live.click();
    await expect(box).toHaveAttribute('data-motion','playing');
    await expect.poll(async()=>(await state()).timeMs).toBeGreaterThan(start);
    expect((await state()).timeMs-start).toBeLessThan(90000);
    await page.locator('#timeWarpSlider').press('ArrowRight');
    await expect(box).toHaveAttribute('data-motion','fast');
    expect((await state()).rate).toBe(2);
    await page.locator('#timeWarpSlider').press('Home');
    await expect(box).toHaveAttribute('data-motion','reverse');
    await page.locator('#timeWarpPause').click();
    expect((await state()).rate).toBe(0);
    await selectCatalogIss(page);
    await expect(page.locator('#subject')).toContainText(/ISS|International Space Station/i,{timeout:60000});
    await page.locator('#learn').click();
    await expect(page.locator('#questions')).toContainText('astronauts');
    await expect(page.locator('#questions')).not.toContainText(/Starlink/i);
    await page.locator('#question').fill('show me NORAD 44714');
    await page.locator('#question').press('Enter');
    await expect(page.locator('#subject')).toContainText(/Starlink/i,{timeout:30000});
    await expect(page.locator('#guide')).toBeVisible();
    await page.locator('#catalogToggle').click();
    await expect(page.locator('#selectedSatelliteDetailPanel')).toContainText('44714');
});

test('AI Support can move from Chandra to MEV-1, control playback and compare objects locally',async({page})=>{
    const requests=[];
    await page.route('http://127.0.0.1:8787/ai/**',async route=>{
        const req=route.request();
        if(req.method()==='POST')requests.push(req.postDataJSON());
        await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'},
            json:req.url().endsWith('/models')?{models:['gpt-test']}:{text:'A servicing spacecraft.',questions:['How does MEV-1 steer?']}});
    });
    await open(page,'chandra');
    const view=page.frameLocator('#simulation'),el=id=>view.locator('#'+id);
    const ask=async question=>{
        await el('question').fill(question);
        await el('ask').click();
    };
    await el('providerTitle').click();
    await el('secret').fill('fixture');
    await el('connect').click();
    await expect(el('connectionStatus')).toHaveText('Ready');
    await el('level').selectOption('Advanced');
    await ask('Show me MEV-1');
    await expect(el('guide').locator('.topic')).toContainText('MEV-1',{timeout:35000});
    await expect(el('questions')).toContainText('MEV-1');
    await expect(el('questions')).not.toContainText('X-ray');
    await expect(el('questions').locator('button')).toHaveCount(4);
    await expect(el('selectedSatelliteDetailPanel')).toContainText('44625');
    await expect(el('selectedOrbitBar')).toBeVisible({timeout:45000});
    await expect(view.locator('body')).not.toHaveClass(/observatory-active/);
    await ask('Show me its full orbit');
    await expect(el('orbitViewButton')).toHaveAttribute('aria-pressed','true');
    await ask('Accelerate time by 60 times');
    await expect(el('timeWarpSlider')).toHaveValue('60');
    await ask('Show Earth behind the spacecraft');
    await expect(view.locator('[data-orbit-view=radial]')).toHaveAttribute('aria-pressed','true');
    await ask('Show me the approach sequence in 3D');
    await expect(el('explanation')).toContainText('no approach replay for MEV-1');
    expect(requests).toHaveLength(1);
    await ask('Explain what I am currently seeing.');
    await expect(el('connectionStatus')).toHaveText('Connected');
    await expect(el('questions')).toContainText('How does MEV-1 steer?');
    expect(requests[1]).toMatchObject({level:'Advanced',scene:{name:'MEV-1',norad:'44625'}});
    await el('level').selectOption('Expert');
    await expect(el('questions')).not.toContainText('How does MEV-1 steer?');
    await expect(el('questions')).toContainText('combined mass');
    await ask('Show MEV2');
    await expect(el('guide').locator('.topic')).toContainText('MEV-2');
    await expect(el('selectedSatelliteDetailPanel')).toContainText('46113');
    await ask('Compare MEV-1 and MEV-2');
    await expect(el('guide').locator('.topic')).toHaveText(/MEV-1.*MEV-2|MEV-2.*MEV-1/,{timeout:45000});
    expect(requests).toHaveLength(2);
});

test('local live checks wait for a click and visit seven subjects using the selected model',async({page})=>{
    const asked=[];
    await page.route('http://127.0.0.1:8787/ai/**',async route=>{
        const req=route.request(),path=new URL(req.url()).pathname;
        if(req.method()==='POST'&&path==='/ai/ask')asked.push(req.postDataJSON().scene.name);
        const json=path==='/ai/status'?{service:'openbexi-learning'}:path==='/ai/models'?{models:['gpt-test']}:
            {text:'Example explanation',usage:{tokens:305}};
        await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'},json});
    });
    await open(page,'chandra&checkAI=1');
    const app=page.frameLocator('#simulation');
    await app.locator('#providerTitle').click();
    await app.locator('#secret').fill('fixture');
    await app.locator('#connect').click();
    await expect(app.locator('#connectionStatus')).toHaveText('Ready');
    expect(asked).toEqual([]);
    await app.getByRole('button',{name:'Run live checks'}).click();
    await expect(app.locator('#guide')).toContainText('7 of 7 replies · 2135 reported tokens',{timeout:180000});
    expect(asked).toEqual([expect.stringMatching(/Chandra/),'MEV-1','MEV-2','Moon',expect.stringMatching(/ISS/),'Starlink V3',expect.stringMatching(/Hubble/)]);
});

test('a rejected request retains the draft, offline answer and safe recovery options',async({page})=>{
    let step=0;
    await page.route('http://127.0.0.1:8787/ai/**',async route=>{
        const req=route.request();
        const reply=(status,json)=>route.fulfill({status,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'},json});
        if(req.method()==='OPTIONS')return reply(200,{});
        if(req.url().endsWith('/models'))return reply(200,{models:['gpt-test']});
        if(req.url().endsWith('/status'))return reply(404,{});
        switch(++step){
            case 1:return reply(400,{});
            case 2:return reply(429,{code:'quota',message:'fixture-must-stay-private'});
            case 3:return reply(502,{code:'timeout'});
            case 4:return reply(502,{code:'incomplete',usage:{tokens:768}});
            case 5:return reply(200,{text:'The incoming rays reflect at a shallow angle.'});
            default:return reply(401,{code:'auth'});
        }
    });
    await open(page,'chandra');
    const frame=page.frameLocator('#simulation'),el=id=>frame.locator('#'+id);
    await el('providerTitle').click();
    await el('secret').fill('fixture');
    await el('connect').click();
    await expect(el('connectionStatus')).toHaveText('Ready');
    await el('questions').locator('button').first().click();
    await el('ask').click();
    for(const code of ['request','quota','timeout','incomplete']){
        await expect(el('state')).toHaveAttribute('data-reason',code);
        await expect(el('connectionStatus')).toHaveText('Check AI');
        await expect(el('byline')).toContainText('Offline guide');
        await expect(el('explanation')).toContainText('grazing angle');
        await expect(el('guide')).not.toContainText('fixture-must-stay-private');
        await expect(el('question')).toHaveValue(/X-ray/);
        if(code==='request')await expect(el('explanation')).toContainText('HTTP 400');
        if(code==='incomplete')await expect(el('usage')).toHaveText('768 tokens');
        await el('demonstrate').getByText('Retry with AI').click();
    }
    await expect(el('connectionStatus')).toHaveText('Connected');
    await expect(el('question')).toHaveValue('');
    await el('question').fill('What is Chandra?');
    await el('ask').click();
    await expect(el('connectionStatus')).toHaveText('Disconnected');
    await expect(el('state')).toHaveAttribute('data-reason','auth');
    await expect(el('secret')).toBeVisible();
    await expect(el('question')).toHaveValue('What is Chandra?');
    await expect(el('byline')).toContainText('Offline guide');
});

test('a model-view catalog command replaces stale context and a late answer cannot overwrite a new level',async({page})=>{
    let release;
    const pending=new Promise(resolve=>{release=resolve;});
    let questions=0;
    await page.route('http://127.0.0.1:8787/ai/**',async route=>{
        const asking=route.request().url().endsWith('/ask')&&route.request().method()==='POST';
        if(asking){questions++;await pending;}
        await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'},
            json:asking?{text:'Old level answer',questions:['Stale question?']}:{models:['gpt-test']}});
    });
    await open(page,'starlink-v3');
    const frame=page.frameLocator('#simulation'),el=id=>frame.locator('#'+id);
    await el('providerTitle').click();
    await el('secret').fill('fixture');
    await el('connect').click();
    await expect(el('connectionStatus')).toHaveText('Ready');
    await el('question').fill('Show me NORAD 44625');
    await el('question').press('Enter');
    await expect(el('questions')).toContainText('MEV-1',{timeout:40000});
    await expect(el('questions')).not.toContainText('Starlink');
    await expect(el('satelliteFactsGrid')).toContainText('44625');
    expect(questions).toBe(0);
    await el('questions').locator('button').first().click();
    await el('ask').click();
    await expect(el('connectionStatus')).toHaveText('Thinking');
    await expect.poll(()=>questions).toBe(1);
    await el('level').selectOption('Expert');
    release();
    await expect(el('questions')).toContainText('combined mass');
    await expect(el('connectionStatus')).toHaveText('Ready');
    await expect(el('answers')).toBeHidden();
    await expect(el('questions')).not.toContainText('Stale question');
});

test('connection test limits older bridges to one explicit MEV-1 question',async({page})=>{
    let bridge='old',asks=0;
    await page.route('http://127.0.0.1:8787/ai/**',async route=>{
        const req=route.request();
        const reply=(status,json)=>route.fulfill({status,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type'},json});
        if(req.method()==='OPTIONS')return reply(200,{});
        if(req.url().endsWith('/models'))return reply(200,{models:['gpt-test']});
        if(req.url().endsWith('/status')){
            if(bridge==='missing')return route.abort();
            return bridge==='old'?reply(404,{}):reply(200,{service:'openbexi-learning'});
        }
        asks++;
        const body=req.postDataJSON();
        expect(body.question).toBe('How does MEV-1 provide station keeping?');
        expect(body.scene).toMatchObject({norad:'44625',name:'MEV-1'});
        expect(body.scene.format).toMatch(/JSON/);
        return reply(200,{text:'A legacy station-keeping answer.'});
    });
    await open(page,'chandra&checkAI=1');
    await expect(page).toHaveURL(/scene=chandra&checkAI=1/);
    const app=page.frameLocator('#simulation'),guide=app.locator('#guide');
    await expect(guide).toContainText('No bridge status report');
    await expect(app.getByRole('button',{name:'Run live checks'})).toHaveCount(0);
    await app.locator('#providerTitle').click();
    await app.locator('#secret').fill('fixture');
    await app.locator('#connect').click();
    await expect(app.locator('#connectionStatus')).toHaveText('Ready');
    bridge='missing';
    await app.getByRole('button',{name:'Test one reply'}).click();
    await expect(guide).toContainText('Cannot reach the bridge');
    bridge='updated';
    await app.getByRole('button',{name:'Recheck bridge'}).click();
    await expect(app.getByRole('button',{name:'Run live checks'})).toBeEnabled();
    expect(asks).toBe(0);
    bridge='old';
    await app.getByRole('button',{name:'Run live checks'}).click();
    await expect(guide).toContainText('No bridge status report');
    expect(asks).toBe(0);
    await app.getByRole('button',{name:'Test one reply'}).click();
    await expect(guide).toContainText('1 of 1 reply',{timeout:45000});
    await expect(guide).toContainText('usage missing');
    await expect(app.locator('#explanation')).toHaveText('A legacy station-keeping answer.');
    await expect(app.locator('#connectionStatus')).toHaveText('Connected');
    expect(asks).toBe(1);
});
