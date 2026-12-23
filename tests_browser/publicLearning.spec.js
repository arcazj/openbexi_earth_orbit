import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {configure} from '../scripts/activate-learning.mjs';
import {handle} from '../services/learning/worker.mjs';

const origin='https://arcazj.github.io';
const site=origin+'/openbexi_earth_orbit/';
const endpoint='https://learning.example.org/ai';
const config=readFileSync(new URL('../js/learning/config.js',import.meta.url),'utf8');

// Serve a public-origin gallery entirely from local files. The real Worker
// handler talks to a fixture and every other external request is blocked.
async function openPublic(page,baseURL,{device=false,hosted=false}={}){
    const requests=[];
    await page.addInitScript(device=>{
        window.prompts=[];
        window.created=window.destroyed=0;
        Object.defineProperty(window,'LanguageModel',{configurable:true,value:device?{
            async availability(){return 'downloadable';},
            async create(){
                window.created++;
                return {prompt:async text=>{window.prompts.push(text);return 'Inspect the Starlink panels.';},
                    destroy(){window.destroyed++;}};
            }
        }:undefined});
    },device);
    await page.route('**/*',async route=>{
        const req=route.request(),url=req.url();
        // WebKit also routes embedded GLB textures through this handler.
        if(url.startsWith('blob:'+origin+'/')||url.startsWith('data:'))return route.continue();
        if(url.startsWith(endpoint+'/')){
            if(req.method()==='POST')requests.push(req.postDataJSON());
            const response=await handle(new Request(url,{method:req.method(),headers:await req.allHeaders(),
                body:req.postData()||undefined}),{AI_VAULT_KEY:btoa('fixture'.padEnd(32,'0')),ALLOWED_ORIGINS:origin,RATE:{limit:()=>({success:true})}},
            async (url,init)=>{
                if(init.headers.Authorization!=='Bearer fixture-only')return new Response(null,{status:401});
                if(url.endsWith('/models'))return Response.json({data:[{id:'gpt-test'},{id:'gpt-another'}]});
                if(requests.length===2)return new Response(null,{status:502});
                return Response.json({output:[{content:[{text:'Test reply'}]}],usage:{input_tokens:14,output_tokens:6}});
            });
            return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
        }
        if(!url.startsWith(site))return route.abort();
        const path=url.slice(site.length);
        if(path==='json/display_satellite_models.json')return route.fulfill({path});
        if(path==='js/learning/config.js'){
            return route.fulfill({contentType:'text/javascript',body:configure(config,hosted?endpoint:'',false)});
        }
        const response=await page.request.get(baseURL+'/'+path,{maxRedirects:0});
        return route.fulfill({response});
    });
    await page.goto(site+'index.html?scene=starlink-v3',{waitUntil:'domcontentloaded'});
    await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:90000});
    expect(await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/connection.js')||r.name.endsWith('/GP.json')))).toBe(false);
    await page.frameLocator('#simulation').locator('#providerTitle').click();
    return requests;
}

test('public guide stays usable with no browser model or Worker',async({page,baseURL})=>{
    const requests=await openPublic(page,baseURL);
    await expect(page.frameLocator('#simulation').locator('#unavailable')).toBeVisible();
    await expect(page.frameLocator('#simulation').locator('#secret')).toBeHidden();
    await expect(page.frameLocator('#simulation').locator('#ask')).toHaveText('Ask guide');
    await page.frameLocator('#simulation').locator('#questions button').first().click();
    await expect(page.frameLocator('#simulation').locator('#explanation')).not.toBeEmpty();
    expect(requests).toEqual([]);
});

test('on-device learning waits for consent and releases the model after use',async({page,baseURL,isMobile})=>{
    const requests=await openPublic(page,baseURL,{device:true});
    await expect(page.frameLocator('#simulation').locator('#secret')).toBeHidden();
    await expect(page.frameLocator('#simulation').locator('#connect')).toHaveText('Download model and connect');
    expect(await page.evaluate(()=>window.created)).toBe(0);
    await page.frameLocator('#simulation').locator('#connect').click();
    await expect(page.frameLocator('#simulation').locator('#state')).toContainText('Ready to ask');
    await page.frameLocator('#simulation').locator('#questions button').first().click();
    expect(await page.evaluate(()=>window.prompts.length)).toBe(0);
    await page.frameLocator('#simulation').locator('#ask').click();
    await expect(page.frameLocator('#simulation').locator('#explanation')).toContainText('Inspect the Starlink panels.');
    const result=await page.evaluate(()=>[window.created,window.destroyed,window.prompts[0]]);
    expect(result.slice(0,2)).toEqual([1,1]);
    expect(result[2]).toContain('Starlink V3');
    await expect(page.frameLocator('#simulation').locator('#guide #answers')).toBeVisible();
    await page.frameLocator('#simulation').locator('#providerTitle').click();
    await page.frameLocator('#simulation').locator('#disconnect').click();
    await expect(page.frameLocator('#simulation').locator('#ask')).toHaveText('Ask guide');
    expect(requests).toEqual([]);
});

test('hosted AI saves a sealed connection and keeps answering until disconnect',async({page,baseURL})=>{
    test.setTimeout(120000);
    const requests=await openPublic(page,baseURL,{hosted:true});
    const el=id=>page.frameLocator('#simulation').locator('#'+id);
    await expect(el('consent')).toContainText('https://learning.example.org');
    await expect(el('askLimit')).toHaveCount(0);
    await el('secret').fill('fixture-only');
    await el('connect').click();
    await expect(el('state')).toContainText('Ready to ask');
    await el('questions').locator('button').first().click();
    expect(requests).toHaveLength(1);
    await el('ask').click();
    await expect(el('state')).toHaveAttribute('data-reason','provider');
    await expect(el('connectionStatus')).toHaveText('Check AI');
    await expect(el('byline')).toContainText('Offline guide');
    await expect(el('explanation')).toContainText('provider');
    await expect(el('question')).not.toHaveValue('');
    await el('providerTitle').click();
    await el('model').selectOption('gpt-another');
    await el('providerTitle').click();
    for(let i=1;i<=6;i++){
        await el('question').fill('Why?');
        await el('ask').click();
        await expect(el('state')).toContainText(i+' repl');
    }
    await expect(el('usage')).toContainText('20 tokens');
    expect(requests.slice(1).every(item=>item.grant&&!item.credential)).toBe(true);
    expect(JSON.stringify(await page.context().storageState({indexedDB:true}))).not.toContain('fixture-only');
    const reload=async()=>{
        await page.reload({waitUntil:'domcontentloaded'});
        await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:50000});
    };
    await reload();
    await expect(el('state')).toContainText('gpt-another · Ready to ask');
    expect(requests).toHaveLength(9);
    expect(requests.at(-1).grant).toBeTruthy();
    expect(requests.at(-1).question).toBeUndefined();
    await el('providerTitle').click();
    await el('disconnect').click();
    await reload();
    await el('providerTitle').click();
    await expect(el('reconnect')).toBeVisible();
    expect(requests).toHaveLength(9);
    await el('reconnect').click();
    await expect(el('state')).toContainText('gpt-another · Ready to ask');
    await el('providerTitle').click();
    await el('changeKey').click();
    await el('secret').fill('invalid');
    await el('connect').click();
    await expect(el('state')).toContainText('rejected');
    await expect(el('state')).toHaveAttribute('data-status','offline');
    await el('forget').click();
    await expect(el('savedInfo')).toContainText('removed');
    await reload();
    expect(requests).toHaveLength(11);
    expect(await page.evaluate(()=>localStorage.getItem('openbexi.learning.saved'))).toBeNull();
    await el('providerTitle').click();
    await expect(el('secret')).toBeVisible();
    await expect(el('reconnect')).toBeHidden();
});
