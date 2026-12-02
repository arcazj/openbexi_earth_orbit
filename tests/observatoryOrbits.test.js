import assert from 'node:assert/strict';
import fs from 'node:fs';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {unzipSync, strFromU8} from 'three/addons/libs/fflate.module.js';
import {PerspectiveCamera, Vector3} from 'three';
import {ObservatoryCloseView} from '../js/observatoryCloseView.js';
import {assetFor, covers, designation, frameAt, position, rotatingPosition} from '../js/observatoryData.js';

const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const root='data/ephemeris/observatories/';
const {telescopes,comets}=read(root+'catalog.json');
const windows=read(root+'windows.json');
const models=new Map(read('json/display_satellite_models.json').models.map(m=>[m.id,m]));
const normDifference=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
assert.equal(telescopes.length,15);
assert.deepEqual(comets.map(c=>c.id),['1P','2P','67P','C/1995 O1']);
assert.equal(designation(' c/2023   a3 '),'C/2023 A3');
assert.equal(designation('12p'),'12P');
assert.equal(designation('Halley'),'');
assert.equal(designation('12P;CAP'),'');

// Import each Wavefront package independently of the GLB loader. Compare actual
// triangle counts after applying glTF mesh instancing to the scene nodes.
for (const mission of telescopes) {
    const model=models.get(assetFor(mission)), bytes=fs.readFileSync('obj/'+model.files.glb);
    const gltf=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    const zip=unzipSync(fs.readFileSync('obj/'+model.files.wavefront));
    const object=strFromU8(zip[mission.id+'.obj']);
    const materials=strFromU8(zip[mission.id+'.mtl']);
    const definitions=new MTLLoader().parse(materials,'').materialsInfo;
    assert(object.includes('mtllib '+mission.id+'.mtl'));
    for (const line of materials.split('\n').filter(l=>/^(?:map_\w+|norm) /.test(l))) {
        assert(zip[line.split(' ').at(-1)]?.length,mission.id+' '+line);
    }
    const imported=new OBJLoader().parse(object);
    let triangles=0;
    imported.traverse(mesh=>{
        if (!mesh.isMesh) return;
        triangles+=mesh.geometry.getAttribute('position').count/3;
        for (const material of [mesh.material].flat()) assert(definitions[material.name],material.name);
    });
    const expected=gltf.nodes.filter(n=>n.mesh!==undefined).flatMap(n=>gltf.meshes[n.mesh].primitives)
        .reduce((sum,p)=>sum+gltf.accessors[p.indices].count/3,0);
    assert.equal(triangles,expected,mission.name);
    assert(triangles>100 && strFromU8(zip['model-notes.txt']).includes('https:'),mission.id);
    if (mission.scienceEnd) assert(windows[mission.id].some(w=>Math.abs(w.at-Date.parse(mission.missionDate)/1000)<86400));
}
for (const item of [...telescopes,...comets]) {
    assert(windows[item.id]?.length,item.id);
    for (const entry of windows[item.id]) {
        const track=read(root+'windows/'+entry.file);
        assert.equal(track.id,item.id);
        assert.equal(frameAt(item,entry.at),track.frame);
        if (track.tle) continue;
        assert.equal(track.object.length,(entry.end-entry.start)/track.step+1);
        assert(track.object.length<=241);
        assert.equal(covers(track,entry.end+1),false);
        assert.equal(position(track,'object',entry.start-1),null);
        assert.deepEqual(position(track,'object',entry.end),track.object.at(-1));
        const point=position(track,'object',Date.parse(track.check.utc)/1000).slice(0,3);
        const error=normDifference(point,track.check.positionKm);
        assert(Math.abs(error-track.check.interpolationDifferenceKm)<.00001,item.id);
        if (track.frame==='l2') assert.equal(track.earth.length,track.l2.length);
    }
}
const gaia=telescopes.find(m=>m.id==='gaia');
assert.equal(frameAt(gaia,Date.parse('2025-03-27T23:59:59Z')/1000),'l2');
assert.equal(frameAt(gaia,Date.parse('2025-03-28T00:00:00Z')/1000),'sun');
assert.deepEqual(rotatingPosition([1,8,3],[0,4,0,-1,0,0],[0,5,0]),[3,-1,3]);
// The far-field camera sees the same sightline as the metre-scale model pass,
// including a 20-metre observer displacement at a heliocentric distance of 35 AU.
const closeView=new ObservatoryCloseView(()=>{});
const localCamera=new PerspectiveCamera(42,1,.01,1000);
localCamera.position.set(0,0,20);
localCamera.lookAt(0,0,0);
const auKm=149597870.7;
const observer=closeView.orbitCamera(localCamera,new Vector3(35,0,0),auKm,1000);
assert.equal(observer.position.x,35);
assert(Math.abs(observer.position.z*auKm*1000-20)<1e-10);
assert(observer.quaternion.angleTo(localCamera.quaternion)<1e-10);
console.log('Verified 15 independently imported OBJ packages and every bundled observatory and comet trajectory');
