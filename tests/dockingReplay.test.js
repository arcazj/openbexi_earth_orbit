import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Box3, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {archiveView,autoRate,duration,phases,profile,reference,sliderAt,timeAt} from '../js/dockingMission.js';
import {replayTarget,confirmedPairs} from '../js/dockingEntry.js';
import {contactFrame} from '../js/dockingRenderer.js';
import {missionActiveAt} from '../js/lifeExtensionCatalog.js';

for(const alias of ['ASTRA3B','aStra-3B','ASTRA 3B','NORAD 36581'])assert.equal(replayTarget(alias),'36581');
for(const alias of ['mev1','MEV 1','MEV-1','44625'])assert.equal(replayTarget(alias),'44625');
for(const alias of ['MEV-2','ASTRA 3','ASTRA 3B TEST','144625'])assert.equal(replayTarget(alias),'');
assert(confirmedPairs(reference,true).length>confirmedPairs(reference,false).length);
assert(confirmedPairs(reference,false).every(r=>missionActiveAt(r,reference)));
assert(!confirmedPairs(reference,true).some(r=>r.host.key==='36581'));
assert(confirmedPairs(Date.parse('2021-01-01'),false).some(r=>r.host.key==='26824'));

const history=JSON.parse(fs.readFileSync('json/servicing/history.json'));
const book=archiveView(history);
assert(book.dates.length>=5);
for(const t of book.dates){
    const state=book.state('history',t);
    if(state.a && state.b)assert(Number.isFinite(state.range+state.closing));
    assert.equal(state.gap,undefined);
    assert.equal(state.rotation,undefined);
}
const snapshot=book.state('history',reference);
assert(Math.abs(snapshot.range-102.21)<.1);
assert.equal(book.state('live',Date.parse('2040-01-01')).a,null);
const oem=[0,60].map((delta,i)=>({kind:'OEM',id:'44625',epoch:new Date(reference+delta*1000).toISOString(),
    retrieved:new Date(reference).toISOString(),frame:'TEME',scale:'UTC',segment:'a',
    data:['',42000,180*i,0,0,3,0]}));
assert.equal(archiveView({records:history.records.concat(oem)}).state('history',reference+30000).b.p.y,90);
oem[1].segment='b';
assert.notEqual(archiveView({records:history.records.concat(oem)}).state('history',reference+30000).b.row.kind,'OEM');
assert.deepEqual([110000,35000,3000,500,21,8,0].map(autoRate),[10000,1000,100,20,5,1,.5]);
for(const [,t] of phases) {
    assert.equal(timeAt(sliderAt(t)),t);
    assert.equal(profile(t).velocity.length(),0);
    assert.deepEqual(profile(t),profile(timeAt(sliderAt(t))));
}
const last=profile(duration);
let gap=Infinity;
for(let t=0;t<=duration;t+=2){
    const p=profile(t);
    assert(p.gap<=gap+1e-7 && p.gap>=-1e-7 && Math.abs(p.rotation.length()-1)<1e-7);
    gap=p.gap;
}
assert(last.offset.length()===0 && last.error===0);
assert.equal(book.state('sim',duration).utc,reference);

async function geometryOnly(name) {
    // Retain the released vertex buffers and complete transform hierarchy.
    const glb=fs.readFileSync('obj/geo/'+name+'.glb');
    const end=20+glb.readUInt32LE(12);
    const document=JSON.parse(glb.subarray(20,end));
    document.materials=document.materials.map(m=>({name:m.name}));
    document.images=[];document.textures=[];
    const json=Buffer.from(JSON.stringify(document));
    const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)]);
    const result=Buffer.concat([glb.subarray(0,20),padded,glb.subarray(end)]);
    result.writeUInt32LE(result.length,8);
    result.writeUInt32LE(padded.length,12);
    return (await new GLTFLoader().parseAsync(result.buffer.slice(result.byteOffset,result.byteOffset+result.length),'')).scene;
}
const a=await geometryOnly('astra-3b'), b=await geometryOnly('mev');
const contact=contactFrame(a,b);
const ring=new Box3().setFromObject(a.getObjectByName('Launch_adapter_ring'));
const exit=new Box3().setFromObject(a.getObjectByName('Nozzle_exit'));
for(const time of [45990,46020,46060,46078,46080,duration,45990]){
    const p=profile(time);
    contact.set({...p,simulation:true});
    b.updateMatrixWorld(true);
    let pads=0;
    b.traverse(o=>{
        if(!o.name.startsWith('Docking_contact_pad'))return;
        const box=new Box3().setFromObject(o);
        assert(Math.abs(ring.min.z-box.max.z-p.gap)<.0001);
        const pos=box.getCenter(new Vector3());
        assert(Math.abs(Math.hypot(pos.x,pos.y)-.715)<.001);
        pads++;
    });
    assert.equal(pads,3);
    assert(new Box3().setFromObject(b.getObjectByName('Capture_probe_head')).max.z<=exit.min.z+.001);
}

const readme=fs.readFileSync('README.md','utf8');
const shots=[...readme.matchAll(/\[!\[.*?\]\((images\/[^)]+)\)\]\(([^)]+)\)/g)];
assert(shots.length>=16);
for(const [,image,url] of shots) {
    assert(fs.existsSync(image));
    assert.match(url,/^https:\/\/arcazj\.github\.io\/openbexi_earth_orbit\/(index|display_satellite)\.html\?/);
}
assert.equal(new Set(shots.map(s=>s[2])).size,shots.length);
assert(!/ASTRA[ -]?3B|MEV[ -]?1|36581|44625/i.test(readme));
console.log('Docking profiles, archive, camera inputs, contact planes and interactive gallery passed');
