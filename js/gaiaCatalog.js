import { HIPPARCOS_PLEIADES, HIPPARCOS_REFERENCE } from '../data/stars/gaia-reference.js';
import { normalizeRaDeg } from './starSkyUtils.js';

export const GAIA_TABLE = 'gaiadr4.gaia_source';
const GALAXY_TABLE = 'gaiadr4.galaxy_candidates';
const REQUIRED = ['source_id', 'ra', 'dec', 'phot_g_mean_mag'];
const FIELD_COLUMNS = [...REQUIRED, 'parallax', 'parallax_error', 'ruwe'];
const MAX_RESPONSE = 512 * 1024;
const NAMES = new Map([
    [32349, 'Sirius'], [30438, 'Canopus'], [69673, 'Arcturus'], [91262, 'Vega'],
    [24608, 'Capella'], [24436, 'Rigel'], [37279, 'Procyon'], [27989, 'Betelgeuse'],
    [7588, 'Achernar'], [97649, 'Altair'], [21421, 'Aldebaran'], [65474, 'Spica'],
    [80763, 'Antares'], [11767, 'Polaris'], [113368, 'Fomalhaut'], [102098, 'Deneb'],
    [37826, 'Pollux'], [113357, '51 Pegasi'], [17489, 'Celaeno'], [17499, 'Electra'],
    [17531, 'Taygeta'], [17573, 'Maia'], [17579, 'Asterope'], [17608, 'Merope'],
    [17702, 'Alcyone'], [17847, 'Atlas'], [17851, 'Pleione']
]);

export const DESTINATIONS = [
    { id: 'pleiades', name: 'The Pleiades (M45)', ra: 56.75, dec: 24.12, fov: 2.4 },
    { id: 'lmc', name: 'Large Magellanic Cloud', ra: 80.894, dec: -69.756, fov: 6,
        ident: 'LMC', type: 'Galaxy', description: 'A satellite galaxy of the Milky Way in the southern sky.' },
    { id: 'm31', name: 'Andromeda Galaxy (M31)', ra: 10.685, dec: 41.269, fov: 3,
        ident: 'M 31', type: 'Galaxy', description: 'A spiral galaxy in the Local Group.' },
    { id: 'pegasi', name: '51 Pegasi system', ra: 344.36658, dec: 20.76883, fov: 2 }
];

export function referenceSources(includeDeepFields = false) {
    const rows = includeDeepFields ? HIPPARCOS_REFERENCE.concat(HIPPARCOS_PLEIADES) : HIPPARCOS_REFERENCE;
    const stars = rows.map(([hip, ra, dec, mag, parallax, error]) => ({
        key: 'hip:' + hip, name: NAMES.get(hip) || 'HIP ' + hip, ident: 'HIP ' + hip,
        named: NAMES.has(hip), ra, dec, mag, type: 'Star', catalogue: 'Hipparcos',
        distance: parallax ? 1000 / parallax : null, parallax, error
    }));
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

export function gaiaSource(row) {
    const id = row.source_id, ra = number(row.ra), dec = number(row.dec);
    if (!/^[1-9]\d{0,18}$/.test(id) || ra === null || ra < 0 || ra >= 360 || dec === null || Math.abs(dec) > 90) return null;
    const parallax = number(row.parallax), error = number(row.parallax_error), ruwe = number(row.ruwe);
    const reliable = error > 0 && parallax / error >= 10 && ruwe > 0 && ruwe <= 1.4;
    return { key: 'dr4:' + id, id, ident: 'Gaia DR4 ' + id, name: 'Gaia DR4 ' + id,
        ra, dec, mag: number(row.phot_g_mean_mag) ?? 17, parallax, error,
        distance: reliable ? 1000 / parallax : null, type: 'Gaia source', catalogue: 'Gaia DR4' };
}

// TAP CSV keeps 64-bit source identifiers exact in browsers.
export function parseTapCsv(text, limit) {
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
    if (!header?.length || header.some(key => !/^[a-z_][a-z0-9_]*$/.test(key)) ||
        rows.length > limit || rows.some(row => row.length !== header.length)) throw Error('Invalid catalogue columns or row count.');
    return rows.map(row => Object.fromEntries(header.map((key, index) => [key, row[index].trim()])));
}

async function readCsv(response, limit) {
    if (!response.ok) {
        const error = Error(response.status === 429 ? 'Archive is busy (HTTP 429).' : 'Archive request failed (HTTP ' + response.status + ').');
        error.status = response.status;
        if (response.status === 429) {
            const delay = response.headers?.get('Retry-After')?.trim() ?? '';
            const deadline = /^\d+$/.test(delay) ? Date.now() + Number(delay) * 1000
                : /[a-z]/i.test(delay) ? Date.parse(delay) : NaN;
            error.retryAt = Number.isFinite(deadline) && deadline <= 8.64e15 ? deadline : 0;
        }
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
    return parseTapCsv(text + decoder.decode(), limit);
}

export function fieldForView(ra, dec, halfDiagonal) {
    if (![ra, dec, halfDiagonal].every(Number.isFinite) || halfDiagonal > 4 || halfDiagonal <= 0) return null;
    const [radius, magnitude] = [[0.025, 21], [0.06, 21], [0.12, 20.5], [0.45, 19], [1.3, 17], [3, 15], [6, 13]]
        .find(([radius]) => radius >= halfDiagonal * 1.45);
    return { ra: normalizeRaDeg(ra), dec, radius, magnitude, halfDiagonal };
}

export function covers(field, view) {
    if (!field || !view || field.magnitude < view.magnitude) return false;
    const rad = Math.PI / 180;
    const h = Math.sin((field.dec - view.dec) * rad / 2) ** 2 +
        Math.cos(field.dec * rad) * Math.cos(view.dec * rad) * Math.sin((field.ra - view.ra) * rad / 2) ** 2;
    return 2 * Math.asin(Math.sqrt(Math.min(1, h))) / rad + view.halfDiagonal <= field.radius;
}

export const simbadLink = ident => 'https://simbad.cfa.harvard.edu/simbad/sim-id?Ident=' + encodeURIComponent(ident);
export const planetLink = name => 'https://exoplanetarchive.ipac.caltech.edu/overview/' + encodeURIComponent(name);

export function providerUrl(spec, op, params) {
    const {service, query, limit} = spec.operations[op];
    const adql = query.replace(/\{(\w+)\}/g, (_, key) => String(params[key]).replaceAll("'", "''"));
    const args = new URLSearchParams({query: adql, format: 'csv'});
    if (service !== 'nasa') Object.entries({REQUEST: 'doQuery', LANG: 'ADQL', MAXREC: limit})
        .forEach(([k, v]) => args.set(k, v));
    return spec.services[service] + '?' + args;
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

    async query(op, params, signal) {
        const url = this.apiBase
            ? this.apiBase + '/api/gaia/tap?' + new URLSearchParams({op, ...params})
            : providerUrl(this.spec, op, params);
        const timeout = AbortSignal.timeout(16000);
        const response = await this.fetch(url, { signal: AbortSignal.any([signal, timeout]), credentials: 'omit' });
        return readCsv(response, this.spec.operations[op].limit);
    }

    async discover(signal) {
        const rows = await this.query('schema', {}, signal);
        const fields = new Set(rows.filter(r => r.table_name.toLowerCase() === GAIA_TABLE)
            .map(r => r.column_name.toLowerCase()).filter(col => this.spec.columns.includes(col)));
        if (!REQUIRED.every(col => fields.has(col))) throw Error('DR4 source columns are unavailable.');
        return { fields, galaxy: rows.some(r => r.table_name.toLowerCase() === GALAXY_TABLE && r.column_name.toLowerCase() === 'source_id') };
    }

    async field(schema, cone, signal) {
        const {ra, dec, radius, magnitude} = cone;
        const columns = FIELD_COLUMNS.filter(col => schema.fields.has(col)).join(',');
        const rows = await this.query('field', {columns, ra: ra.toFixed(6), dec: dec.toFixed(6), radius, magnitude}, signal);
        return {cone, sources: rows.map(gaiaSource).filter(Boolean), capped: rows.length === this.spec.operations.field.limit};
    }

    sourceLink(id, schema) {
        const columns = schema ? [...schema.fields] : REQUIRED;
        return providerUrl(this.spec, 'source', {columns: columns.join(','), source_id: id});
    }

    async measurements(id, schema, signal) {
        if (!id || !schema) return {};
        const columns = [...schema.fields].join(',');
        const [source, galaxy] = await Promise.allSettled([
            this.query('source', {columns, source_id: id}, signal),
            schema.galaxy ? this.query('galaxy', {source_id: id}, signal) : []
        ]);
        signal.throwIfAborted();
        return {
            row: source.value?.find(row => row.source_id === id),
            galaxy: Boolean(galaxy.value?.some(row => row.source_id === id)),
            busy: [source.reason, galaxy.reason].filter(error => error?.status === 429)
                .sort((a,b) => (b.retryAt || 0) - (a.retryAt || 0))[0],
            partial: source.status === 'rejected' || galaxy.status === 'rejected'
        };
    }

    async details(source, schema, signal) {
        const [initial, identification] = await Promise.allSettled([
            this.measurements(source.id, schema, signal), this.query('identity', {identifier: source.ident}, signal)
        ]);
        signal.throwIfAborted();
        const identity = identification.value?.[0];
        const ids = (identity?.ids || '').split('|').map(id => id.trim().replace(/\s+/g, ' '));
        const dr4 = ids.find(id => /^Gaia DR4 [1-9]\d{0,18}$/.test(id));
        const host = hostKey(ids, source.ident);
        const [measurements, planets] = await Promise.allSettled([
            !source.id && dr4 ? this.measurements(dr4.slice(9), schema, signal) : initial.value,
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
