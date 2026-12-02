import {
    isHistoricalTrackedRecord,
    isTrackedRecordPropagatable,
    trackedObjectType
} from './trackedObjectCatalog.js';
import { satelliteSearchText } from './satelliteSearchUtils.js';
import { spaceStation } from './spaceStations.js';
import { json2satrec, twoline2satrec, propagate } from '../vendor/satellite.js/7.1.0/satellite.es.js';

export const TRACKED_RESULT_MODE = Object.freeze({
    ALL: 'ALL',
    POSITIONED: 'POSITIONED',
    UNAVAILABLE: 'UNAVAILABLE'
});

export const TRACKED_RESULT_SORT = Object.freeze({
    NAME: 'name',
    NORAD: 'norad',
    TYPE: 'type',
    OWNER: 'owner',
    ORBIT: 'orbit',
    RCS: 'rcs',
    AVAILABILITY: 'availability'
});

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const preparedElements = new WeakMap();

export function trackedResultIsPositioned(record, utc) {
    if (!isTrackedRecordPropagatable(record) || isHistoricalTrackedRecord(record)) return false;
    if (!utc) return true;
    if (utc.getTime() < Date.parse(record.launch_date)) return false;
    const elements = record.element_set;
    const line1 = record.tle_line1 || elements?.line1;
    const line2 = record.tle_line2 || elements?.line2;
    let orbit = record.satrec;
    if (!orbit && !elements?.omm && !(line1 && line2)) return true;
    try {
        if (!orbit) {
            let cached = preparedElements.get(record);
            if (!cached || cached.elements !== elements || cached.line1 !== line1 || cached.line2 !== line2) {
                orbit = elements?.omm ? json2satrec(elements.omm) : twoline2satrec(line1, line2);
                cached = {elements, line1, line2, orbit};
                preparedElements.set(record, cached);
            }
            orbit = cached.orbit;
        }
        const position = propagate(orbit, utc)?.position;
        return Boolean(position && Math.hypot(position.x, position.y, position.z) >= 6378.137);
    } catch {
        return false;
    }
}

export function trackedResultRow(record, utc) {
    if (record.observatory) {
        const item = record.observatory;
        const availability = record.positioned ? 'Positioned' : 'Position unavailable';
        return { record, name: item.name, norad: String(item.norad ?? ''), type: item.kind,
            availability, positioned: record.positioned, summary: record.summary,
            searchText: [item.name, item.id, item.aliases, item.norad, item.kind, record.summary,
                availability, record.satellite && satelliteSearchText(record.satellite)].filter(Boolean).join(' ').toLowerCase() };
    }
    const rawRcs = record?.rcs_m2;
    const rcs = rawRcs === null || rawRcs === undefined ||
        (typeof rawRcs === 'string' && rawRcs.trim() === '')
        ? null
        : Number(rawRcs);
    const positioned = trackedResultIsPositioned(record, utc);
    const availability = positioned ? 'Positioned' : 'Position unavailable';
    return Object.freeze({
        record,
        norad: String(record?.norad_id ?? record?.NORAD_CAT_ID ?? '').trim(),
        name: String(spaceStation(record)?.name ?? record?.satellite_name ?? record?.name ?? 'Unnamed object').trim(),
        type: trackedObjectType(record),
        owner: String(record?.owner ?? record?.owner_code ?? record?.operator ?? '').trim() || 'Not reported',
        orbit: String(record?.orbit_class ?? record?.orbitType ?? record?.type ?? '').trim() || 'Unknown',
        rcs: Number.isFinite(rcs) && rcs >= 0 ? rcs : null,
        availability,
        searchText: `${satelliteSearchText(record)} ${availability.toLowerCase()}`,
        positioned
    });
}

function rowValue(row, key) {
    if (key === TRACKED_RESULT_SORT.RCS) return row.rcs;
    return row[key] ?? '';
}

export function prepareTrackedResults(records = [], options = {}) {
    const mode = Object.values(TRACKED_RESULT_MODE).includes(options.mode)
        ? options.mode
        : TRACKED_RESULT_MODE.ALL;
    const sortKey = Object.values(TRACKED_RESULT_SORT).includes(options.sortKey)
        ? options.sortKey
        : TRACKED_RESULT_SORT.NAME;
    const direction = options.direction === 'desc' ? -1 : 1;
    return records
        .map(record => trackedResultRow(record, options.utc))
        .filter(row => mode === TRACKED_RESULT_MODE.ALL ||
            (mode === TRACKED_RESULT_MODE.POSITIONED ? row.positioned : !row.positioned))
        .sort((a, b) => {
            const left = rowValue(a, sortKey);
            const right = rowValue(b, sortKey);
            if (left === null && right !== null) return 1;
            if (right === null && left !== null) return -1;
            const compared = typeof left === 'number' && typeof right === 'number'
                ? left - right
                : collator.compare(String(left), String(right));
            return direction * (compared || collator.compare(a.norad, b.norad));
        });
}

export function trackedResultWindow(rows = [], options = {}) {
    const rowHeight = Math.max(32, Number(options.rowHeight) || 44);
    const viewportHeight = Math.max(rowHeight, Number(options.viewportHeight) || rowHeight * 8);
    const scrollTop = Math.max(0, Number(options.scrollTop) || 0);
    const overscan = Math.max(0, Math.floor(Number(options.overscan) || 4));
    const visibleCount = Math.ceil(viewportHeight / rowHeight);
    const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const end = Math.min(rows.length, start + visibleCount + overscan * 2);
    return Object.freeze({
        start,
        end,
        rowHeight,
        totalHeight: rows.length * rowHeight,
        rows: rows.slice(start, end)
    });
}
