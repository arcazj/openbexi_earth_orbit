import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group, Vector3} from 'three';
import {spacecraftLight, sunlightFraction} from '../js/spacecraftLighting.js';
import {ObservatoryCloseView} from '../js/observatoryCloseView.js';
import {position} from '../js/observatoryData.js';
import {sunECI} from '../js/drawDayNight.js';

const au = 149597870.7;
const sun = new Vector3(au,0,0);
const noon = spacecraftLight(sun, new Vector3(-6800,0,0));
assert.equal(noon.fraction,1);
assert(noon.bounce > .8);
const midnight = spacecraftLight(sun, new Vector3(6800,0,0));
assert.equal(midnight.fraction,0);
assert.equal(midnight.bounce,0);
assert.equal(sunlightFraction(.01,.005,0),.75);
assert.equal(sunlightFraction(.01,.1,.11),1);
assert.equal(sunlightFraction(.01,.1,.09),0);
assert.equal(spacecraftLight(sun,new Vector3(au*2,0,0)).fraction,1);
const track = JSON.parse(readFileSync('data/ephemeris/observatories/windows/hubble-2026-12-02.json'));
const fractions = [];
for (let i=-6; i<=6; i++) {
    const time=Date.parse('2026-12-02T00:23:58Z')/1000+i;
    const earth = new Vector3(...position(track,'object',time)).negate();
    const star = sunECI(time/86400+2440587.5).multiplyScalar(au).add(earth);
    fractions.push(spacecraftLight(star,earth).fraction);
}
assert.equal(fractions[0],0);
assert(Math.abs(fractions[6]-.5)<.02);
assert.equal(fractions.at(-1),1);
assert(fractions.every((f,i)=>!i || f>=fractions[i-1]));

const close = new ObservatoryCloseView(()=>{});
close.select({id:'hubble',kind:'telescope'});
close.lighting = {update(){}};
close.north = new Vector3(0,1,0);
close.lightState = noon;
close.wings = new Group();
const pointing = (x,y,z) => new Vector3(x,y,z).applyQuaternion(close.body.quaternion);
for (const angle of [60,90,110,150]) {
    close.sunAngle = angle;
    close.applyLight();
    assert(Math.abs(pointing(0,0,1).angleTo(noon.sun)-angle*Math.PI/180)<1e-8);
    const panel = new Vector3(0,-1,0).applyQuaternion(close.wings.quaternion).applyQuaternion(close.body.quaternion);
    assert(panel.distanceTo(noon.sun)<1e-8);
}

close.lighting = null;
close.select({id:'webb',kind:'telescope'});
close.lighting = {update(){}};
close.lightState = noon;
for (const angle of [85,90,120,135]) {
    close.sunAngle = angle;
    close.applyLight();
    assert(Math.abs(pointing(0,-1,0).angleTo(noon.sun)-angle*Math.PI/180)<1e-8);
    assert(pointing(0,0,-1).dot(noon.sun)>.7, 'warm side faces the Sun');
}

const {telescopes}=JSON.parse(readFileSync('data/ephemeris/observatories/catalog.json'));
for (const item of telescopes) {
    const {id}=item;
    const bytes=readFileSync('obj/'+(item.model || 'telescopes/'+id+'.glb'));
    const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    const material=doc.materials.find(m=>m.name==='Observatory silver blanket' || m.name.endsWith('observatory insulation'));
    const pbr=material.pbrMetallicRoughness;
    assert(material.normalTexture && material.occlusionTexture && pbr.metallicRoughnessTexture);
    const image=doc.images[doc.textures[pbr.baseColorTexture.index].source];
    const offset=28+bytes.readUInt32LE(12)+doc.bufferViews[image.bufferView].byteOffset;
    assert.equal(bytes.readUInt32BE(offset+16),4096);
    assert(doc.nodes.some(n=>n.extras?.detail));
    assert(doc.materials.some(m=>m.extensions?.KHR_materials_clearcoat));
    assert(doc.nodes.some(n=>n.extras?.inspectionView),id);
    assert(doc.nodes.filter(n=>n.mesh!==undefined).length < 125,id+' draw calls');
    const hinged=doc.nodes.filter(n=>Number.isFinite(n.extras?.arrayPivotZ));
    assert.equal(hinged.length>0,['hubble','chandra','xmm-newton','fermi'].includes(id),id);
    if (id==='hubble') {
        assert.equal(doc.nodes.filter(n=>n.name==='High gain antenna').length,2);
        assert(doc.nodes.some(n=>n.name==='Photovoltaic strings' && Number.isFinite(n.extras?.arrayPivotZ)));
    } else if (id==='webb') {
        assert.equal(doc.nodes.filter(n=>n.name==='Primary mirror segment').length,18);
        const shields=doc.nodes.filter(n=>n.name.startsWith('Sunshield membrane'));
        assert.equal(shields.length,10);
        for (const node of shields) {
            const m=doc.meshes[node.mesh].primitives[0].material;
            assert.equal(doc.materials[m].name,/ [12] lower$/.test(node.name)?'Sunshield silicon coating':'Observatory silver blanket');
        }
    } else {
        assert.deepEqual(doc.extras.observatory,{id,frame:item.frame});
        close.lighting=null;
        close.select({...item,kind:'telescope'});
        assert(close.solarModel && close.instrumentView);
        close.lighting={update(){}};
        close.lightState=noon;
        if (hinged.length) close.wings=new Group();
        for (const angle of [close.minAngle,close.sunAngle,close.maxAngle]) {
            close.sunAngle=angle;
            close.applyLight();
            const axis=pointing(0,0,id==='xmm-newton'?-1:1);
            assert(Math.abs(axis.angleTo(noon.sun)-angle*Math.PI/180)<1e-7,id);
            if (close.wings) {
                const panel=new Vector3(0,-1,0).applyQuaternion(close.wings.quaternion).applyQuaternion(close.body.quaternion);
                assert(panel.distanceTo(noon.sun)<1e-8,id);
            }
        }
    }
}
close.lighting=null;
close.select({kind:'comet',id:'1P'});
assert(!close.solarModel && !close.instrumentView);
console.log('Verified telescope materials, Sun tracking, Earthshine and eclipse transitions');
