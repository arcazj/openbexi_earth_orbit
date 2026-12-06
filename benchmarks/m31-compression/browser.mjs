import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {chromium,expect} from '@playwright/test';
import {surveyImageCorrelation} from '../../tests_browser/fixtures/surveyImage.js';
import {andromedaTiles} from '../../scripts/standalone-sky-fields.mjs';
const sourceDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(sourceDir, '../..');
const out = path.join(root, 'artifacts', 'm31-compression');
const extra=process.argv.slice(2);
const names=extra.length?extra:['original','lossless','hybrid','avif65','avif45','webp82','residual1','residual8'];
const fields=['m31/dss2-inner.jpg','offline-sky/andromeda-1-0.jpg','m31/phat-disk-stars.webp','m31/dss2-overview.jpg','offline-sky/ring-6-0.jpg'];
const frames=page=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
const b=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
const results=[];
for(let round=0;round<3;round++){
 const order=round===1?names.slice().reverse():round===2?[...names.slice(4),...names.slice(0,4)]:names;
 for(const k of order){
    const file=pathToFileURL(k==='original'?path.join(root,'M31-standalone.html'):path.join(out,k+'.html')).href;
    const ctx=await b.newContext({viewport:{width:1872,height:1038},offline:true});
    try{
    const page=await ctx.newPage();
    const bad=[],other=[];
    page.on('pageerror',e=>bad.push(e.message));
    page.on('request',r=>{if(/^(https?|file):/.test(r.url())&&r.url()!==file)other.push(r.url())});
    const tick=performance.now();
    await page.goto(file,{waitUntil:'commit'});
    const status=page.locator('#gaiaSurveyStatus');
    await page.waitForFunction(()=>document.getElementById('gaiaSurveyStatus')?.textContent.includes('12.883'),null,{timeout:45000,polling:'raf'});
    await frames(page);
    const startup=performance.now()-tick;
    const markers=page.locator('#gaiaSurveyMarkers');await markers.uncheck();
    const box=await page.locator('#gaiaViewport canvas').boundingBox();
    let x=box.x+.88*box.width,y=box.y+.56*box.height;
    await page.evaluate(()=>{window.benchIntervals=[];let last;function sample(t){if(last)window.benchIntervals.push(t-last);last=t;window.benchRAF=requestAnimationFrame(sample)}window.benchRAF=requestAnimationFrame(sample)});
    const begin=performance.now();
    for(let i=0;i<2;i++){await page.mouse.move(x,y);await page.mouse.down();x-=.52*box.height;y-=.07*box.height;await page.mouse.move(x,y,{steps:9});await page.mouse.up()}
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await frames(page);
    const pan=performance.now()-begin;
    const intervals=await page.evaluate(()=>{cancelAnimationFrame(window.benchRAF);return window.benchIntervals});
    let corr;
    if(round===0){
      const plate=andromedaTiles.find(p=>p.file.endsWith('andromeda-1-0.jpg'));
      await page.evaluate(src=>{const s=document.createElement('script');s.type='application/octet-stream';s.id='survey/validation-reference';s.textContent=src;document.body.appendChild(s)},'data:image/jpeg;base64,'+fs.readFileSync(path.join(root,'textures',plate.file)).toString('base64'));
      const [ra,dec]=(await page.locator('#gaiaPointing').textContent()).match(/[+-]?\d+\.\d+/g).map(Number);
      await expect.poll(async()=>corr=await surveyImageCorrelation(page,'validation-reference',plate.scale,{plate,centre:{ra,dec},left:.60,right:.95}),{timeout:15000}).toBeGreaterThan(.75);
    }
    await markers.check();const id='dr3:380406288496169728';
    await expect(page.locator('#gaiaRegion option[value="'+id+'"]')).toBeAttached();
    await page.locator('#gaiaRegion').selectOption(id);await expect(page.locator('#gaiaObject')).toContainText(id.slice(4));
    await page.locator('#gaiaFitM31').click();await expect(page.locator('#gaiaRegion option[value="'+id+'"]')).toHaveCount(0);
    const zoom=await page.evaluate(async()=>{
      const start=performance.now();document.getElementById('gaiaResolvedStars').click();
      while(!document.getElementById('gaiaSurveyStatus').textContent.includes('0.05″/pixel')){
        if(performance.now()-start>30000)throw Error('PHAT zoom timeout');
        await new Promise(requestAnimationFrame);
      }
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))); return performance.now()-start;
    });
    if(round===0){
      fs.mkdirSync(path.join(out,'raster',k),{recursive:true});
      for(const name of fields){
         const png=await page.evaluate(async name=>{
            let img;
            if(window.m31Residuals?.[name])img=await reconstruct(name);
            else{img=new Image();img.src=document.getElementById('survey/'+name).textContent;await img.decode()}
            const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
            c.getContext('2d').drawImage(img,0,0);return c.toDataURL().split(',')[1];
         },name);
         fs.writeFileSync(path.join(out,'raster',k,path.basename(name)+'.png'),Buffer.from(png,'base64'));
      }
    }
    if(bad.length||other.length)throw Error(JSON.stringify({bad,other}));
    results.push({k,round,startup,pan,zoom,intervals,corr,gaiaId:id});
    fs.writeFileSync(path.join(out,extra.length?'browser-extra.json':'browser.json'),JSON.stringify({browser:b.version(),results}));
    console.log(round,k,Math.round(startup),Math.round(pan),Math.round(zoom),flushLabel(corr));
    }finally{await ctx.close()}
 }
}
}finally{await b.close()}
function flushLabel(value){return value===undefined?'':value.toFixed(3)}
