import {resolveApiBaseUrl} from './serverConnection.js';

const root = new URL('../data/ephemeris/observatories/', import.meta.url);
const catalogueUrl = new URL('catalog.json',root);
const indexUrl = new URL('windows.json',root);
const days = 86400;
const cometPattern = /^(?:[1-9]\d{0,4}[PDI](?:-[A-Z]{1,2})?|[CPDXI]\/(?:1\d{3}|20\d{2}) [A-HJ-Y][1-9]\d{0,2}(?:-[A-Z]{1,2})?)$/;
let library;
const cached = new Map();
export const designation = value => {
    const text = value.trim().toUpperCase().replace(/[–−]/g,'-').replace(/\s+/g,' ');
    return cometPattern.test(text) ? text : '';
};
export const day = seconds => new Date(seconds*1000).toISOString().slice(0,10);
export const assetFor = item => item.model || 'telescopes/'+item.id+'.glb';
export const cometSource = id => 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr='+encodeURIComponent(id);
export const timeUrl = (page, params) => {
    const url = new URL(page, document.baseURI);
    for (const [key,value] of Object.entries(params)) url.searchParams.set(key,value);
    const base = new URL(location.href).searchParams.get('apiBase');
    if (base) url.searchParams.set('apiBase',base);
    return url;
};
async function json(url, signal) {
    const response = await fetch(url,{signal});
    if (!response.ok) {
        let reason;
        try { reason = (await response.json()).error; } catch { /* Static hosts can return an HTML error. */ }
        throw Error(reason || 'Catalogue request failed (HTTP '+response.status+').');
    }
    return response.json();
}
export function catalog() {
    library ??= Promise.all([json(catalogueUrl),json(indexUrl)]).then(([data,index])=>{
        for (const item of data.telescopes) item.kind='telescope';
        for (const item of data.comets) item.kind='comet';
        return {...data,index};
    }).catch(e=>{library=null;throw e;});
    return library;
}
async function remote(params, signal) {
    const base = resolveApiBaseUrl();
    if (!base) throw Error('Connect an OpenBEXI data server to request additional JPL coverage.');
    const timeout = AbortSignal.timeout(60000);
    return json(base+'/api/observatory/orbit?'+new URLSearchParams(params),signal ? AbortSignal.any([signal,timeout]) : timeout);
}
export async function findComet(value,signal) {
    const id=designation(value);
    if (!id) throw Error('Enter an exact comet designation, such as 12P or C/2023 A3.');
    const data=await catalog();
    const known=data.comets.find(c=>c.id===id);
    if (known) return known;
    const found=await remote({designation:id},signal);
    if (found.id!==id || typeof found.name!=='string') throw Error('The catalogue returned a different identity.');
    const result={id,name:found.name,kind:'comet'};
    if (!data.comets.some(c=>c.id===id)) data.comets.push(result);
    return result;
}
export function frameAt(item, seconds) {
    const ms=seconds*1000;
    if (!item.l2) return item.frame || 'sun';
    return ms>=Date.parse(item.l2[0]) && (!item.l2[1] || ms<Date.parse(item.l2[1])) ? 'l2' : 'sun';
}
export function covers(track,sec) {
    return track && sec>=track.start && sec<=(track.end ?? track.start+(track.object.length-1)*track.step);
}
export function hasOrbitCoverage(item, index, seconds) {
    const frame = frameAt(item, seconds);
    if ((index[item.id] || []).some(window => window.frame === frame && covers(window, seconds))) return true;
    for (const track of cached.values()) {
        if (track.id === item.id && track.frame === frame && covers(track, seconds)) return true;
    }
    return false;
}
function remember(key, track) {
    cached.set(key,track);
    if (cached.size>24) cached.delete(cached.keys().next().value);
    return track;
}
async function sgpRecord(item,tle,sec) {
    const sgp = await import('../vendor/satellite.js/7.1.0/satellite.es.js');
    const rec = sgp.twoline2satrec(...tle);
    const period = 2*Math.PI/rec.no*60;
    const epoch = (rec.jdsatepoch-2440587.5)*days;
    if (!Number.isFinite(period) || Math.abs(sec-epoch)>3*days) throw Error('Outside the orbital-element coverage.');
    const start=Math.max(epoch-3*days,sec-period*.65);
    const stop=Math.min(epoch+3*days,sec+period*.65);
    const step=(stop-start)/130;
    const object=[];
    for (let i=0;i<=130;i++) {
        const state = sgp.propagate(rec,new Date((start+i*step)*1000));
        if (!state?.position || !state.velocity) throw Error('Satellite propagation unavailable.');
        object.push([state.position.x,state.position.y,state.position.z,state.velocity.x,state.velocity.y,state.velocity.z]);
    }
    return {id:item.id,frame:'earth',plane:'TEME',start,step,object,epoch,source:'SGP4 · element epoch '+day(epoch)};
}
async function publishedElements(item,sec) {
    const {loadPublishedTles}=await import('./publishedTleCatalog.js');
    const published=await loadPublishedTles();
    const record=published.records.get(String(item.norad));
    if (!record?.tle_line1 || !record.tle_line2) throw Error('No published elements cover this date.');
    const track=await sgpRecord(item,[record.tle_line1,record.tle_line2],sec);
    track.source+=' · '+published.source;
    return track;
}
export async function loadOrbit(item, sec, signal) {
    const frame=frameAt(item,sec);
    if ((item.launch && sec*1000<Date.parse(item.launch)) || (item.ended && sec*1000>=Date.parse(item.ended)))
        throw Error('Outside the spacecraft flight dates.');
    for (const track of cached.values()) if (track.id===item.id && track.frame===frame && covers(track,sec)) return track;
    const {index} = await catalog();
    const entry=(index[item.id]||[]).find(e=>e.frame===frame && e.start<=sec && e.end>=sec);
    let track;
    if (entry) {
        track=await json(new URL('windows/'+entry.file,root),signal);
        if (track.tle) {
            const generated=await sgpRecord(item,track.tle,sec);
            generated.source+=' · '+(item.id==='hipparcos' ? 'Kelso / McDowell archive' : 'CelesTrak');
            track=generated;
        }
    } else if (frame==='earth' && item.norad && !item.target) {
        track=await publishedElements(item,sec);
    } else {
        try {
            track=await remote({id:item.id,at:new Date(Math.floor(sec)*1000).toISOString().replace('.000','')},signal);
        } catch(error) {
            if (signal?.aborted || frame!=='earth' || !item.norad) throw error;
            track=await publishedElements(item,sec).catch(()=>{throw error;});
        }
    }
    signal?.throwIfAborted();
    if (track.id!==item.id || track.frame!==frame || !covers(track,sec)) throw Error('Outside the returned orbit coverage.');
    return remember(item.id+'/'+track.start,track);
}
export function position(track,body,sec) {
    const rows=track[body];
    if (!rows || !covers(track,sec)) return null;
    const offset=(sec-track.start)/track.step;
    const i=Math.min(rows.length-2,Math.floor(offset)), u=offset-i;
    const a=rows[i], b=rows[i+1], u2=u*u, u3=u2*u;
    const xyz=[0,1,2].map(j=>(2*u3-3*u2+1)*a[j]+(u3-2*u2+u)*track.step*a[j+3]+
        (-2*u3+3*u2)*b[j]+(u3-u2)*track.step*b[j+3]);
    const velocity=[0,1,2].map(j=>(6*u2-6*u)*(a[j]-b[j])/track.step+
        (3*u2-4*u+1)*a[j+3]+(3*u2-2*u)*b[j+3]);
    return xyz.concat(velocity);
}
const dot=(a,b)=>a.reduce((n,v,j)=>n+v*b[j],0);
const unit=a=>a.map(v=>v/Math.hypot(...a));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function rotatingPosition(object, earth, l2) {
    const x=unit(earth.slice(0,3)), z=unit(cross(x,earth.slice(3))), y=cross(z,x);
    const relative=object.slice(0,3).map((v,i)=>v-l2[i]);
    return [dot(relative,x),dot(relative,y),dot(relative,z)];
}
