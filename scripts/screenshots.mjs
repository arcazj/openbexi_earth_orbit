import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {APP_VERSION} from '../js/releaseVersion.js';
import {scenes,sections} from '../js/learning/scenes.js';

const dir='images/v'+APP_VERSION;
const base='https://arcazj.github.io/openbexi_earth_orbit/index.html?scene=';
const line=cols=>'| '+cols.join(' | ')+' |';
// Keep gallery captions out of the browser bundle. Each one describes an action in the linked scene.
const captions={
    'hubble':'Rotate Hubble to see its open aperture door and solar panels.',
    'webb':'Look behind the gold mirror to see the layers of the sunshield.',
    'gaofen-7':'Find the two cameras that image terrain from different angles.',
    'qianfan-17':'Turn the satellite to see where its single solar wing meets the antenna deck.',
    'galileo-catalog':'Pick a Galileo navigation satellite from the results and locate it above Earth.',
    'iss-ground-track':'Trace the path of the International Space Station (ISS) across the map.',
    'starlink-v1-in-orbit':'Follow Starlink-1008 and check its orbital data in the catalog.',
    'tiangong-station':'Identify the station’s three modules and their solar arrays.',
    'satellite-facts':'Check who built Intelsat 19, how it launched and its planned lifetime.',
    'horizons-3e-aft':'Zoom in on the rear of Horizons 3e to inspect its reflectors.',
    'geo-comparison':'Compare the size and shape of two geostationary satellites at the same scale.',
    'station-orbits':'See how far apart the ISS and Tiangong are at the same instant.',
    'launch-timeline':'Compare launch activity across dates on the chart below the globe.',
    'reentry-timeline':'Explore recorded re-entries along the timeline.',
    'closest-pass':'Watch MEV-2 move around Intelsat 10-02 to inspect the docking point.',
    'docking-replay':'Replay the reconstructed 2021 docking from four synchronized cameras.',
    'hubble-in-orbit':'Adjust the lighting to inspect Hubble in Earth’s shadow.',
    'webb-model':'Inspect Webb on a grid and find the GLB and OBJ model downloads.',
    'euclid-l2':'Trace Euclid’s path around L2, beyond Earth as seen from the Sun.',
    'hipparcos-1991':'Follow the telescope’s historical orbit around Earth in March 1991.',
    'andromeda':'Explore Andromeda and read the catalog labels of stars in the same field.',
    'pleiades-maia':'Select Maia and read its measurements in the Gaia star catalog.',
    'inner-planets':'Compare the orbits of Mercury, Venus, Earth and Mars.',
    'encke-orbit':'Compare the comet’s elongated path with Earth’s orbit around the Sun.',
    'starlink-v3':'Explore how Starlink uses solar power in low Earth orbit.',
    'hubble-eclipse':'See why Hubble still receives some sunlight at the edge of Earth’s shadow.',
    'chandra':'Inspect Chandra’s mirrors and learn how they focus X-rays.',
    'iss-orbit':'Follow the full orbit and learn how gravity bends the station’s path.',
    'shenzhou':'Distinguish the crew’s return capsule from the service module.',
    'solar-system':'Zoom out to compare the spacing of the outer planets.',
    'resolved-stars':'Zoom into a Hubble image to see individual stars in Andromeda.',
    'webb-l2':'See where Webb travels in relation to Earth and the Sun.',
    'live-follow':'Keep the ISS centered while you speed up the simulation.',
    'ai-assistant':'Read a recorded answer about solar power and try a follow-up question.',
    'guided-quiz':'Predict what happens to solar power in shadow, then check your answer.',
    'station-comparison':'Compare the two stations side by side, then check their altitudes and separation.'
};
function markdown(){
    assert.deepEqual(Object.keys(captions).sort(),scenes.map(scene=>scene.id).sort());
    return sections.map((group,i)=>{
        const row=scenes.filter(s=>s.group===i);
        assert.equal(row.length,4);
        return ['### '+group,'',line(row.map(s=>'['+s.title+']('+dir+'/'+s.id+'.jpg)')),
            line(row.map(()=>':---:')),
            line(row.map(s=>'[!['+s.alt+']('+dir+'/thumbs/'+s.id+'.jpg)]('+base+s.id+')')),
            line(row.map(s=>captions[s.id]))].join('\n');
    }).join('\n\n');
}
const args=process.argv.slice(2);
const readme=fs.readFileSync('README.md','utf8');
const marker='<!-- gallery -->',end='<!-- /gallery -->';
const generated=marker+'\n'+markdown()+'\n'+end;
const expected=scenes.flatMap(s=>[dir+'/'+s.id+'.jpg',dir+'/thumbs/'+s.id+'.jpg']);
const manifestPath='release/static-artifact.json';
const manifest=fs.readFileSync(manifestPath,'utf8');
if(args.includes('--readme')){
    assert(readme.includes(marker)&&readme.includes(end));
    fs.writeFileSync('README.md',readme.slice(0,readme.indexOf(marker))+generated+readme.slice(readme.indexOf(end)+end.length));
    const entries=expected.map(name=>'    "'+name+'",\n').join('');
    fs.writeFileSync(manifestPath,manifest.replace(/^    "images\/v[\d.]+\/(?:thumbs\/)?[\w-]+\.jpg",\n/gm,
        (row)=>row.includes('"'+dir+'/')?'':row).replace('    "README.md",\n','    "README.md",\n'+entries));
    process.exit(0);
}

const validate=args.includes('--validate');
const requested=args.filter(a=>!a.startsWith('--'));
const jobs=scenes.filter(s=>!requested.length||requested.includes(s.id));
assert(jobs.length&&(!requested.length||jobs.length===requested.length),'Unknown scene ID');
const root=path.resolve('dist');
assert(fs.existsSync(root+'/index.html'),'Run npm run build first');
const mime={'.mjs':'text/javascript','.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
const server=http.createServer((req,res)=>{
    const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
    if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
    const fileStream=fs.createReadStream(file);
    res.on('close',()=>fileStream.destroy());fileStream.pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const host='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch(args.includes('--chrome')?{channel:'chrome'}:{args:['--enable-unsafe-swiftshader']});
const codec=await browser.newPage();
const logDir='artifacts/learning';
fs.mkdirSync(logDir,{recursive:true});
const failures=[];
try{
    if(validate){
        assert(readme.includes(generated),'Run npm run screenshots:update-readme');
        const assets=JSON.parse(fs.readFileSync(root+'/asset-manifest.json')).files.map(f=>f.path);
        const sources=JSON.parse(manifest).files;
        for(const name of expected){
            assert(sources.includes(name)&&assets.includes(name),name);
            assert(fs.readFileSync(name).equals(fs.readFileSync(root+'/'+name)),name);
        }
        await codec.goto(host+'/markdown_viewer.html?source=README.md');
        await codec.locator('#markdownContent img').first().waitFor();
        const linked=await codec.evaluate(async()=>{
            const links=[];
            for(const table of document.querySelectorAll('table')){
                const titles=table.querySelectorAll('th a');
                const descriptions=table.querySelectorAll('tbody tr:nth-child(2) td');
                for(const [i,img] of [...table.querySelectorAll('td a img')].entries()){
                    if(!descriptions[i]?.textContent.trim())throw Error('Missing caption for '+img.alt);
                    const full=new Image();full.src=titles[i].href;
                    await Promise.all([img.decode(),full.decode()]);
                    if(img.src.replace('/thumbs/','/')!==full.src||full.naturalWidth!==1920||full.naturalHeight!==1200
                      ||img.naturalWidth!==480||img.naturalHeight!==300||!img.alt)throw Error(img.src);
                    links.push(img.parentNode.href);
                }
            }
            return links;
        });
        assert.deepEqual(linked,scenes.map(s=>host+'/index.html?scene='+s.id));
        console.log('Verified rendered titles, captions, image pairs, dimensions, packaging and unique deep links for',linked.length,'scenes');
        if(!args.includes('--browser'))jobs.length=0;
    }else fs.mkdirSync(dir+'/thumbs',{recursive:true});
    for(const shot of jobs){
        const page=await browser.newPage({viewport:validate?{width:1280,height:800}:{width:1920,height:1200}});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.stack));
        await page.route(/^https:\/\//,route=>route.abort());
        try{
            await page.goto(host+'/index.html?scene='+shot.id,{waitUntil:'domcontentloaded'});
            await page.waitForSelector('body[data-ready=true]',{timeout:150000});
            const app=page.frameLocator('#simulation');
            if(shot.kind==='tracking'&&!shot.preset){
                await page.waitForFunction(()=>{
                    const state=document.querySelector('#simulation').contentWindow.openbexiSimulation?.snapshot();
                    return state?.selectedDetailedModelVisible&&!state.cameraTransitionActive;
                },null,{polling:350,timeout:90000});
            }
            if(shot.preset==='phat')await app.locator('#gaiaSurveyStatus').filter({hasText:'PHAT'}).waitFor({state:'attached'});
            if(shot.preset==='context')await app.locator('.observatory-marker.sun').first().waitFor();
            if(shot.preset==='orbit')await app.locator('#orbitViewButton[aria-pressed=true]').waitFor({state:'attached'});
            if(shot.activity==='follow'){
                await app.locator('#modelViewBar [data-follow-object][aria-pressed=true]').waitFor();
                await app.locator('#timeWarpBox[data-motion=playing]').waitFor();
            }
            if(shot.activity==='ai')await app.locator('#byline').filter({hasText:'Recorded AI answer'}).waitFor();
            if(shot.activity==='quiz')await app.locator('#choices button').nth(1).waitFor();
            if(shot.activity==='compare'){
                await app.locator('#compareSummary').filter({hasText:'altitudes differ'}).waitFor({state:'attached'});
                await app.locator('.pair-stage[data-model-count="2"]').waitFor({timeout:60000});
                await app.locator('[data-view=models][aria-pressed=true]').waitFor();
            }
            if(!validate)await page.waitForTimeout(1600);
            const name=await app.locator('#subject').textContent();
            if(!validate){
                const raw=await page.screenshot();
                const images=await codec.evaluate(async data=>{
                    const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
                    return [1920,480].map(width=>{
                        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=width*5/8;
                        const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,width,canvas.height);
                        return canvas.toDataURL('image/jpeg',width===480?.9:.91).split(',')[1];
                    });
                },raw.toString('base64'));
                if(!errors.length)for(const [i,sub] of ['','thumbs/'].entries())fs.writeFileSync(dir+'/'+sub+shot.id+'.jpg',Buffer.from(images[i],'base64'));
            }
            if(validate||args.includes('--check-controls')){
                assert(name.trim().length,shot.id);
                assert.equal(await page.locator('.bar').count(),0);
                const menu=app.locator('#rightPanels');
                assert(await menu.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Sidebar overflow');
                assert.equal(await menu.locator('[data-pane]').count(),6);
                if(['tracking','model','observatory','pair'].includes(shot.kind)){
                    const live=app.locator('[data-play-live]:visible');
                    assert.equal(await live.count(),1,shot.id+' should have a Live camera button');
                    await live.click();
                    await app.locator('#timeWarpBox[data-motion=playing]').waitFor();
                    await app.locator('#timeWarpPause').click();
                    await app.locator('#timeWarpBox[data-motion=paused]').waitFor();
                }
                if(shot.id==='chandra'){
                    await page.locator('#locator').click();
                    await page.locator('#locator').waitFor({state:'hidden'});
                }
                if(!await app.locator('#guide').isVisible())await app.locator('#learn').click();
                const questions=app.locator('#questions button');
                assert(await questions.count()>=3);
                await questions.first().click();
                await app.locator('#answers').waitFor();
                for(const id of ['interactiveDemos','lessons','explore','playback']){
                    await menu.locator('[data-pane="'+id+'"]').click();
                    assert.equal(await menu.locator('[data-pane][aria-expanded=true]').count(),1);
                }
                assert.equal(await menu.locator('.demo-tiles img').count(),scenes.length);
                await app.locator('#catalogToggle').click();
                if(shot.kind==='replay'){
                    await app.locator('#dockReplay [data-exit]').click();
                    await app.locator('#dockReplay[open]').waitFor({state:'detached'});
                }
                await app.locator('#viewerSelectionPanel,#controlsContainer').first().waitFor({state:'visible',timeout:15000});
            }
            assert.deepEqual(errors,[]);
            console.log('OK',shot.id,name);
        }catch(e){
            failures.push(shot.id);console.error(shot.id,errors.slice(0,2),e.message.slice(0,1800));
            await page.screenshot({path:logDir+'/'+shot.id+'.png'}).catch(()=>{});
        }finally{await page.close();}
    }
}finally{await browser.close();server.close();}
if(failures.length)throw Error('Check '+failures.join(', '));
