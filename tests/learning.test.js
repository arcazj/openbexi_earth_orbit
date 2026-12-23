import assert from 'node:assert/strict';
import {PerspectiveCamera, Object3D} from 'three';
import {scenes} from '../js/learning/scenes.js';
import {lessonFor, levels, offlineAnswer, relevantLesson,comparisonReading} from '../js/learning/lessons.js';
import {guidedSteps,demonstration,requestedView,bodyViews} from '../js/learning/activities.js';
import {ready} from '../js/learning/sceneState.js';
import {earthBearing} from '../js/learning/earth.js';
import {publicEndpoint,sponsoredAccess,approvedEndpoint} from '../js/learning/config.js';
import {handle,answer} from '../services/learning/worker.mjs';

assert.equal(new Set(scenes.map(s=>s.id)).size,scenes.length);
assert.equal(scenes.length,36);
const destinations=[...bodyViews,...scenes];
assert.equal(requestedView('Compare the ISS and Tiangong in 3D.',destinations).id,'station-comparison');
assert.equal(relevantLesson('Explain the MEV-2 docking mechanism.',{kind:'replay'},['closest'],'Beginner').action,'closest');
assert.equal(relevantLesson('Show me how Starlink V3 generates electricity.',{kind:'catalog'},['starlink-v3'],'Beginner').action,'starlink-v3');
for(const [phrase,id] of [['show me the moon','moon'],['Could you show me the Moon in 3D?','moon'],
    ['open Mars','mars'],['focus on Starlink V3','starlink-v3'],['show the ISS','iss-orbit']]){
    assert.equal(requestedView(phrase,destinations)?.id,id);
}
for(const phrase of ['How far is the Moon?', 'show me the Moon and explain its phases','open https://example.org','show me this in 3d']){
    assert.equal(requestedView(phrase,destinations),undefined);
}
assert.match(offlineAnswer('How far away is the Moon?',{kind:'body',name:'Moon'},[],'Beginner').text,/384,400/);
assert.deepEqual(scenes.filter(s=>s.activity).map(s=>s.activity),['follow','ai','quiz','compare']);
assert.equal(publicEndpoint,approvedEndpoint(publicEndpoint));
assert(!sponsoredAccess || publicEndpoint);
for(const shot of scenes) {
    assert.match(shot.path,/^(index|display_satellite)\.html\?/);
    const steps=guidedSteps({kind:shot.kind,name:shot.title},['side','orbit','top','models','step']);
    assert.deepEqual(steps.map(step=>step.title.split(' ')[0]),levels);
    assert(steps.every(step=>step.text&&step.question));
    assert.equal(steps[2].choices.length,2);
    assert(steps[2].choices[steps[2].correct]&&steps[2].why);
    for(const level of levels) {
        const notes=lessonFor({kind:shot.kind,name:shot.title},[],level);
        assert(notes.length>=3);
        assert(notes.every(n=>n.question && n.text && !n.action));
    }
}
const shadow=lessonFor({kind:'observatory',name:'Hubble',lighting:'Penumbra'},[],'Beginner')[0];
assert.match(shadow.text,/umbra, Earth hides the entire Sun/i);
assert.match(shadow.text,/penumbra.*only part of the Sun.*direct sunlight/i);
const v3={kind:'model',name:'Starlink V3'};
assert.equal(demonstration(v3,['side','top']),'top');
assert.equal(demonstration(v3,['live','play']),undefined);
assert.equal(demonstration({kind:'pair'},['orbit','models']),'models');
assert.match(comparisonReading({distance:'450 km',heights:[419.8,403.5]}),/16\.3 km/);
assert.match(comparisonReading({distance:'Docked',trend:'Shared orbit'}),/assembly/);
assert.doesNotMatch(comparisonReading({distance:'450 km',quality:'Holding',heights:[123,456]}),/333|450/);
assert(!lessonFor({kind:'map',name:'Galileo'},[],'Beginner').some(n=>n.question.includes('astronauts')));
assert(lessonFor({...v3,motion:'reverse',rate:'-2×',rotation:true},['play'],'Beginner').some(n=>n.text.includes('-2×')));
assert(lessonFor(v3,[],'Beginner').filter(n=>n.question.includes('Starlink V3')).length>=2);
assert.equal(offlineAnswer('Show the ground track',v3,['iss-ground-track'],'Beginner').action,'iss-ground-track');
assert(!offlineAnswer('Show the ground track',v3,[],'Beginner').action);
const lesson=relevantLesson('What can the solar arrays on Starlink V3 do?',v3,['top'],'Beginner');
assert.equal(lesson.action,'top');
assert.match(lesson.text,/sunlight/i);
const eye=new PerspectiveCamera(50,1,0.1,1e4);
const earth=new Object3D();
earth.position.set(0,0,-10);
assert(earthBearing(eye,earth,1000,1).visible);
earth.position.set(10,0,0);
assert.deepEqual(earthBearing(eye,earth,1000,1),{visible:false,direction:'→',cameraDistanceKm:10000,reference:false});
earth.visible=false;
assert.equal(earthBearing(eye,earth,1,1,true).direction,'Hidden');

const origin='https://arcazj.github.io';
const env={ALLOWED_ORIGINS:origin,RATE:{limit:()=>({success:true})}};
const key='fictional-test-value';
const ask={provider:'openai',model:'gpt-example',credential:key,scene:v3,actions:['earth'],history:[],level:'Beginner',question:'Show Earth'};
function request(body,route='ask',from=origin){
    return new Request('https://example.invalid/ai/'+route,{method:'POST',headers:{Origin:from,'Content-Type':'application/json'},body:JSON.stringify(body)});
}
const content=JSON.stringify({text:'Try a new angle.',action:'earth'});
const fixtures={
    openai:['api.openai.com','gpt-example','Authorization','/v1/responses',{output:[{content:[{text:content}]}]}],
    anthropic:['api.anthropic.com','claude-example','x-api-key','/v1/messages',{content:[{text:content}]}],
    gemini:['generativelanguage.googleapis.com','gemini-example','x-goog-api-key','/v1beta/models/gemini-example:generateContent',{candidates:[{content:{parts:[{text:content}]}}]}],
    llamacpp:['127.0.0.1','qwen2.5-0.5b-instruct',null,'/v1/chat/completions',{choices:[{message:{content:'Try a new angle.'}}]}],
    ollama:['127.0.0.1','local:4b',null,'/api/chat',{message:{content}}]
};
for(const [provider,[host,model,auth,route,response]] of Object.entries(fixtures)){
    const settings={...env,loopback:!auth};
    const body={...ask,provider,model,credential:auth?key:''};
    const fetchFixture=async(url,options)=>{
        assert.equal(new URL(url).hostname,host);
        assert.equal(options.redirect,'error');
        if(auth)assert(options.headers[auth].includes(key));
        assert(!url.includes(key));
        if(options.method==='GET'){
            assert(url.endsWith(provider==='ollama'?'/tags':'/models'));
            return Response.json({models:[{name:provider==='gemini'?'models/'+model:model,supportedGenerationMethods:['generateContent']}]});
        }
        assert.equal(new URL(url).pathname,route);
        assert(!options.body.includes(key));
        assert(options.body.includes(ask.question)&&options.body.includes(v3.name));
        if(provider==='openai')assert.equal(JSON.parse(options.body).store,false);
        return Response.json(response);
    };
    const list=await handle(request(body,'models'),settings,fetchFixture);
    assert.deepEqual(await list.json(),{models:[model]});
    const res=await handle(request(body),settings,fetchFixture);
    assert.equal(res.status,200);
    assert.equal(res.headers.get('cache-control'),'no-store');
    assert.equal(res.headers.get('access-control-allow-origin'),origin);
    assert.deepEqual(await res.json(),provider==='llamacpp'?{text:'Try a new angle.',action:null}:JSON.parse(content));
}
assert.equal(answer({content:[{text:content}]},['unknown']).action,null);
assert.throws(()=>answer({},[]));
let calls=0;
const fake=async()=>{calls++;return new Response(key,{status:500});};
for(const [payload,code] of [
    [{provider:'llamacpp'},400],[{provider:'ollama'},400],[{provider:'sponsored'},401],[{credential:''},401],
    [{provider:'constructor'},400],[{model:'../../anywhere'},400],
    [{actions:['<script>']},400],[{question:'x'.repeat(40000)},400],[{history:[1,2,3,4]},400]
]){
    assert.equal((await handle(request({...ask,...payload}),env,fake)).status,code);
}
assert.equal((await handle(request(ask,'ask',origin+'.invalid'),env,fake)).status,403);
assert.equal((await handle(request(ask),{...env,RATE:{limit:()=>({success:false})}},fake)).status,429);
const sponsor={...env,SPONSOR_KEY:'sponsor-test',SPONSOR_CODE:key,SPONSOR_MODEL:'gpt-example',
    BUDGET:{prepare:()=>({bind:()=>({run:()=>({meta:{changes:0}})})})}};
const guest={...ask,provider:'sponsored'};
assert.equal((await handle(request(guest),sponsor,fake)).status,429);
assert.equal((await handle(request(guest),{...sponsor,DAILY_REQUEST_LIMIT:3},fake)).status,429);
assert.equal(calls,0);
const failure=await handle(request(ask),env,fake);
assert.equal(calls,1);
assert.equal(failure.status,502);
assert(!(await failure.text()).includes(key));
console.log('Lessons, Earth bearings, AI adapters, strict origins, secrets and budget checks passed');

const tracked=()=>[
    {norad_id:'44625',satellite_name:'MEV-1'},{norad_id:46113,satellite_name:'MEV-2'},
    {norad_id:111,satellite_name:'Test object'},{norad_id:112,satellite_name:'TEST OBJECT'}
];
for(const name of ['MEV-1','MEV 1','MEV1','MeV‑1','Mission Extension Vehicle 1','NORAD #44625','44625']){
    assert.equal(requestedView('Could you show me '+name+' in 3D?',destinations,tracked).norad,'44625');
}
assert.equal(requestedView('Show test object',destinations,tracked).ambiguous,true);
assert.equal(requestedView('Show me MEV2',destinations,tracked).norad,'46113');
assert.equal(requestedView('Show me how MEV-1 works',destinations,tracked),undefined);
assert.equal(requestedView('Show me in 3D',destinations,tracked),undefined);
assert.equal(requestedView('Show me its full orbit',destinations,tracked).command,'orbit');
assert.equal(requestedView('Accelerate time by 60 times',destinations,tracked).command,'speed');
assert.equal(requestedView('Compare MEV-1 with MEV-2',destinations,tracked).command,'pair');
assert.equal(requestedView('Show Earth behind the spacecraft',destinations,tracked).command,'earth');
const flight={name:'MEV-1',norad:'44625',kind:'tracking'};
const suggested=levels.map(level=>lessonFor(flight,['docking-replay'],level));
assert.equal(new Set(suggested.map(set=>set[0].question)).size,4);
assert(suggested.every(set=>set.length===4&&set.every(item=>item.question.includes('MEV-1')&&!item.action)));
assert.match(offlineAnswer('Explain what I am currently seeing',flight,[],'Beginner').text,/NORAD 44625/);
const astra=await handle(request({...ask,model:'gpt-6.3-astra'}),env,async(url,init)=>{
    const body=JSON.parse(init.body);
    assert.equal(body.store,false);
    assert.equal(body.reasoning.effort,'low');
    assert(body.input.includes('JSON'));
    assert(!body.text);
    return Response.json({status:'completed',output:[{type:'reasoning'},{type:'message',content:[
        {type:'output_text',text:JSON.stringify({text:'Explanation',action:'forbidden',questions:['One?','One?',null,'Two?','Three?','Four?','Five?']})}]}]});
});
assert.deepEqual(await astra.json(),{text:'Explanation',action:null,questions:['One?','Two?','Three?','Four?']});
for(const [status,payload,code] of [
    [400,{error:{param:'text.format'}},'options'],[401,{},'auth'],[403,{},'access'],
    [404,{error:{code:'model_not_found'}},'model'],[429,{},'rate'],
    [429,{error:{code:'insufficient_quota'}},'quota'],[503,{},'provider'],[504,{},'timeout'],
    [200,{status:'incomplete',incomplete_details:{reason:'max_output_tokens'},output_text:'partial'},'incomplete'],
    [200,{output:[{content:[{type:'refusal'}]}]},'declined'],[200,{output_text:'{"text":'},'empty']
]){
    const res=await handle(request(ask),env,async()=>Response.json({...payload,message:key},{status}));
    const result=await res.json();
    assert.equal(result.code,code);
    assert(!JSON.stringify(result).includes(key));
    assert(!res.ok);
}
const short=await handle(request(ask),env,async()=>Response.json({status:'incomplete',usage:{total_tokens:700}}));
assert.deepEqual(await short.json(),{code:'incomplete',usage:{tokens:700}});
console.log('Validated object aliases, expertise levels, model suggestions, error redaction and incomplete usage');

const earthState={'#statusPill':{textContent:'Ready'},'#modelEarthStatus':{textContent:'Loading orbital elements…'}};
const view={baseURI:'https://example.invalid/',querySelector:q=>earthState[q]};
const hubble=scenes.find(shot=>shot.id==='hubble');
assert.equal(ready(view,hubble),false);
earthState['#modelEarthStatus[data-orbit=unavailable]']={textContent:'TLE outside coverage'};
assert.equal(ready(view,hubble),true,'A model lesson remains usable without a position at the selected UTC');
