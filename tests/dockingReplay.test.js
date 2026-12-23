import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Box3, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {archiveView,autoRate,duration,phases,profile,reference,sliderAt,timeAt} from '../js/dockingMission.js';
import {replayTarget,confirmedPairs} from '../js/dockingEntry.js';
import {contactFrame} from '../js/dockingRenderer.js';
import {missionActiveAt} from '../js/lifeExtensionCatalog.js';
import {APP_VERSION} from '../js/releaseVersion.js';

for(const alias of ['Intelsat 10-02','IS 1002','IS-10-02','NORAD 28358'])assert.equal(replayTarget(alias),'28358');
for(const alias of ['mev2','MEV 2','MEV-2','46113'])assert.equal(replayTarget(alias),'46113');
for(const alias of ['MEV-1','36581','IS-1002 TEST','146113'])assert.equal(replayTarget(alias),'');
const at=Date.parse('2021-04-12T17:34:00Z');
assert.equal(reference,at);
const pair=confirmedPairs(at,false).find(r=>r.host.key==='28358');
assert.equal(pair.vehicle.key,'46113');
assert(!missionActiveAt(pair,at-1));
assert(confirmedPairs(at,false).every(r=>missionActiveAt(r,at)));
assert(confirmedPairs(Date.parse('2026-12-20'),true).length>confirmedPairs(Date.parse('2026-12-20'),false).length);

const history=JSON.parse(fs.readFileSync('json/servicing/history.json'));
const book=archiveView(history);
assert.deepEqual([...new Set(history.records.map(r=>r.id))].sort(),['28358','46113']);
assert(book.dates.length>=2);
const empty=archiveView({records:[]});
assert.deepEqual(empty.state('sim',duration),book.state('sim',duration));
assert.equal(book.state('history',at).a,null);
assert.equal(book.state('live',Date.parse('2040-01-01')).a,null);
const latest=book.state('history',book.dates.at(-1));
assert(latest.attached && latest.a && latest.b);
assert.equal(latest.a.row.kind,'OMM');
assert.equal(latest.offset.length(),0);
for(const ms of book.dates){
    const {a,b}=book.state('history',ms);
    for(const item of [a,b])if(item)assert(item.row.at<=ms && item.row.published<=ms);
}
const oem=[0,60].map((delta,i)=>({kind:'OEM',id:'46113',epoch:new Date(reference+delta*1000).toISOString(),
    retrieved:new Date(reference).toISOString(),frame:'TEME',scale:'UTC',segment:'a',
    data:['',42000,180*i,0,0,3,0]}));
assert.equal(archiveView({records:oem}).state('history',reference+30000).b.p.y,90);
oem[1].segment='b';
assert.equal(archiveView({records:oem}).state('history',reference+30000).b,null);

assert.deepEqual([35000,800,100,6,1,.48].map(autoRate),[1000,200,60,20,5,1]);
for(const [,t] of phases) {
    assert(Math.abs(timeAt(sliderAt(t))-t)<1e-7);
    assert.equal(profile(t).velocity.length(),0);
    assert.deepEqual(profile(t),profile(timeAt(sliderAt(t))));
    const state=book.state('sim',t);
    assert.equal(state.utc,reference+(t-duration)*1000);
    assert(Math.abs(state.longitude+1)<1e-6 && Math.abs(state.altitude-35786)<1);
    assert(Math.abs(state.sun.length()-1)<1e-10);
    assert(state.a.p.clone().normalize().dot(new Vector3(0,0,1).applyQuaternion(state.axes))<-.999999);
}
const end=book.state('sim',duration);
// April 12 solar declination is about 9 deg north. At the nominal slot
// shortly before 18 UTC the Sun is low above the western horizon.
const degrees=x=>Math.asin(x)*180/Math.PI;
assert(Math.abs(degrees(end.sun.z)-9)<.5);
assert(Math.abs(degrees(end.sun.dot(end.a.p.clone().normalize()))-7.6)<1);
assert(end.sun.clone().applyQuaternion(end.axes.clone().invert()).y<-.9);
let gap=Infinity;
for(let t=0;t<=duration;t+=2){
    const p=profile(t);
    assert(p.gap<=gap+1e-7 && p.gap>=-1e-7 && Math.abs(p.rotation.length()-1)<1e-7);
    assert(Math.abs(p.offset.length()-p.gap)<1e-7);
    assert(p.offset.clone().applyQuaternion(p.rotation.clone().invert()).distanceTo(new Vector3(0,0,-p.gap))<1e-7);
    if(t>0&&t<duration){
        const diff=profile(t+.05).offset.sub(profile(t-.05).offset).multiplyScalar(10);
        assert(diff.distanceTo(p.velocity)<1e-5);
    }
    gap=p.gap;
}
assert(end.offset.length()===0 && end.error===0);
assert.equal(profile(10760).deployment,0);
assert.equal(profile(10775).deployment,1);
assert.equal(profile(10775).gap,profile(10760).gap);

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
const a=await geometryOnly('intelsat-10-02'), b=await geometryOnly('mev-2');
const contact=contactFrame(a,b);
const ring=new Box3().setFromObject(a.getObjectByName('Launch_adapter_ring'));
const exit=new Box3().setFromObject(a.getObjectByName('Nozzle_exit_lip'));
const throat=new Box3().setFromObject(a.getObjectByName('Throat_shadow'));
let capturedTip;
for(const time of [10680,10740,10760,10767,10775,10786,10795,duration,10680]){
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
    const head=new Box3().setFromObject(b.getObjectByName('Capture_probe_head'));
    if(time<=10760)assert(head.max.z<exit.min.z);
    if(time>=10775){
        assert(head.max.z>exit.max.z && head.max.z<throat.min.z);
        capturedTip??=head.max.z;
        assert(Math.abs(capturedTip-head.max.z)<1e-6,'latched probe stays fixed during draw-in');
    }
}

const readme=fs.readFileSync('README.md','utf8');
const shots=[...readme.matchAll(/\[!\[.*?\]\((images\/[^)]+)\)\]\(([^)]+)\)/g)];
const gallery=`images/v${APP_VERSION}/thumbs/`;
const manifest=JSON.parse(fs.readFileSync('release/static-artifact.json','utf8'));
const thumbnails=manifest.files.filter(path=>path.startsWith(gallery));
const previousScenes=fs.readdirSync('images/v2.7.4/thumbs').filter(file=>file.endsWith('.jpg'));
assert.equal(previousScenes.length,24);
for(const file of previousScenes) {
    assert(thumbnails.includes(gallery+file), 'Missing v2.7.4 scene in the current gallery: '+file);
}
assert.deepEqual(shots.map(shot=>shot[1]).sort(),thumbnails.sort(),
    'The README shows each packaged screenshot for the current release exactly once');
for(const [,image,url] of shots) {
    assert(fs.existsSync(image));
    const fullSize=image.replace('/thumbs/','/');
    assert(manifest.files.includes(fullSize), 'Missing packaged screenshot: '+fullSize);
    assert(readme.includes(']('+fullSize+')'), 'Missing full-size link: '+fullSize);
    assert.match(url,/^https:\/\/arcazj\.github\.io\/openbexi_earth_orbit\/(index|display_satellite)\.html\?/);
}
assert.equal(new Set(shots.map(s=>s[2])).size,shots.length);
assert(!/ASTRA[ -]?3B|MEV[ -]?1|36581|44625/i.test(readme));
console.log('Docking profiles, archive, camera inputs, contact planes and interactive gallery passed');
