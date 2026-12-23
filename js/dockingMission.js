import {json2satrec, twoline2satrec, propagate, gstime, eciToGeodetic} from '../vendor/satellite.js/7.1.0/satellite.es.js';
import {Quaternion, Vector3, Matrix4} from 'three';
import {serviceAttachments, missionActiveAt} from './lifeExtensionCatalog.js';
import {duration, profile} from './dockingApproach.js';
export * from './dockingApproach.js';

export const version='2';
export const mission=serviceAttachments.find(m=>m.host.key==='28358'&&m.vehicle.key==='46113');
export const ids=[mission.host.key,mission.vehicle.key];
export const reference=Date.parse(mission.docked);
const D=Math.PI/180;
const v=(x,y,z)=>new Vector3(x,y,z);

// Nominal 359° E slot, circular and equatorial. No modern orbital elements
// are extrapolated to the rendezvous. Sidereal rotation places Greenwich in ECI.
const slot={kind:'GEO',sha256:'IS1002-slot',source:'Nominal GEO · 1° W'};
function geostationary(ms){
    const theta=gstime(new Date(ms))-D;
    const p=v(Math.cos(theta),Math.sin(theta),0).multiplyScalar(42164.17);
    const u=v(-p.y,p.x,0).multiplyScalar(2*Math.PI/86164.09);
    return {p,u,row:slot};
}

export function sunDirection(ms) {
    // Approximate apparent solar longitude and obliquity, J2000 days.
    const n=ms/86400000-10957.5, g=(357.528+.9856003*n)*D;
    const lon=(280.46+.9856474*n+1.915*Math.sin(g)+.020*Math.sin(2*g))*D;
    const e=(23.439-.0000004*n)*D;
    return v(Math.cos(lon),Math.cos(e)*Math.sin(lon),Math.sin(e)*Math.sin(lon));
}

function earthFrame(position, velocity) {
    const z=position.clone().normalize().negate();
    const x=position.clone().cross(velocity).normalize();
    const y=z.clone().cross(x).normalize();
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z));
}

const cache=new WeakMap();
export function orbitalState(row, ms) {
    if (!row) return null;
    if (row===slot) return geostationary(ms);
    try {
        let rec=cache.get(row);
        if (!rec) {
            rec=row.kind==='TLE'?twoline2satrec(...row.data):json2satrec({...row.data});
            cache.set(row,rec);
        }
        const state=propagate(rec,new Date(ms));
        const p=state.position, u=state.velocity;
        if (!p || !u || !Number.isFinite(p.x+p.y+p.z+u.x+u.y+u.z)) return null;
        return {p:v(p.x,p.y,p.z),u:v(u.x,u.y,u.z),row};
    } catch { return null; }
}

export function operatorState(rows,ms) {
    const a=rows.findLast(r=>r.at<=ms), b=rows.find(r=>r.at>=ms);
    if (!a || !b || b.at-a.at>900000 || a.segment!==b.segment) return null;
    const position=r=>v(...r.data.slice(1,4)), velocity=r=>v(...r.data.slice(4));
    if (a.at===b.at) return {p:position(a),u:velocity(a),row:a};
    // Cubic Hermite in TEME with supplied km and km/s. No extrapolation.
    const h=(b.at-a.at)/1000, t=(ms-a.at)/1000/h;
    const p=position(a).lerp(position(b), t*t*(3-2*t))
        .addScaledVector(velocity(a),h*t*(1-t)**2).addScaledVector(velocity(b),h*t*t*(t-1));
    const u=position(b).sub(position(a)).multiplyScalar(6*t*(1-t)/h)
        .addScaledVector(velocity(a),1-4*t+3*t*t).addScaledVector(velocity(b),3*t*t-2*t);
    return {p,u,row:a};
}

export function archiveView(archive) {
    const rows=archive.records.map(row=>{
        const dates=[row.retrieved,...(row.captures||[]).map(c=>c.at)].map(Date.parse).filter(Number.isFinite);
        return {...row,at:Date.parse(row.epoch),dates,published:Math.min(...dates)};
    })
        .filter(row=>ids.includes(row.id) && Number.isFinite(row.at+row.published) &&
            row.frame==='TEME' && row.scale==='UTC').sort((a,b)=>a.at-b.at||a.published-b.published);
    const sets=ids.map(id=>rows.filter(r=>r.id===id));
    const dates=[...new Set(rows.flatMap(r=>r.kind==='OEM'?[r.at]:r.dates))].sort((a,b)=>a-b);
    const latest=(set,ms,limit)=> {
        const source=set.filter(r=>r.published<=limit && r.at<=ms);
        const gp=source.findLast(r=>r.kind==='OMM'), tle=source.findLast(r=>r.kind==='TLE');
        // Prefer GP precision for the same fit, but allow a newer native TLE.
        const row=gp && (!tle || gp.at>=tle.at-1) ? gp : tle;
        return row && ms-row.at<=14*86400000 ? row : null;
    };
    function state(mode,time) {
        const simulation=mode==='sim';
        const utc=simulation?reference+(time-duration)*1000:time;
        const [a,b]=simulation?[geostationary(utc)]:sets.map(set=>
            operatorState(set.filter(r=>r.kind==='OEM'),utc) || orbitalState(latest(set,utc,utc),utc));
        const result={utc,simulation,a,b,sun:sunDirection(utc),gmst:gstime(new Date(utc))};
        if (!a) return result;
        const geo=eciToGeodetic(a.p,result.gmst);
        Object.assign(result,{axes:earthFrame(a.p,a.u),altitude:geo.height,longitude:geo.longitude/D});
        if(simulation)return Object.assign(result,profile(time));
        // A catalog may assign both IDs the same fitted orbit. The confirmed
        // attachment determines their local pose, never subtraction of two fits.
        if(missionActiveAt(mission,utc)){
            Object.assign(result,profile(duration),{attached:true});
        }
        return result;
    }
    return {state,dates,rows,revision:archive.revision};
}
