import {json2satrec, twoline2satrec, propagate, gstime, eciToGeodetic} from '../vendor/satellite.js/7.1.0/satellite.es.js';
import {Euler, Quaternion, Vector3, Matrix4} from 'three';

export const version = '1';
export const ids = ['36581', '44625'];
export const reference = Date.parse('2026-12-13T20:09:17.219Z');
export const tick = .05;
const D = Math.PI / 180;
const v = (x,y,z) => new Vector3(x,y,z);

// An illustrative controlled trajectory in client axes. Each row gives elapsed
// seconds, interface gap (m), transverse offsets (m) and an attitude error (deg).
// Durations are scenario parameters. The observation archive never uses them.
export const phases = [
    ['Drift',       0,120000, 9000, -35000,  6,-4, 23],
    ['Rendezvous',36000,10000, 900, -2300,  -2, 3, 10],
    ['Approach',  43200, 1000,  12,  -100,   1,-2,  5],
    ['Inspect',   45200,  100,  -3,     4, -.8, 1,  2],
    ['Hold',      45800,   15,   0,     0,  .2,.3, .6],
    ['Align',     45860,   15,   0,     0,  .2,.3, .6],
    ['Final',     45990,    2,   0,     0,   0, 0,  0],
    ['Capture',   46080,    0,   0,     0,   0, 0,  0],
    ['Connected', 46086,    0,   0,     0,   0, 0,  0]
];
export const duration = phases.at(-1)[1];
const attitudes = phases.map(([, , , , ,x,y,z]) => new Quaternion().setFromEuler(new Euler(x*D,y*D,z*D)));
export const clamp = (a,min,max) => Math.min(max,Math.max(a,min));
export const phaseAt = t => Math.max(0,phases.findLastIndex(p=>p[1]<=t));
export function profile(time) {
    // Evaluate the fixed-step trajectory directly. Seeking and reversing do
    // not accumulate integration error. Quintics match zero velocity and
    // acceleration at each hold, including the final mechanical contact.
    const t = clamp(Math.round(time / tick) * tick, 0, duration);
    const index = phaseAt(t), a = phases[index], b = phases[index+1] || a;
    const span = b[1]-a[1] || 1, u = (t-a[1])/span;
    const k = u*u*u*(10+u*(-15+6*u)), dk = 30*u*u*(1-u)*(1-u)/span;
    const pos = p => v(p[3],p[4],-p[2]);
    const offset = pos(a).lerp(pos(b),k), velocity = pos(b).sub(pos(a)).multiplyScalar(dk);
    const rotation = attitudes[index].clone().slerp(attitudes[index+1] || attitudes[index],k);
    const angles = new Euler().setFromQuaternion(rotation).toArray().slice(0,3).map(x=>x/D);
    const error = Math.acos(clamp(v(0,0,1).applyQuaternion(rotation).z,-1,1))/D;
    return {index,phase:a[0],offset,velocity,rotation,angles,error,gap:-offset.z,closing:velocity.z};
}
export function autoRate(gap) {
    return gap>100000?10000:gap>10000?1000:gap>1000?100:gap>100?20:gap>10?5:gap>0?1:.5;
}

// Equal track lengths per phase keep the last two metres easy to scrub.
export function sliderAt(t) {
    const i=phaseAt(t), a=phases[i][1], b=phases[i+1]?.[1] ?? a+1;
    return (i+clamp((t-a)/(b-a),0,1))/(phases.length-1);
}
export function timeAt(fraction) {
    const x=clamp(fraction,0,1)*(phases.length-1), i=Math.floor(x);
    return phases[i][1]+(x-i)*((phases[i+1]?.[1] ?? duration)-phases[i][1]);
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
    const base=latest(sets[0],reference,reference);
    if(!base || !orbitalState(base,reference)) throw Error('Reference orbit missing from this archive.');
    function state(mode,time,pair) {
        const simulation=mode==='sim', utc=simulation ? reference+(time-duration)*1000 : time;
        const [a,b]=simulation ? [orbitalState(base,utc)] :
            mode==='approach' ? (pair||[]).map(row=>orbitalState(row,utc)) : sets.map(set=>
            operatorState(set.filter(r=>r.kind==='OEM'),utc) || orbitalState(latest(set,utc,utc),utc));
        const sun=sunDirection(utc);
        const result={utc,simulation,a,b,sun,gmst:gstime(new Date(utc))};
        if (!a) return result;
        const geo=eciToGeodetic(a.p,result.gmst), axes=earthFrame(a.p,a.u);
        Object.assign(result,{axes,altitude:geo.height,longitude:geo.longitude/D});
        if (simulation) return Object.assign(result,profile(time));
        if (!b) return result;
        const delta=b.p.clone().sub(a.p), velocity=b.u.clone().sub(a.u);
        const offset=delta.clone().applyQuaternion(axes.clone().invert()).multiplyScalar(1000);
        return Object.assign(result,{offset,range:delta.length(),closing:-velocity.dot(delta.normalize())*1000});
    }
    return {state,dates,rows,revision:archive.revision,base};
}
