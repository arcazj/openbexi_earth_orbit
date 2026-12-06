import { HIPPARCOS_PLEIADES, HIPPARCOS_REFERENCE } from '../data/stars/gaia-reference.js';
import namedHipparcos from '../data/stars/hipparcos/names.js';
import { normalizeRaDeg } from './starSkyUtils.js';

export const GAIA_TABLE = 'gaiadr4.gaia_source';
const REQUIRED = ['source_id', 'ra', 'dec', 'phot_g_mean_mag'];
const FIELD_COLUMNS = [...REQUIRED, 'parallax', 'parallax_error', 'ruwe', 'in_galaxy_candidates'];
const MAX_RESPONSE = 512 * 1024;
const NAMES = new Map(namedHipparcos.map(([name,hip]) => [hip,name]));

export const M31 = { id:'m31', name:'Andromeda Galaxy (M31)', ra:10.685, dec:41.269, fov:4,
    ident:'M 31', type:'Galaxy', description:'A spiral galaxy in the Local Group.' };

export const DESTINATIONS = [
    { id: 'pleiades', name: 'The Pleiades (M45)', ra: 56.75, dec: 24.12, fov: 2.4 },
    { id: 'lmc', name: 'Large Magellanic Cloud', ra: 80.894, dec: -69.756, fov: 6,
        ident: 'LMC', type: 'Galaxy', description: 'A satellite galaxy of the Milky Way in the southern sky.' },
    M31,
    { id: 'pegasi', name: '51 Pegasi system', ra: 344.36658, dec: 20.76883, fov: 2 }
];

export function hipparcosSource([hip, ra, dec, mag, parallax, error]) {
    return {
        key: 'hip:' + hip, name: NAMES.get(hip) || 'HIP ' + hip, ident: 'HIP ' + hip,
        named: NAMES.has(hip), ra, dec, mag, type: 'Star', catalogue: 'Hipparcos',
        distance: parallax ? 1000 / parallax : null, parallax, error
    };
}

export function referenceSources(includeDeepFields = false) {
    const rows = includeDeepFields ? HIPPARCOS_REFERENCE.concat(HIPPARCOS_PLEIADES) : HIPPARCOS_REFERENCE;
    const byHip = new Map(rows.map(row => [row[0],row]));
    for (const [, ...row] of namedHipparcos) byHip.set(row[0],row);
    const stars = Array.from(byHip.values(),hipparcosSource);
    for (const {id, ...landmark} of DESTINATIONS.filter(item => item.ident)) {
        stars.push({ ...landmark, key: id, named: true, catalogue: 'SIMBAD landmark', mag: 4, distance: null });
    }
    return stars;
}

function number(text) {
    if (text == null || String(text).trim() === '') return null;
    const value = Number(text);
    return Number.isFinite(value) ? value : null;
}

export const releaseName = release => 'Gaia ' + release.toUpperCase();
export const requiresBackoff = error => error?.status === 429 || error?.retryAt > Date.now();

export function gaiaSource(row, release = 'dr4') {
    const id = row.source_id, ra = number(row.ra), dec = number(row.dec);
    if (!/^[1-9]\d{0,18}$/.test(id) || ra === null || ra < 0 || ra >= 360 || dec === null || Math.abs(dec) > 90) return null;
    const parallax = number(row.parallax), error = number(row.parallax_error), ruwe = number(row.ruwe);
    const reliable = error > 0 && parallax / error >= 10 && ruwe > 0 && ruwe <= 1.4;
    const candidate = /^(true|t|1)$/i.test(row.in_galaxy_candidates) || row.galaxy_candidate_id === id;
    const catalogue = releaseName(release), ident = catalogue + ' ' + id;
    return { key: release + ':' + id, release, id, ident, name: ident, catalogue,
        ra, dec, mag: number(row.phot_g_mean_mag) ?? 17, parallax, error,
        distance: reliable && !candidate ? 1000 / parallax : null, type: candidate ? 'Gaia galaxy candidate' : 'Gaia source' };
}

// TAP CSV keeps 64-bit source identifiers exact in browsers.
export function parseTapCsv(text, limit, required = []) {
    const rows = [];
    let record = [], value = '', quoted = false;
    const input = text.replace(/^\uFEFF/, '');
    if (!input.trim() || input.trimStart().startsWith('<')) throw Error('Unexpected catalogue response.');
    for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === '"') {
            if (quoted && input[i + 1] === '"') { value += '"'; i++; }
            else quoted = !quoted;
        } else if (!quoted && ch === ',') { record.push(value); value = ''; }
        else if (!quoted && (ch === '\r' || ch === '\n')) {
            if (ch === '\r' && input[i + 1] === '\n') i++;
            if (record.length || value) rows.push([...record, value]);
            record = []; value = '';
        } else value += ch;
    }
    if (quoted) throw Error('Incomplete catalogue response.');
    if (record.length || value) rows.push([...record, value]);
    const header = rows.shift()?.map(key => key.trim().toLowerCase());
    if (!header?.length || !required.every(key => header.includes(key)) || header.some(key => !/^[a-z_][a-z0-9_]*$/.test(key)) ||
        rows.length > limit || rows.some(row => row.length !== header.length)) throw Error('Invalid catalogue columns or row count.');
    return rows.map(row => Object.fromEntries(header.map((key, index) => [key, row[index].trim()])));
}

async function catalogueText(response) {
    if (!response.ok) {
        const error = Error(response.status === 429 ? 'Archive is busy (HTTP 429).' : 'Archive request failed (HTTP ' + response.status + ').');
        error.status = response.status;
        const delay = response.headers?.get('Retry-After')?.trim() ?? '';
        const deadline = /^\d+$/.test(delay) ? Date.now() + Number(delay) * 1000
            : /[a-z]/i.test(delay) ? Date.parse(delay) : NaN;
        error.retryAt = Number.isFinite(deadline) && deadline <= 8.64e15 ? deadline : 0;
        throw error;
    }
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let bytes = 0, text = '';
    try {
        for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            bytes += value.length;
            if (bytes > MAX_RESPONSE) { await reader.cancel(); throw Error('Catalogue response is too large.'); }
            text += decoder.decode(value, { stream: true });
        }
    } finally { reader.releaseLock(); }
    return text + decoder.decode();
}

export function fieldForView(ra, dec, halfDiagonal) {
    if (![ra, dec, halfDiagonal].every(Number.isFinite) || halfDiagonal > 4 || halfDiagonal <= 0) return null;
    const [radius, magnitude] = [[0.025, 21], [0.06, 21], [0.12, 20.5], [0.45, 19], [1.3, 17], [3, 15], [6, 13]]
        .find(([radius]) => radius >= halfDiagonal * 1.45);
    return { ra: normalizeRaDeg(ra), dec, radius, magnitude, halfDiagonal };
}

export function covers(field, view) {
    return field && view && field.magnitude >= view.magnitude && coversArea(field, view);
}

export function coversArea(field, view) {
    if (!field || !view) return false;
    const rad = Math.PI / 180;
    const h = Math.sin((field.dec - view.dec) * rad / 2) ** 2 +
        Math.cos(field.dec * rad) * Math.cos(view.dec * rad) * Math.sin((field.ra - view.ra) * rad / 2) ** 2;
    return 2 * Math.asin(Math.sqrt(Math.min(1, h))) / rad + view.halfDiagonal <= field.radius;
}

export const simbadLink = ident => 'https://simbad.cfa.harvard.edu/simbad/sim-id?Ident=' + encodeURIComponent(ident);
export const planetLink = name => 'https://exoplanetarchive.ipac.caltech.edu/overview/' + encodeURIComponent(name);

export function providerUrl(spec, op, params, mirror = false) {
    const {service, query, limit, orderBy} = spec.operations[op];
    const release = params.release ?? 'dr4';
    if (service === 'gaia' && !Object.hasOwn(spec.releases, release)) throw Error('Unknown Gaia release.');
    if (mirror && (release !== 'dr3' || service !== 'gaia')) throw Error('The mirror serves Gaia DR3 only.');
    const adql = query.replace(/\{(\w+)\}/g, (_, key) => {
        if (key === 'release') return spec.releases[release];
        if (key === 'source_table') return mirror ? spec.dr3Mirror.table : spec.releases[release] + '.gaia_source';
        if (key === 'source_columns') return params[key].split(',').map(col => 's.' + col).join(',');
        return String(params[key]).replaceAll("'", "''");
    });
    if (params.order && (params.order !== 'brightness' || !orderBy)) throw Error('Unsupported catalogue sort order.');
    const args = new URLSearchParams({query: params.order ? adql + ' ORDER BY ' + orderBy : adql, format: 'csv'});
    if (service !== 'nasa') Object.entries({REQUEST: 'doQuery', LANG: 'ADQL', MAXREC: limit})
        .forEach(([k, v]) => args.set(k, v));
    return (mirror ? spec.dr3Mirror.url : spec.services[service]) + '?' + args;
}

function hostKey(ids, hip) {
    if (hip?.startsWith('HIP ')) return {host_column: 'hip_name', identifier: hip};
    for (const [prefix, column] of [['HIP', 'hip_name'], ['Gaia DR3', 'gaia_dr3_id'], ['HD', 'hd_name']]) {
        const match = ids.find(id => id.startsWith(prefix + ' ') && /^\d+$/.test(id.slice(prefix.length + 1)));
        if (match) return {host_column: column, identifier: match};
    }
    return null;
}

export class GaiaArchive {
    constructor(spec, apiBase, fetchImpl = globalThis.fetch.bind(globalThis)) {
        this.spec = spec;
        this.apiBase = apiBase;
        this.fetch = fetchImpl;
    }

    async query(op, params, signal, mirror = false) {
        const url = this.apiBase
            ? this.apiBase + '/api/gaia/tap?' + new URLSearchParams(mirror ? {op, ...params, provider:'gavo'} : {op, ...params})
            : providerUrl(this.spec, op, params, mirror);
        const timeoutSeconds = mirror && op === 'field' ? (this.spec.dr3Mirror.fieldTimeoutSeconds ?? 30) : 12;
        const timeout = AbortSignal.timeout((timeoutSeconds + 4) * 1000);
        const response = await this.fetch(url, { signal: AbortSignal.any([signal, timeout]), credentials: 'omit' });
        const required = op === 'schema' ? ['table_name', 'column_name'] : op.startsWith('field') ? REQUIRED : [];
        return parseTapCsv(await catalogueText(response), this.spec.operations[op].limit, required);
    }

    async discover(signal, release = 'dr4', mirror = false) {
        const rows = await this.query('schema', {release}, signal, mirror);
        const prefix = this.spec.releases[release] + '.';
        const table = mirror ? this.spec.dr3Mirror.table : prefix + 'gaia_source';
        const fields = new Set(rows.filter(r => r.table_name.toLowerCase() === table)
            .map(r => r.column_name.toLowerCase()).filter(col => this.spec.columns.includes(col)));
        if (!REQUIRED.every(col => fields.has(col))) throw Error('Required source columns are unavailable.');
        return { release, mirror, fields, galaxy: !mirror && rows.some(r => r.table_name.toLowerCase() === prefix + 'galaxy_candidates' && r.column_name.toLowerCase() === 'source_id') };
    }

    async field(schema, cone, signal) {
        const {ra, dec, radius, magnitude} = cone;
        const columns = FIELD_COLUMNS.filter(col => schema.fields.has(col)).join(',');
        const join = schema.galaxy && !schema.fields.has('in_galaxy_candidates');
        const {release} = schema;
        const tryVizierFirst = schema.mirror && this.preferVizier;
        if (tryVizierFirst) {
            try { return await this.vizierBrightField(schema,cone,signal); }
            catch (error) {
                if (signal.aborted || requiresBackoff(error)) throw error;
                this.preferVizier = false;
            }
        }
        const params = {release, ra: ra.toFixed(6), dec: dec.toFixed(6), radius, magnitude};
        const brightestFirst = Boolean(this.spec.operations.field.orderBy) && (!schema.mirror || radius <= this.spec.dr3Mirror.maxSortedRadius);
        if (brightestFirst) params.order = 'brightness';
        let rows;
        if (join) {
            try {
                rows = await this.query('fieldWithGalaxies', {...params, source_columns:columns}, signal);
            } catch (error) {
                if (signal.aborted || requiresBackoff(error)) throw error;
            }
        }
        const classified = Boolean(rows) || schema.fields.has('in_galaxy_candidates');
        if (!rows) {
            try { rows = await this.query('field', {...params, columns}, signal, schema.mirror); }
            catch (error) {
                if (!schema.mirror || tryVizierFirst || signal.aborted || requiresBackoff(error) ||
                    !(error.status===500 || error.status===504 || error.name==='TimeoutError')) throw error;
                return this.vizierBrightField(schema,cone,signal);
            }
        }
        const sources = rows.map(row => gaiaSource(row, release)).filter(Boolean);
        if (rows.length && !sources.length) throw Error('The archive returned invalid source positions.');
        return {release, mirror:schema.mirror, schema, cone, classified, sources, brightestFirst, capped: rows.length === this.spec.operations.field.limit};
    }

    async vizierBrightField(schema, cone, signal) {
        // Large sorted queries can time out in crowded fields. Request a bounded bright-star sample.
        const radius = Math.min(cone.radius,Math.max(.005,cone.halfDiagonal*1.1));
        const magnitude = Math.min(cone.magnitude,Math.max(10,Math.round(11-5*Math.log10(radius))));
        const columns = ['Source','RA_ICRS','DE_ICRS','Gmag','Plx','e_Plx','RUWE'];
        const query = new URLSearchParams({'-source':'I/355/gaiadr3','-out':columns.join(','),'-out.max':'400',
            '-c':cone.ra.toFixed(6)+' '+cone.dec.toFixed(6),'-c.rd':radius.toFixed(6),Gmag:'<='+magnitude});
        const response = await this.fetch('https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?'+query,
            {signal:AbortSignal.any([signal,AbortSignal.timeout(35000)]),credentials:'omit'});
        const lines = (await catalogueText(response)).split(/\r?\n/);
        const header = lines.findIndex(l=>l.trim()===columns.join('\t'));
        if (header<0 || !lines[header+2]?.startsWith('---') || lines.some(l=>/^#(?:ERROR|INFO\s+Error)/i.test(l))) {
            throw Error('Invalid VizieR field response.');
        }
        const records = lines.slice(header+3).filter(l=>l.trim() && !l.startsWith('#'));
        if (records.length>400) throw Error('VizieR field exceeds the row limit.');
        const sources = records.map(line=>{
            const cells = line.split('\t').map(v=>v.trim());
            if (cells.length!==columns.length) throw Error('Incomplete VizieR record.');
            return gaiaSource(Object.fromEntries(FIELD_COLUMNS.slice(0,7).map((col,i)=>[col,cells[i]])),'dr3');
        });
        if (sources.some(s=>!s)) throw Error('Invalid VizieR source position.');
        this.preferVizier = true;
        return {schema,release:'dr3',mirror:true,provider:'VizieR',cone:{...cone,radius,magnitude},
            requestedMagnitude:cone.magnitude,sources,classified:false,brightestFirst:false,capped:sources.length===400};
    }

    sourceLink(id, schema, release = schema?.release) {
        const columns = schema ? [...schema.fields] : REQUIRED;
        return providerUrl(this.spec, 'source', {release, columns:columns.join(','), source_id:id}, schema?.mirror);
    }

    async measurements(id, schema, signal) {
        if (!id || !schema) return {};
        const columns = [...schema.fields].join(','), params = {release: schema.release, source_id: id};
        const [source, galaxy] = await Promise.allSettled([
            this.query('source', {columns, ...params}, signal, schema.mirror),
            schema.galaxy && !schema.fields.has('in_galaxy_candidates') ? this.query('galaxy', params, signal) : []
        ]);
        signal.throwIfAborted();
        return {
            release: schema.release, row: source.value?.find(row => row.source_id === id),
            galaxy: Boolean(galaxy.value?.some(row => row.source_id === id)),
            busy: [source.reason, galaxy.reason].filter(requiresBackoff)
                .sort((a,b) => (b.retryAt || 0) - (a.retryAt || 0))[0],
            partial: source.status === 'rejected' || galaxy.status === 'rejected'
        };
    }

    async details(source, schema, signal) {
        if (source.release && schema?.release !== source.release) schema = null;
        const [initial, identification] = await Promise.allSettled([
            this.measurements(source.id, schema, signal), this.query('identity', {identifier: source.ident}, signal)
        ]);
        signal.throwIfAborted();
        const identity = identification.value?.[0];
        const ids = (identity?.ids || '').split('|').map(id => id.trim().replace(/\s+/g, ' '));
        const prefix = schema && releaseName(schema.release) + ' ';
        const match = prefix && ids.find(id => id.startsWith(prefix) && /^[1-9]\d{0,18}$/.test(id.slice(prefix.length)));
        const host = hostKey(ids, source.ident);
        const [measurements, planets] = await Promise.allSettled([
            !source.id && match ? this.measurements(match.slice(prefix.length), schema, signal) : initial.value,
            host ? this.query('planets', host, signal) : []
        ]);
        signal.throwIfAborted();
        return {
            ...measurements.value, identity, planets: planets.value || [],
            properName: ids.find(id => id.startsWith('NAME '))?.slice(5),
            partial: Boolean(measurements.value?.partial) ||
                [initial, identification, measurements, planets].some(job => job.status === 'rejected')
        };
    }
}
