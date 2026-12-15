import {orbitalState, ids} from './dockingMission.js';

const day=86400000, dec13=Date.UTC(2026,11,13);
const eastern=dec13+5*3600000; // New York was on EST on these dates.
const cutOff=eastern+2*day;
export const periods={
    ny: ['Dec 13–14 · New York',eastern,cutOff],
    utc: ['Dec 13–14 · UTC',dec13,dec13+2*day],
    earlier: ['Dec 12 · UTC context',dec13-day,dec13]
};

// Check both bounds and every one-minute local minimum. Refine only bracketed
// passes. A gap cannot qualify as an observed or estimated close encounter.
export function closestPass(start,end,separation) {
    if (!Number.isFinite(start+end) || end<=start || end-start>3*day) return null;
    let best;
    function value(utc) {
        const km=separation(utc);
        if (!Number.isFinite(km) || km<0) return NaN;
        if (!best || km<best.km) best={utc,km,edge:utc===start?'start':utc===end?'end':null};
        return km;
    }
    let a=start, left=value(a), b=Math.min(end,start+60000), mid=value(b);
    if (!Number.isFinite(left+mid)) return null;
    while (b<end) {
        const c=Math.min(b+60000,end),right=value(c);
        if (!Number.isFinite(right)) return null;
        if (mid<=left && mid<=right && (mid<left || mid<right)) {
            let lo=a,hi=c;
            while (hi-lo>200) {
                const part=Math.floor((hi-lo)/3);
                const x=value(lo+part), y=value(hi-part);
                if(!Number.isFinite(x+y))return null;
                if (x<y) hi-=part;
                else lo+=part;
            }
        }
        a=b;left=mid;b=c;mid=right;
    }
    return best;
}

// Retrospective calculation, distinct from the catalog as known on each date.
// Use one pair of elements for the whole pass so an element update cannot
// create a spurious minimum. Use native GP before its rounded TLE equivalent.
export function approachWindow(rows,key='ny') {
    const period=periods[key];
    if (!period || !Array.isArray(period)) return null;
    const records=rows.filter(r=>['OMM','TLE'].includes(r.kind) && ids.includes(r.id) &&
        r.published<=cutOff && Number.isFinite(r.at));
    const start=period[1],end=Math.min(period[2],Math.max(...records.map(r=>r.published)));
    if (end<=start) return null;
    const choices=ids.map(id=>records.filter(r=>r.id===id &&
        Math.max(Math.abs(start-r.at),Math.abs(end-r.at))<=3*day)
        .sort((a,b)=>Math.abs(a.at-b.at)<2 && a.kind!==b.kind ? (a.kind==='OMM'?-1:1) :
            Math.abs(a.at-eastern)-Math.abs(b.at-eastern))
        .filter((row,i,list)=>row.kind!=='TLE' || !list.some(r=>r.kind==='OMM' && Math.abs(r.at-row.at)<2)));
    const pair=choices.map(list=>list[0]);
    if (!pair.every(Boolean)) return null;
    function closest(x,y) {
        return closestPass(start,end,ms=>{
            const a=orbitalState(x,ms), b=orbitalState(y,ms);
            return a && b ? a.p.distanceTo(b.p) : NaN;
        });
    }
    const minimum=closest(...pair);
    if(!minimum)return null;
    // A small sensitivity check, not a confidence interval. Keep the same
    // servicer solution and change only the client's fitted orbit.
    const trials=[minimum,...choices[0].slice(1,6).map(r=>closest(r,pair[1])).filter(Boolean)];
    const distances=trials.map(r=>r.km);
    const spread=trials.length<2?'':trials.length+' client orbits give minima of '+
        Math.min(...distances).toFixed(1)+'–'+Math.max(...distances).toFixed(1)+' km. ';
    return {key,start,end,pair,minimum,spread,duration:(end-start)/1000,
        closest:(minimum.utc-start)/1000};
}

export function rangeControls(container,arc,change,seek) {
    const selector=document.createElement('select');
    selector.setAttribute('aria-label','Replay date range');
    for(const [key,[title]] of Object.entries(periods)) selector.add(new Option(title,key));
    selector.value=arc?.key || 'ny';
    selector.onchange=()=>change(selector.value);
    container.append(selector);
    if(!arc)return;
    const {minimum}=arc;
    const button=document.createElement('button');
    button.dataset.closest='';
    const minute=new Date(minimum.utc).toISOString().slice(5,16).replace('T',' ');
    const label=minimum.edge?'Min at '+minimum.edge:'Closest';
    button.textContent=label+' · '+minute+' UTC · ≈ '+minimum.km.toFixed(1)+' km';
    button.title='Jump to the estimated minimum centre separation within the selected range';
    button.onclick=()=>seek(arc.closest);
    container.append(button);
}
