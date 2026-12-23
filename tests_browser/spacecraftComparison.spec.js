import { expect, test } from '@playwright/test';
import { astra3b, intelsat, intelsat18, mev1, mev2, optus } from '../tests/fixtures/lifeExtensionTles.js';
import { computeTleChecksum } from '../js/domain/catalogValidation.js';

const at='2026-11-24T12:00:00Z';
const url='/display_satellite.html?norad=28358&at='+at;
test.beforeEach(async ({page})=>{
    await page.route('**/json/tle/TLE.meta.json',route=>route.fulfill({json:{catalog_revision:'test-elements'}}));
    await page.route('**/json/tle/TLE.json',route=>route.fulfill({json:[intelsat,mev2,astra3b,intelsat18,optus,mev1]}));
});

// Observe an actual comparison render. The same Three.js instance drives the map and both viewers.
async function renderedFrame(page) {
    return page.evaluate(async()=>{
        const {Mesh,Vector3}=await import('three');
        return new Promise((resolve,reject)=>{
            const previous=Mesh.prototype.onBeforeRender;
            const timer=setTimeout(()=>{Mesh.prototype.onBeforeRender=previous;reject(Error('Comparison frame unavailable'));},8000);
            Mesh.prototype.onBeforeRender=function(renderer,scene,camera,...args) {
                previous.call(this,renderer,scene,camera,...args);
                if (!renderer.domElement.closest('.pair-stage')) return;
                clearTimeout(timer);Mesh.prototype.onBeforeRender=previous;
                const members=[], tracks=[];
                scene.traverse(node=>{
                    if(node.userData.comparisonMembers) members.push(node.userData.comparisonMembers);
                    if(!node.name.startsWith('Orbit of ')) return;
                    const line=node.children[0], points=line.geometry.attributes.position;
                    let extent=0;
                    for(let i=0;i<points.count;i++) {
                        const p=new Vector3().fromBufferAttribute(points,i).applyMatrix4(line.matrixWorld).project(camera);
                        extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y));
                    }
                    tracks.push({name:node.name,dashed:!!line.material.isLineDashedMaterial,samples:points.count,extent});
                });
                const earth=scene.getObjectByName('Earth at propagated UTC');
                const primary=new Vector3().project(camera);
                const center=earth?.position.clone().project(camera);
                resolve({members,tracks,eye:camera.position.toArray(),primary:primary.toArray(),
                    direction:camera.getWorldDirection(new Vector3()).toArray(),earthDepth:center?.z,primaryDepth:primary.z,
                    earthOffset:center && Math.hypot(center.x-primary.x,center.y-primary.y)});
            };
        });
    });
}

test('the primary is framed against Earth and documented assemblies stay together across main camera views', async({page})=>{
    await page.goto(url);
    const panel=page.locator('#viewerComparison');
    const main=page.getByRole('region',{name:'Main spacecraft comparison view'});
    await panel.getByRole('button',{name:'Compare with MEV-2'}).click();
    await expect(panel.locator('[data-view],[data-earth],[data-footprint],[data-orbits],[data-reveal],[data-primary]')).toHaveCount(0);
    await expect(panel.locator('[data-distance]')).toHaveText('Docked');
    await expect(panel.locator('[data-trend]')).toContainText('Shared orbit · Intelsat 10-02');
    await expect(main.getByLabel('Show Earth',{exact:true})).toBeChecked();
    await expect(main.locator('.pair-tag:visible')).toHaveCount(0);
    await expect.poll(async()=>(await renderedFrame(page)).members).toEqual([['28358','46113']]);
    const close=await renderedFrame(page);
    expect(close.earthDepth).toBeGreaterThan(close.primaryDepth);
    expect(close.earthOffset).toBeLessThan(.001);
    await main.getByRole('button',{name:'Behind Intelsat 10-02',exact:true}).click();
    const fromHost=(await renderedFrame(page)).direction;
    await main.getByRole('button',{name:'Behind MEV-2',exact:true}).click();
    const fromVehicle=(await renderedFrame(page)).direction;
    expect(fromHost.reduce((sum,v,i)=>sum+v*fromVehicle[i],0)).toBeCloseTo(-1,5);
    await main.getByRole('button',{name:'View full orbit'}).click();
    await main.getByLabel('Show Orbit',{exact:true}).check();
    expect((await renderedFrame(page)).tracks).toHaveLength(1);
    const search=panel.getByLabel('Find comparison object by name or NORAD ID');
    await search.fill('36581');await search.press('Enter');
    await expect(panel.locator('[data-distance]')).toHaveText('17,830 km');
    await expect(panel.locator('[data-trend]')).toContainText('Closing');
    await expect(page.locator('.pair-line-value')).toHaveText('17,830 km');
    await expect.poll(async()=>(await renderedFrame(page)).members.flat().sort()).toEqual(['28358','36581','46113']);
    const utc=await panel.locator('time').innerText();
    await main.getByRole('button',{name:'Behind Intelsat 10-02',exact:true}).click();
    await expect(page.locator('.pair-camera-toolbar').getByRole('button',{name:'Behind Intelsat 10-02',exact:true})).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.pair-line-value')).toBeVisible();
    await expect(page.locator('.pair-line-value')).toHaveText('17,830 km');
    await expect(main.locator('.pair-tag:visible')).toHaveCount(1);
    await expect(main.locator('.pair-tag:visible')).toContainText('ASTRA 3B');
    await main.getByRole('button',{name:'Behind ASTRA 3B',exact:true}).click();
    await expect(main.locator('.pair-tag:visible')).toHaveCount(0);
    await main.getByRole('button',{name:'Reveal both'}).click();
    await expect(page.locator('.pair-camera-toolbar').getByRole('button',{name:'Side view'})).toHaveAttribute('aria-pressed','true');
    const globe=main.getByRole('button',{name:'Earth behind Intelsat 10-02'});
    await globe.click();await expect(page.locator('.pair-tag').last()).toContainText('Outside view');
    await main.getByRole('button',{name:'View full orbit'}).click();
    await main.getByLabel('Show Orbit',{exact:true}).check();
    const overview=await renderedFrame(page);
    expect(overview.tracks.map(t=>t.dashed)).toEqual([false,true]);
    expect(overview.tracks.every(t=>t.samples===361 && t.extent<1)).toBe(true);
    await expect(main.locator('.pair-orbit-legend li')).toHaveText(['Intelsat 10-02 + MEV-2','ASTRA 3B']);
    await main.getByLabel('Show Orbit',{exact:true}).uncheck();
    expect((await renderedFrame(page)).tracks).toHaveLength(0);
    await expect(main.locator('.pair-line-value')).toBeVisible();
    await expect(page.getByRole('checkbox',{name:'Show footprint',exact:true})).toHaveCount(1);
    // The footprint control moves into the overflow menu on a narrow screen.
    const more=main.getByRole('button',{name:'More views',exact:true});
    if(await more.isVisible())await more.click();
    await main.getByLabel('Show footprint',{exact:true}).check();
    await expect(panel.locator('[data-beam] a')).toHaveAttribute('href',/beam=5491/);
    await expect(panel.locator('time')).toHaveText(utc);
    await main.getByRole('button',{name:'Back to model'}).click();
    await expect(page.locator('.pair-stage')).toHaveCount(0);
    await expect(page.locator('#modelEarth')).toBeChecked();
    await expect(page.locator('#modelBehindEarth')).toHaveAttribute('aria-pressed','true');
});

test('a reported undocking restores both spacecraft at their own TLE positions',async({page})=>{
    await page.goto('/display_satellite.html?norad=35756&compare=44625&at=2026-11-24T20:44:00Z&view=overview&orbits=1');
    const panel=page.locator('#viewerComparison');
    await expect(panel.locator('[data-distance]')).toHaveText('77,061 km');
    await expect(panel.locator('[data-status]')).toContainText('Undocking reported 2026-08-13');
    const rows=panel.locator('[data-positions] p');
    await expect(rows.nth(0)).toContainText('0.6507° S, 156.0947° E · WGS84 altitude 35,781.3 km');
    await expect(rows.nth(1)).toContainText('0.6893° S, 23.9646° E · WGS84 altitude 35,779.3 km');
    await expect(panel.locator('time')).toContainText('2026-11-24 20:44:00 UTC');
    await panel.getByText('Orbit details',{exact:true}).click();
    await expect(panel.getByRole('link',{name:'Operator undocking report'})).toHaveAttribute('href',/northropgrumman/);
    await expect.poll(async()=>(await renderedFrame(page)).members).toEqual([['35756'],['44625']]);
    expect((await renderedFrame(page)).tracks).toHaveLength(2);
});

test('a far-side satellite has an actionable locator and its visibility updates with the camera',async({page})=>{
    await page.goto(url+'&compare=37834');
    const panel=page.locator('#viewerComparison'), main=page.locator('#comparisonStageHost');
    const locator=main.getByRole('button',{name:/Focus INTELSAT 18/});
    await expect(panel.locator('[data-visibility]')).toHaveText('INTELSAT 18 (IS-18) · Not visible behind Earth');
    await expect(locator).toContainText('Not visible behind Earth');
    await expect(page.locator('#viewerSelectionPanel')).toBeInViewport();
    await expect.poll(() => main.evaluate(stage => {
        const label = stage.querySelector('[data-focus="1"]').getBoundingClientRect();
        const range = stage.querySelector('.pair-line-value').getBoundingClientRect();
        const menu = document.getElementById('viewerSelectionPanel').getBoundingClientRect();
        const view = stage.getBoundingClientRect();
        return (label.bottom <= range.top || range.bottom <= label.top || label.right <= range.left || range.right <= label.left) &&
            (menu.right <= view.left || menu.bottom <= view.top);
    })).toBe(true);
    const utc=await panel.locator('time').textContent();
    await locator.click();
    await expect(panel.locator('[data-visibility]')).toBeEmpty();
    await expect(locator).toBeHidden();
    await main.getByRole('button',{name:'Back to primary'}).click();
    await expect(locator).toBeVisible();
    await main.getByRole('button',{name:'View full orbit'}).click();
    await expect(panel.locator('[data-visibility]')).toBeEmpty();
    await expect(main.locator('.pair-line-value')).toHaveText('84,333.5 km');
    await expect(panel.locator('time')).toHaveText(utc);
});

test('coincident independent TLE positions keep both physical models and never imply docking',async({page})=>{
    // Copy the orbit to an independently identified test spacecraft to exercise a projected overlap.
    function renumber(line) {
        const body=line.slice(0,2)+astra3b.norad_id+line.slice(7,68);
        return body+computeTleChecksum(body);
    }
    const nearby={...astra3b,tle_line1:renumber(intelsat.tle_line1),tle_line2:renumber(intelsat.tle_line2)};
    await page.route('**/json/tle/TLE.json',route=>route.fulfill({json:[intelsat,mev2,nearby]}));
    await page.goto(url+'&compare=36581');
    const main=page.locator('#comparisonStageHost');
    await expect(page.locator('#viewerComparison [data-distance]')).toHaveText('0 km');
    await expect.poll(async()=>(await renderedFrame(page)).members).toEqual([['28358','46113'],['36581']]);
    await expect(main.locator('.pair-tag:visible')).toHaveCount(0);
    await main.getByRole('button',{name:'Reveal both'}).click();
    await expect(main.getByRole('button',{name:'Side view'})).toHaveAttribute('aria-pressed','true');
    await expect(main.locator('.pair-tag:visible')).toHaveCount(0);
});

test('a snapshot replays its original elements, camera and UTC after the catalog changes', async({page,context})=>{
    await context.addInitScript(()=>{
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.snapshotText=value;}}});
    });
    await page.goto('/display_satellite.html?norad=46113&compare=36581&view=overview&orbits=1&zoom=1.15&at='+at);
    const panel=page.locator('#viewerComparison');
    await expect(panel.locator('[data-distance]')).toHaveText('17,830 km');
    await panel.getByRole('button',{name:'Copy snapshot link'}).click();
    const link=await page.evaluate(()=>window.snapshotText);
    expect(new URL(link).searchParams.get('tleRevision')).toBe('test-elements');
    expect(new URL(link).searchParams.get('at')).toBe('2026-11-24T12:00:00.000Z');
    expect(new URL(link).searchParams.get('orbits')).toBe('1');
    expect(new URL(link).searchParams.get('zoom')).toBe('1.15');
    expect(JSON.parse(new URLSearchParams(new URL(link).hash.slice(1)).get('orbits')).related[0].key).toBe('28358');
    await page.route('**/json/tle/TLE.json',r=>r.fulfill({json:[]}));
    await page.route('**/json/tle/TLE.meta.json',r=>r.fulfill({json:{catalog_revision:'new-revision'}}));
    await page.goto('about:blank');
    await page.goto(link);
    await expect(panel.locator('[data-distance]')).toHaveText('17,830 km');
    await expect(page.locator('.pair-camera-toolbar').getByRole('button',{name:'View full orbit',exact:true})).toHaveAttribute('aria-pressed','true');
    await expect(panel.locator('[data-range-label]')).toContainText('from Intelsat 10-02 to ASTRA 3B');
    await panel.getByText('Orbit details',{exact:true}).click();
    await expect(panel.locator('[data-details]')).toContainText('Snapshot TLEs');
    await expect(panel.locator('[data-details]')).toContainText('test-elements');
    await panel.getByRole('button',{name:'Go live',exact:true}).click();
    await expect(panel.locator('[data-distance]')).toHaveText('Distance unavailable');
    await expect(panel.locator('[data-status]')).toContainText('No published TLE');
});

test('a model-only pod remains available for equal-scale inspection and keyboard rotation',async({page})=>{
    await page.goto(url+'&compare=model:mep.glb');
    const panel=page.locator('#viewerComparison');
    await expect(panel.locator('[data-distance]')).toHaveText('Distance unavailable');
    await expect(panel.locator('[data-status]')).toContainText('no independent TLE');
    const bar=page.locator('.pair-camera-toolbar');
    await expect(bar.getByRole('button',{name:'Side view'})).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.pair-stage')).not.toHaveClass(/pair-inspecting/);
    await expect(bar.getByRole('button',{name:'View full orbit'})).toBeDisabled();
    await expect(bar.getByRole('button',{name:'View full orbit'})).toHaveAttribute('title',/orbital data/);
    await bar.getByRole('button',{name:'Inspect both models'}).click();
    await expect.poll(()=>page.locator('.pair-tag small').allTextContents()).toEqual(['','']);
    const stage=page.locator('.pair-stage');
    await expect(stage).toHaveClass(/pair-inspecting/);
    const canvas=stage.locator('canvas');
    await canvas.focus();await canvas.press('ArrowRight');
    await expect(page).toHaveURL(/compareCamera=/);
    const viewport=page.viewportSize();
    const rect=await stage.boundingBox();
    expect(rect.width).toBeGreaterThan(200);
    expect(rect.x+rect.width).toBeLessThanOrEqual(viewport.width);
});

test('comparison presets retain a manual orbit, pan and zoom through playback and snapshot replay',async({page,context},testInfo)=>{
    test.skip(testInfo.project.name!=='chromium','Desktop mouse and keyboard navigation.');
    await context.addInitScript(()=>{
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async link=>{window.snapshotText=link;}}});
    });
    await page.clock.setFixedTime(new Date(at));
    await page.goto(url+'&compare=36581&view=side');
    const main=page.locator('#comparisonStageHost'), panel=page.locator('#viewerComparison');
    const canvas=main.locator('canvas');
    await expect(canvas).toBeVisible();
    await expect.poll(async()=>(await renderedFrame(page)).members.length).toBe(2);
    async function drag(button,dx,dy) {
        const box=await canvas.boundingBox();
        const x=box.x+box.width*.43,y=box.y+box.height*.65;
        await page.mouse.move(x,y);
        await page.mouse.down({button});
        await page.mouse.move(x+dx,y+dy,{steps:5});
        await page.mouse.up({button});
    }
    for (const view of ['side','behind-a','behind-b','earth','overview','models']) {
        const preset=main.locator('[data-view="'+view+'"]');
        await preset.click();
        const before=await renderedFrame(page);
        await drag('left',45,28);
        await expect(page).toHaveURL(/compareCamera=/);
        const after=await renderedFrame(page);
        expect(Math.hypot(...before.direction.map((v,i)=>v-after.direction[i]))).toBeGreaterThan(.05);
        await preset.click();
        await expect(page).not.toHaveURL(/compareCamera=/);
        const restored=await renderedFrame(page);
        restored.direction.forEach((v,i)=>expect(v).toBeCloseTo(before.direction[i],7));
    }
    await main.locator('[data-view=behind-b]').click();
    await drag('left',70,20);
    await drag('right',30,25);
    await page.mouse.wheel(0,90);
    await expect(page).toHaveURL(/zoom=/);
    await panel.getByRole('button',{name:'Go live',exact:true}).click();
    await page.clock.setFixedTime(new Date(Date.parse(at)+60000));
    await expect(panel.locator('time')).toContainText('12:01:00');
    const advanced=await renderedFrame(page);
    await panel.getByRole('button',{name:'Copy snapshot link'}).click();
    const snapshot=await page.evaluate(()=>window.snapshotText);
    const pose=new URL(snapshot).searchParams.get('compareCamera').split(',').map(Number);
    expect(Math.hypot(...pose.slice(3))).toBeGreaterThan(.001);
    await page.goto(snapshot);
    await expect(canvas).toBeVisible();
    await expect.poll(async()=>(await renderedFrame(page)).members.length).toBe(2);
    const replay=await renderedFrame(page);
    replay.eye.forEach((v,i)=>expect(v).toBeCloseTo(advanced.eye[i],3));
    replay.direction.forEach((v,i)=>expect(v).toBeCloseTo(advanced.direction[i],7));
});

test('two fingers pan and zoom the synchronized model inspection panes',async({page,context},testInfo)=>{
    test.skip(testInfo.project.name!=='mobile-chromium','Native Chromium touch gestures.');
    await page.goto(url+'&compare=36581&view=models');
    const canvas=page.locator('#comparisonStageHost canvas');
    await expect(canvas).toBeVisible();
    await expect.poll(async()=>(await renderedFrame(page)).members.length).toBe(2);
    await canvas.scrollIntoViewIfNeeded();
    const box=await canvas.boundingBox();
    const x=box.x+box.width*.31,y=box.y+box.height*.53;
    const session=await context.newCDPSession(page);
    const fingers=(spread,dx)=>[{id:1,x:x-spread+dx,y},{id:2,x:x+spread+dx,y}];
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:fingers(23,0)});
    for(let i=1;i<=5;i++) await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:fingers(23+i*3,i*2)});
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await expect(page).toHaveURL(/compareCamera=/);
    const adjusted=new URL(page.url()).searchParams;
    expect(Number(adjusted.get('zoom'))).toBeGreaterThan(0);
    expect(Number(adjusted.get('zoom'))).toBeLessThan(.9);
    expect(Math.hypot(...adjusted.get('compareCamera').split(',').slice(3).map(Number))).toBeGreaterThan(.001);
    // Sample the actual WebGL camera in each scissor viewport on the same draw.
    const panes=await page.evaluate(async()=>{
        const {Mesh,Vector4}=await import('three');
        return new Promise((resolve,reject)=>{
            const previous=Mesh.prototype.onBeforeRender, matrices=new Map();
            const timer=setTimeout(()=>{Mesh.prototype.onBeforeRender=previous;reject(Error('Missing inspection pane'));},8000);
            Mesh.prototype.onBeforeRender=function(renderer,scene,camera,...args) {
                previous.call(this,renderer,scene,camera,...args);
                if (!renderer.domElement.closest('.pair-inspecting') || !renderer.getScissorTest()) return;
                const viewport=renderer.getViewport(new Vector4()), projection=camera.projectionMatrix.elements;
                matrices.set(viewport.x,[...camera.matrixWorld.elements,projection[0]*viewport.z,projection[5]*viewport.w]);
                if (matrices.size===2) {
                    Mesh.prototype.onBeforeRender=previous;
                    clearTimeout(timer);resolve([...matrices.values()]);
                }
            };
        });
    });
    panes[0].forEach((value,i)=>expect(value).toBeCloseTo(panes[1][i],9));
});
