import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {configure,verifyEndpoint} from '../scripts/activate-learning.mjs';
import {approvedEndpoint} from '../js/learning/config.js';
import {handle} from '../services/learning/worker.mjs';
import {sponsorLimits} from '../services/learning/budget.mjs';

const endpoint='https://example.workers.dev/ai';
const origin='https://arcazj.github.io';
const env={ALLOWED_ORIGINS:origin,RATE:{limit:()=>({success:true})}};
let calls=0;
const client=settings=>async(url,init)=>{
    assert.equal(init.redirect,'error');
    assert.equal(init.credentials,'omit');
    return handle(new Request(url,init),settings,async()=>{calls++;throw Error('unexpected provider');});
};
for(const address of [
    'http://example.com/ai','https://example.com:8443/ai','https://127.0.0.1/ai',
    'https://local.localhost/ai','https://example.com/ai?secret','https://example.com/ai#test',
    'https://user:pass@example.com/ai','https://example.com/other','https://example.com/ai/'
])assert.equal(approvedEndpoint(address),'');
const source=readFileSync(new URL('../js/learning/config.js',import.meta.url),'utf8');
const enabled=configure(source,endpoint,true);
assert(enabled.includes("publicEndpoint = '"+endpoint+"'")&&enabled.includes('sponsoredAccess = true'));
assert(configure(enabled,'',false).includes("publicEndpoint = ''"));
assert.throws(()=>configure(source,'',true));
assert.throws(()=>configure(source,'http://host/ai',false));
const info=await verifyEndpoint(endpoint,false,client(env));
assert.deepEqual(info,{service:'openbexi-learning',version:1,outputLimit:768,sponsored:false});
for(const settings of [{AI_DISABLED:'1'},{MAX_OUTPUT_TOKENS:'1101'},{RATE:null},
    {ALLOWED_ORIGINS:'https://wrong.invalid'},{ALLOWED_ORIGINS:origin+',https://unapproved.invalid'}]){
    await assert.rejects(verifyEndpoint(endpoint,false,client({...env,...settings})));
}
await assert.rejects(verifyEndpoint(endpoint,true,client(env)));
assert.equal(calls,0,'public activation cannot send a completion or API key');

let debits=0;
const sponsor={...env,SPONSOR_CODE:'test-code',SPONSOR_KEY:'test-only-key',SPONSOR_MODEL:'gpt-pinned',
    MAX_OUTPUT_TOKENS:'256',DAILY_REQUEST_LIMIT:'2',MONTHLY_REQUEST_LIMIT:'5',
    SPONSOR_REQUEST_CENTS:'3',DAILY_BUDGET_CENTS:'7',MONTHLY_BUDGET_CENTS:'19',
    BUDGET:{prepare:()=>({bind:(...params)=>{
        assert.deepEqual(params,[3,5,16,2,7]);
        return {run:()=>({success:true,meta:{changes:++debits<=1?1:0}})};
    }})}};
const readiness=await verifyEndpoint(endpoint,true,client(sponsor));
assert.deepEqual(readiness,{...info,sponsored:true,outputLimit:256});
const input={provider:'sponsored',credential:'test-code',model:'other-model',actions:[],question:'Why?',scene:{name:'ISS'},history:[]};
const submit=(settings=sponsor,overrides={},route='ask')=>handle(new Request(endpoint+'/'+route,{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({...input,...overrides})
}),settings,async(url,init)=>{
    calls++;
    assert.equal(debits,1,'reserve before sending');
    assert.equal(url,'https://api.openai.com/v1/responses');
    assert.equal(init.headers.Authorization,'Bearer test-only-key');
    const payload=JSON.parse(init.body);
    assert.equal(payload.model,'gpt-pinned');
    assert.equal(payload.max_output_tokens,256);
    assert(!init.body.includes('test-code'));
    return new Response('private upstream details',{status:500});
});
for(const key of ['DAILY_REQUEST_LIMIT','MONTHLY_REQUEST_LIMIT','SPONSOR_REQUEST_CENTS','DAILY_BUDGET_CENTS','MONTHLY_BUDGET_CENTS']){
    for(const bad of [undefined,'0','-1','1.5','NaN']){
        const settings={...sponsor,[key]:bad};
        assert.equal(sponsorLimits(settings),null);
        assert.equal((await submit(settings)).status,429);
    }
}
assert.equal((await submit({...sponsor,DAILY_BUDGET_CENTS:'2'})).status,429);
assert.equal((await submit({...sponsor,MONTHLY_BUDGET_CENTS:'2'})).status,429);
assert.equal((await submit(sponsor,{credential:'wrong'})).status,401);
assert.equal((await submit(sponsor,{scene:{name:'界'.repeat(5600)}})).status,413);
assert.equal((await submit({...sponsor,AI_DISABLED:'1'})).status,503);
assert.equal((await submit({...sponsor,BUDGET:{prepare(){throw Error('database unavailable');}}})).status,502);
assert.deepEqual(await (await submit(sponsor,{},'models')).json(),{models:['gpt-pinned']});
assert.equal(debits,0);
assert.equal(calls,0);
const failed=await submit();
assert.equal(failed.status,502);
assert.deepEqual(await failed.json(),{code:'provider'});
assert.equal((await submit()).status,429);
assert.equal(calls,1,'failed attempts consume their reservation');
console.log('Public AI activation, provider isolation and sponsored limits passed');

const sealedEnv={...env,AI_VAULT_KEY:btoa('test fixture'.padEnd(32,'0')),
    AI_PRICES_USD_PER_MILLION:JSON.stringify({'openai/gpt-test':{input:2,cached:1,output:4}})};
const fixture='dummy-test-provider-key';
let providerCalls=0;
const check=(data,settings=sealedEnv,route='models',site=origin)=>handle(new Request(endpoint+'/'+route,{
    method:'POST',headers:{Origin:site,'Content-Type':'application/json'},
    body:JSON.stringify({...input,provider:'openai',model:'gpt-test',credential:'',...data})
}),settings,async (url,init)=>{
    providerCalls++;
    assert.equal(init.headers.Authorization,'Bearer '+fixture);
    if(url.endsWith('/models'))return Response.json({data:[{id:'gpt-test'}]});
    return Response.json({output:[{content:[{text:'hello'}]}],
        usage:{input_tokens:10,input_tokens_details:{cached_tokens:2},output_tokens:3}});
});
const issued=await (await check({remember:true,credential:fixture})).json();
assert(issued.grant&&!JSON.stringify(issued).includes(fixture));
const restored={grant:issued.grant};
assert.deepEqual(await (await check(restored)).json(),{models:['gpt-test']});
assert.deepEqual((await (await check(restored,sealedEnv,'ask')).json()).usage,{tokens:13,usd:0.00003});
assert.equal((await check({...restored,provider:'anthropic'})).status,401);
assert.equal((await check(restored,{...sealedEnv,ALLOWED_ORIGINS:'https://other.example'},'models','https://other.example')).status,401);
assert.equal((await check(restored,{...sealedEnv,AI_VAULT_KEY:btoa('x'.repeat(32))})).status,401);
assert.equal(providerCalls,3);
assert.deepEqual(await (await check({credential:fixture,remember:true},env)).json(),{models:['gpt-test']});
console.log('Validated saved connection, scope, rotation, session-only fallback and response usage');
