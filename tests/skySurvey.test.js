import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import catalogue from '../data/stars/sky-destinations.js';
import { destinationPreview, skyFaces } from '../js/skySurvey.js';
import { andromedaTiles, atlasTiles, fixedFields, pinwheelField } from '../js/savedSkyFields.mjs';
import { SavedGaiaCatalogue } from '../js/savedGaiaCatalogue.mjs';
import { coversArea } from '../js/gaiaCatalog.js';

const objects = Object.values(catalogue).flat();
assert.equal(new Set(objects.map(o=>o.id)).size,100);
assert.deepEqual(Object.values(catalogue).map(group=>group.length),[30,25,25,15,5]);
const previews = objects.map(destinationPreview).filter(Boolean);
assert.equal(new Set(previews.map(p=>p.file)).size,97);
for (const p of [...skyFaces,...previews,...andromedaTiles,pinwheelField]) {
    assert.ok(existsSync(new URL('../textures/'+p.file,import.meta.url)),p.file);
}

// Every sky direction intersects at least one of the six finite image planes, including exact seams.
const rad = Math.PI/180;
function coversRay(p, ray) {
    const z = ray.dot(p.direction);
    return z>0 && Math.abs(ray.dot(p.west))<=p.halfX*z+1e-12 && Math.abs(ray.dot(p.north))<=p.halfY*z+1e-12;
}
for (let dec=-90;dec<=90;dec+=5) {
    for (let ra=0;ra<360;ra+=5) {
        const ray = new Vector3(Math.cos(dec*rad)*Math.cos(ra*rad),Math.sin(dec*rad),-Math.cos(dec*rad)*Math.sin(ra*rad));
        assert.ok(skyFaces.some(p => coversRay(p,ray)),`Missing sky at RA ${ra}, Dec ${dec}`);
        assert.ok(atlasTiles.some(p => coversRay(p,ray)),`Missing offline detail at RA ${ra}, Dec ${dec}`);
    }
}
// Under the default FITS TAN convention, row zero of both polar images faces RA 0.
for (const cap of skyFaces.filter(p=>Math.abs(p.dec)===90)) assert.ok(cap.north.x>.99999);

// Sweep through plate edges and corners in every direction out to nine degrees from M31.
const centre = andromedaTiles[0];
for (let angle=0;angle<360;angle+=2) {
    for (let radius=0;radius<=9;radius+=.125) {
        const r = Math.tan(radius*rad);
        const ray = centre.direction.clone().addScaledVector(centre.west,r*Math.cos(angle*rad))
            .addScaledVector(centre.north,r*Math.sin(angle*rad));
        assert.ok(andromedaTiles.some(p=>p.scale===centre.scale && coversRay(p,ray)),`M31 gap at ${angle}°, ${radius}°`);
    }
}
const fields = JSON.parse(readFileSync(new URL('../data/standalone/gaia-dr3-fields.json',import.meta.url)));
assert.deepEqual(fields.filter(f=>!f.radius).map(f=>[f.ra,f.dec]),fixedFields.map(f=>[f.ra,f.dec]));
assert.deepEqual(fields.filter(f=>f.radius).map(f=>[f.ra,f.dec,f.radius]),
    [...andromedaTiles.map(p=>[p.ra,p.dec,5.2]),[pinwheelField.ra,pinwheelField.dec,2.6]]);
for (const field of fields) {
    if (field.radius) assert.ok(field.rows.length>0 && field.rows.length<6000);
    else assert.ok(field.rows.length<=900);
    assert.equal(new Set(field.rows.map(row=>row[0])).size,field.rows.length);
    for (const [id,ra,dec,mag] of field.rows) {
        assert.match(id,/^[1-9]\d{0,18}$/);
        assert.ok(Number.isFinite(mag) && mag<=(field.magnitude ?? (field.radius ? 11 : 19)));
        const radius = field.radius ?? (mag>14 ? .045 : .45);
        assert.ok(coversArea({...field,radius:radius+.000001},{ra,dec,halfDiagonal:0}));
    }
}
const sourceId='6049528723541981825', base=[];
const row=[sourceId,.003,0,18,-.8,.2,1];
const nearSeam=new SavedGaiaCatalogue([{ra:359.99,dec:0,rows:[row]},{ra:0,dec:0,rows:[row]}]);
assert.equal(nearSeam.sources({ra:359.99,dec:0,halfDiagonal:1},base),base);
assert.deepEqual(nearSeam.sources({ra:359.99,dec:0,halfDiagonal:.02},base).map(s=>s.id),[sourceId]);
assert.equal(nearSeam.sources({ra:175,dec:67,halfDiagonal:.02},base),base);
// This broad viewport crosses two Andromeda plates. HIP 1575 has a Gaia DR3 measurement in their overlap.
const west = new SavedGaiaCatalogue(fields).sources({ra:5.173,dec:40.7,halfDiagonal:4.3},base);
assert.equal(west.filter(s=>s.id==='380406288496169728').length,1);
