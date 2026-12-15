import {json2satrec, propagate} from '../vendor/satellite.js/7.1.0/satellite.es.js';
import {freshnessStatus} from './domain/orbitalPolicy.js';
import {preparePositionTle, poseFromState} from './modelViewerEarth.js';
import {comparisonAt} from './comparisonOrbit.js';
import {ids, operatorState} from './dockingMission.js';
import {resolveApiBaseUrl} from './serverConnection.js';

const day = 86400000;
function meanElements(id, omm, orbit, source) {
    if (String(omm?.NORAD_CAT_ID) !== id || !Number.isFinite(Date.parse(omm.EPOCH)) ||
        (omm.REF_FRAME && omm.REF_FRAME !== 'TEME') || (omm.TIME_SYSTEM && omm.TIME_SYSTEM !== 'UTC') ||
        (omm.CENTER_NAME && omm.CENTER_NAME !== 'EARTH') ||
        (omm.MEAN_ELEMENT_THEORY && omm.MEAN_ELEMENT_THEORY !== 'SGP4') ||
        !(omm.MEAN_MOTION > 0 && omm.ECCENTRICITY >= 0 && omm.ECCENTRICITY < 1)) return;
    const satrec = json2satrec({...omm});
    if (satrec && !satrec.error && Number.isFinite(satrec.no)) return {satrec, orbit, epoch:omm.EPOCH, omm, source};
}

// Cache the validated inputs per comparison. Never fetch data on an animation frame.
export function addComparisonHistory(prepared, rows = [], history = []) {
    for (const [id,record] of prepared.records) {
        const inputs = record.inputs = record.elements ? [record.elements] : [];
        record.operator = [];
        const gp = rows.find(r => String(r.norad_id) === id);
        const orbit = record.elements?.orbit || record.item.orbit || gp?.orbit_class || (ids.includes(id) ? 'GEO' : 'UNKNOWN');
        try {
            const elements = meanElements(id,record.item.omm || gp?.element_set?.omm,orbit,
                record.item.archived ? 'Archived OMM' : 'GP/OMM');
            if (elements) inputs.push(elements);
        } catch { /* Ignore malformed alternatives without losing the published TLE. */ }
        for (const row of history) {
            if (row?.id !== id || row.frame !== 'TEME' || row.scale !== 'UTC') continue;
            const at = Date.parse(row.epoch);
            if (!Number.isFinite(at)) continue;
            try {
                if (row.kind === 'OEM' && Array.isArray(row.data) && row.data.length === 7 &&
                    row.data.slice(1).every(Number.isFinite) && row.segment) {
                    record.operator.push({...row,at});
                    continue;
                }
                const el = row.kind === 'OMM' ? meanElements(id,row.data,orbit,'Archived OMM') :
                    row.kind === 'TLE' ? preparePositionTle(id,{norad_id:id,orbit_class:orbit,
                        tle_line1:row.data[0],tle_line2:row.data[1]},'Archived TLE') : null;
                if (el && Math.abs(Date.parse(el.epoch)-at) < 2) inputs.push(el);
            } catch { /* Unusable archive record. */ }
        }
        record.operator.sort((a,b)=>a.at-b.at);
        inputs.sort((a,b)=>Date.parse(b.epoch)-Date.parse(a.epoch));
    }
}

export async function comparisonHistory(objects, signal) {
    if (!objects.some(item=>ids.includes(item.key))) return [];
    const base = resolveApiBaseUrl();
    const sources = [base && base+'/api/docking-history', 'json/servicing/history.json'].filter(Boolean);
    const results = await Promise.all(sources.map(async url=>{
        try {
            const response = await fetch(url,{signal,cache:'no-cache'});
            if (!response.ok) return [];
            const data = await response.json();
            if (data.schema === 1 && Array.isArray(data.records)) return data.records;
        } catch { /* The local server and the published archive are independent. */ }
        return [];
    }));
    return results.flat();
}

export function comparisonPose(record,date) {
    const id = record.item.key;
    const ms = +date;
    const obs = operatorState(record.operator,ms);
    const instant = date.toISOString();
    let future;
    const project = elements=>poseFromState(propagate(elements.satrec,date),date,id,elements.orbit);
    for (const elements of record.inputs) {
        const age = freshnessStatus(elements.epoch,elements.orbit,instant);
        if (age.status === 'FUTURE' && Math.abs(ms-Date.parse(elements.epoch)) <= age.max_age_days*day) future=elements;
        if (age.status !== 'FRESH') continue;
        if (obs) {future=elements;break;}
        try {
            const pose = project(elements);
            return {item:record.item,elements,pose,source:elements.source,
                estimated:elements.source?.startsWith('Archived '), epoch:elements.epoch};
        } catch { /* Try an independent validated set. */ }
    }
    if (obs) {
        const pose = poseFromState({position:obs.p,velocity:obs.u},date,id,'GEO');
        return {item:record.item,pose,elements:future,source:'Operator ephemeris',epoch:obs.row.epoch};
    }
    // Back-propagation is for visual playback only. Enforce the same orbit-class
    // age limit in reverse and never relax the operational freshness policy.
    if (future) return {item:record.item, elements:future, pose:project(future),
        source:'Reverse SGP4 · '+(future.source || 'TLE'),estimated:true,epoch:future.epoch};
}

// One timestamp for the pair, including while holding the last usable view.
// Held poses are for rendering only. Never report them as current measurements.
export function createComparisonPlayback(prepared) {
    let last, lockedAssemblies, searched = false;
    return function frame(date, lockSelection) {
        // Preserve assemblies already selected when locking. Earlier clients
        // from other missions must not replace a selected spacecraft.
        if (!lockSelection) lockedAssemblies = undefined;
        const options = {resolvePose:comparisonPose,lockedAssemblies};
        const outcome = comparisonAt(prepared,date,options);
        if (lockSelection && !lockedAssemblies) {
            lockedAssemblies = new Set(outcome.systems.map(system=>system.attachment).filter(Boolean));
            options.lockedAssemblies = lockedAssemblies;
        }
        if (outcome.poses) {
            last = outcome;
            const estimated = outcome.systems.some(system=>system.reference.estimated);
            return {outcome,display:outcome,quality:estimated ? 'Estimated' : 'Valid'};
        }
        if (!last && !searched) {
            searched = true;
            const dates = new Set();
            for (const item of prepared.objects) {
                const record = prepared.records.get(item.key);
                for (const set of record.inputs || []) dates.add(Date.parse(set.epoch));
                for (const row of record.operator || []) dates.add(row.at);
            }
            const epochs = [...dates].sort((a,b)=>Math.abs(a-date)-Math.abs(b-date));
            for (const time of epochs.slice(0,64)) {
                const sample = comparisonAt(prepared,new Date(time),options);
                if (sample.poses) { last = sample; break; }
            }
        }
        return {outcome,display:last ? {...last,held:true} : outcome,quality:'Unavailable'};
    };
}
