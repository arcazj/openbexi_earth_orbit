import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group, Vector3} from 'three';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {MTLLoader} from 'three/addons/loaders/MTLLoader.js';
import {unzipSync, strFromU8} from 'three/addons/libs/fflate.module.js';
import {resolveSatelliteModel} from '../js/satelliteModelResolver.js';
import {mountSolarWings,trackSolarWings} from '../js/spacecraftLighting.js';
import {leoSunlight} from '../js/leoLighting.js';
import {sunECI} from '../js/drawDayNight.js';

const registry=JSON.parse(readFileSync('json/satellites/leo.json'));
const manifest=JSON.parse(readFileSync('json/display_satellite_models.json')).models;
const models=new Map(manifest.map(m=>[m.id,m]));
const types=new Map();
function series(a,b) {return Array.from({length:b-a+1},(_,i)=>a+i);}
// Explicit identities from the October–December 2026 SATCAT groups. The
// Yaogan group has a gap at 101156. Do not fill launch slots by guessing.
const batches={
    'guowang':[...series(100973,100981),...series(101185,101193),...series(101320,101328),...series(101416,101424)],
    'xiguang-4':[101142], 'yaogan-50':[101149,101520],
    'yaogan-small':[...series(101151,101155),101157,...series(101283,101285),...series(101514,101516),...series(101637,101642)],
    'qianfan-17':series(101264,101281), 'tanluozhe-1a':[101330], 'tanluozhe-1b':series(101331,101333),
    'shijian-24':[101415], 'shenzhou':[101512], 'tiangang-01':series(101551,101553),
    'haidian-1':[101557], 'gaofen-7':[101644]
};
assert.equal(Object.values(batches).flat().length,86);
for(const [key,numbers] of Object.entries(batches)) {
    for(const norad_id of numbers) {
        const {assetId}=resolveSatelliteModel({norad_id});
        assert.equal(registry[assetId].appearance.exterior,key,String(norad_id));
    }
}
for(const norad_id of [...series(101060,101069),...series(101291,101294),...series(101522,101525)]) {
    assert.equal(resolveSatelliteModel({norad_id}).assetId,'leo/leo-reference.glb');
}
assert.equal(resolveSatelliteModel({norad_id:60379}).assetId,'qianfan');
for(const [asset,row] of Object.entries(registry)) {
    if(row.design!=='china-leo') continue;
    const {exterior:key}=row.appearance;
    const {glb,wavefront}=models.get(asset).files;
    assert.equal(wavefront,'exports/china-'+key+'.zip');
    if(types.has(key)) {
        assert.equal(glb,types.get(key));
        continue;
    }
    types.set(key,glb);
    const bytes=readFileSync('obj/'+glb);
    assert(bytes.length<5_000_000,key);
    const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    assert.equal(doc.extras.leoExterior,key);
    assert.equal(doc.extras.toScale,false);
    assert(doc.extras.visualReferences.length && doc.extras.dimensionNote);
    assert(doc.nodes.some(n=>n.extras?.inspectionView));
    assert(doc.materials.some(m=>m.normalTexture && m.pbrMetallicRoughness.metallicRoughnessTexture));
    assert(doc.materials.some(m=>m.extensions?.KHR_materials_clearcoat));
    const moving=doc.nodes.filter(n=>Number.isFinite(n.extras?.arrayPivotZ));
    assert.equal(moving.length>0,key!=='tanluozhe-1b');
    assert(moving.every(n=>new Set(['Solar strings','Array rails','Array harness','Array substrate','Wing hinge',
        'Triangular root cells','Triangular support','Root brace','Folding hinge','Yoke brace']).has(n.name)));
    const zip=unzipSync(readFileSync('obj/'+wavefront));
    const file='china-'+key;
    const mtl=strFromU8(zip[file+'.mtl']);
    const defs=new MTLLoader().parse(mtl,'').materialsInfo;
    for(const line of mtl.split('\n').filter(l=>/^(?:map_\w+|norm) /.test(l))) assert(zip[line.split(' ').at(-1)]?.length,key);
    const obj=new OBJLoader().parse(strFromU8(zip[file+'.obj']));
    let triangles=0;
    obj.traverse(n=>{
        if(!n.isMesh)return;
        for(const m of [n.material].flat()) assert(defs[m.name],m.name);
        triangles+=n.geometry.attributes.position.count/3;
    });
    const count=doc.nodes.filter(n=>n.mesh!==undefined).reduce((s,n)=>
        s+doc.accessors[doc.meshes[n.mesh].primitives[0].indices].count/3,0);
    assert.equal(triangles,count,key);
    assert(strFromU8(zip['model-notes.txt']).includes('https:'));
}
assert.equal(types.size,12);

// A single-axis drive aligns the cell normal with the Sun's projection
// perpendicular to the spar, including a rolled or Earth-pointing parent.
const body=new Group(),part=new Group(),fixed=new Group();
part.position.set(2,0,-.5);
part.userData.arrayPivotZ=-.5;
body.add(part,fixed);
body.rotation.set(.55,.31,1.82);
const wing=mountSolarWings(body);
assert.equal(part.position.z,0);
assert.equal(fixed.parent,body);
const sun=new Vector3(.42,.24,-1).normalize();
trackSolarWings(wing,sun);
const normal=new Vector3(0,-1,0).applyQuaternion(wing.quaternion).applyQuaternion(body.quaternion);
const spar=new Vector3(1,0,0).applyQuaternion(body.quaternion);
assert(normal.distanceTo(sun.clone().projectOnPlane(spar).normalize())<1e-9);
const date=new Date('2026-12-15T00:00:00Z');
const eci=sunECI(date.getTime()/86400000+2440587.5);
const radial=new Vector3(eci.x,eci.z,-eci.y).multiplyScalar(6900000);
assert.equal(leoSunlight(radial,date).fraction,1);
assert.equal(leoSunlight(radial.negate(),date).fraction,0);
console.log('Verified 86 recent payloads, 12 LEO models and OBJ exports, solar wings and eclipse geometry.');
