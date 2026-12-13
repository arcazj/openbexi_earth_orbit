import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Box3, Vector3, Quaternion } from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { unzipSync, strFromU8 } from 'three/addons/libs/fflate.module.js';
import { serviceAttachments } from '../js/lifeExtensionCatalog.js';
import { resolveSatelliteModel } from '../js/satelliteModelResolver.js';

function readGLB(id) {
    const file = resolveSatelliteModel({norad_id:String(id)}).attemptedPaths[0];
    const bytes = fs.readFileSync(file);
    const doc = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
    return { doc, nodes:name => doc.nodes.filter(n=>n.name===name) };
}
const near = (v,w) => assert(Math.abs(v-w)<1e-5, v+' differs from '+w);

for (const [id, name, span] of [[36581,'astra-3b',39.8],[44625,'mev-1',25]]) {
    const { doc, nodes } = readGLB(id);
    const filename = 'obj/exports/'+name+'.zip';
    const publication = JSON.parse(fs.readFileSync('release/static-artifact.json'));
    assert(publication.files.includes(filename));
    const archive = unzipSync(fs.readFileSync(filename));
    const material = strFromU8(archive[name+'.mtl']);
    const defs = new MTLLoader().parse(material, '').materialsInfo;
    const obj = new OBJLoader().parse(strFromU8(archive[name+'.obj']));
    const size = new Box3().setFromObject(obj).getSize(new Vector3());
    near(size.x,span);
    assert(archive['README.md'] && archive['REFERENCES.md']);
    const dimension = path => new DataView(archive[path].buffer,archive[path].byteOffset).getUint32(16);
    assert.equal(dimension('masters/'+name+'-solar-4k.png'),4096);
    const textures = material.split('\n').filter(s=>/^(?:map_\w+|norm) /.test(s)).map(s=>s.split(' ')[1]);
    assert(textures.every(path=>archive[path]?.length && /^textures\/[a-z0-9-]+\.png$/.test(path)));
    assert(textures.some(path=>dimension(path)===2048));
    assert(textures.filter(path=>path.endsWith('-normal.png')).every(path=>dimension(path)===512));
    let faces = 0;
    obj.traverse(part=>{
        if (!part.isMesh) return;
        assert(Object.hasOwn(defs,part.material.name.toLowerCase()) || Object.hasOwn(defs,part.material.name));
        faces += part.geometry.attributes.position.count/3;
    });
    let expected = 0;
    for (const node of doc.nodes.filter(n=>n.mesh!==undefined)) {
        assert(node.scale.every(v=>v>0));
        assert(node.translation.every(Number.isFinite));
        if (node.rotation) near(Math.hypot(...node.rotation),1);
        for (const p of doc.meshes[node.mesh].primitives) {
            const m=doc.materials[p.material];
            if (m.pbrMetallicRoughness.baseColorTexture) assert('TEXCOORD_0' in p.attributes);
            if (m.normalTexture) assert('TANGENT' in p.attributes);
            expected += doc.accessors[p.indices].count/3;
        }
    }
    assert.equal(faces,expected);
    assert.equal(nodes('Solar cell panel').length,10);
    assert(doc.nodes.filter(n=>n.mesh!==undefined).length<220);
    assert(doc.images.every(img=>img.bufferView!==undefined && !img.uri));
}
const astra = readGLB(36581).nodes;
const dish = astra('Main reflector');
assert.equal(astra('Deck aperture').length,1);
assert.equal(astra('Rolled reflector lip').length,4);
assert.equal(astra('Offset feed horn').length,4);
for (const side of [-1,1]) {
    const pair = dish.filter(n=>side*n.translation[1]>0);
    assert.equal(pair.length,2);
    assert(Math.abs(pair[0].translation[0]-pair[1].translation[0])>(pair[0].scale[0]+pair[1].scale[0])/2);
}
for (const [i, n] of dish.entries()) {
    const hinge=astra('Aft reflector hinge')[i];
    near(Math.abs(hinge.translation[1]),1.6);
    assert(hinge.translation[2]<n.translation[2]);
    assert(Math.abs(n.translation[1])-n.scale[1]/2>1.6);
    const normal = new Vector3(0,0,1).applyQuaternion(new Quaternion(...n.rotation));
    assert(normal.z>.95);
    const feed = astra('Offset feed horn')[i];
    const axis = new Vector3(0,0,-1).applyQuaternion(new Quaternion(...feed.rotation));
    const ray = new Vector3(...n.translation).sub(new Vector3(...feed.translation)).normalize();
    near(ray.dot(axis),1);
}
const mev=readGLB(44625).nodes;
assert.equal(mev('Visible camera baffle').length,4);
assert.equal(mev('IR camera baffle').length,4);
assert.equal(mev('Docking camera objective').length,2);
assert.equal(mev('Lidar window').length,1);
assert.equal(mev('Sensor bench').length,2);
assert.equal(mev('Thruster assembly').length,2);
const plane=mev('MEV docking plane')[0].translation[2];
for (const pairing of serviceAttachments.filter(r=>r.kind==='MEV')) {
    const ring=readGLB(pairing.host.key).nodes('Launch adapter ring')[0];
    for (const pad of mev('Docking contact pad')) {
        near(pad.translation[2]+pad.scale[2]/2,plane);
        const radius=Math.hypot(...pad.translation.slice(0,2));
        assert(radius>ring.scale[0]*.32 && radius<ring.scale[0]*.5);
    }
}
console.log('GEO apertures, optical instruments, contact planes and Wavefront imports passed.');
