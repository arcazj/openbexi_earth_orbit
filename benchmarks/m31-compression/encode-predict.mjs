import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {chromium} from '@playwright/test';
import {patch,m31Overview,PHAT_FIELD} from '../../js/skySurvey.js';
import {andromedaTiles,atlasTiles} from '../../scripts/standalone-sky-fields.mjs';
const sourceDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(sourceDir, '../..');
const out = path.join(root, 'artifacts', 'm31-compression');
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
const page=await browser.newPage();await page.context().setOffline(true);
try{
 await page.goto(pathToFileURL(path.join(out,'lossless.html')).href);
 await page.locator('#gaiaFitM31').waitFor({timeout:30000});
 await page.addScriptTag({content:fs.readFileSync(path.join(sourceDir,'predict.js'),'utf8')});
 const inner=patch(m31Overview,1536,1536,3.2,'DSS2','m31/dss2-inner.jpg');
 const west=andromedaTiles.find(t=>t.file.endsWith('andromeda-1-0.jpg'));
 const nearest=atlasTiles.slice().sort((a,b)=>a.direction.angleTo(west.direction)-b.direction.angleTo(west.direction))[0];
 const stars=patch(PHAT_FIELD,1536,1536,.05,'PHAT','m31/phat-disk-stars.webp');
 const context=patch(PHAT_FIELD,1024,1024,.45,'PHAT','m31/phat-disk-context.webp');
 for(const step of [1,8]){
    const key='residual'+step, configs={};
    for(const [child,parents] of [[inner,[m31Overview]],[west,[m31Overview,nearest]],[stars,[context]]]){
        const cfg={w:child.width,h:child.height,step,scale:child.scale*Math.PI/648000,
          parents:parents.map(p=>({file:p.file,scale:p.scale*Math.PI/648000,axes:[p.west,p.north,p.direction].flatMap(a=>[child.west,child.north,child.direction].map(b=>a.dot(b)))}))};
        const srcs=parents.map(p=>{
          const b=fs.readFileSync(step===1?path.join(root,'textures',p.file):path.join(out,'encoded','avif45',p.file+'.bin'));
          const type=b.toString('ascii',4,8)==='ftyp'?'avif':b.toString('ascii',0,4)==='RIFF'?'webp':'jpeg';
          return 'data:image/'+type+';base64,'+b.toString('base64');
        });
        const data=await page.evaluate(async({cfg,name,srcs})=>{
            const ref=await platePixels(document.getElementById('survey/'+name).textContent);
            const ps=await Promise.all(srcs.map(platePixels)), row=new Uint8Array(cfg.w*3);
            const canvas=document.createElement('canvas');canvas.width=cfg.w;canvas.height=cfg.h;
            const ctx=canvas.getContext('2d'), image=ctx.createImageData(cfg.w,cfg.h);
            const alpha=new Uint8Array(cfg.w*cfg.h);let alphaVar=false;
            for(let y=0;y<cfg.h;y++){
                predictRow(cfg,ps,y,row);
                for(let x=0;x<cfg.w;x++){
                    const i=4*(y*cfg.w+x);
                    for(let c=0;c<3;c++){
                        const v=ref.data[i+c]-row[x*3+c];
                        const q=cfg.step===1?((v+128)&255)-128:Math.round(v/cfg.step);
                        image.data[i+c]=q<0?-2*q-1:2*q;
                    }
                    image.data[i+3]=255;alpha[i/4]=ref.data[i+3];if(alpha[i/4]!==255)alphaVar=true;
                }
            }
            ctx.putImageData(image,0,0);
            const blob=alphaVar?await new Response(new Blob([alpha]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer():null;
            let a='';if(blob){const v=new Uint8Array(blob);for(let i=0;i<v.length;i+=8192)a+=String.fromCharCode(...v.subarray(i,i+8192));}
            return {png:canvas.toDataURL().split(',')[1],alpha:a?btoa(a):null};
        },{cfg,name:child.file,srcs});
        if(data.alpha)cfg.alpha=data.alpha;
        configs[child.file]=cfg;
        fs.writeFileSync(path.join(out,key+'-'+path.basename(child.file)+'.png'),Buffer.from(data.png,'base64'));
    }
    fs.writeFileSync(path.join(out,key+'-config.json'),JSON.stringify(configs));console.log(key,'encoded');
 }
}finally{await browser.close();}
