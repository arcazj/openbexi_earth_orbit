// Optional reference data. Request it only after selection and share the in-flight
// requests between selections. A failed file can be retried on the next selection.
const catalogs = new Map();

function loadCatalog(file) {
    if (!catalogs.has(file)) {
        const request = fetch('data/' + file).then(response => {
            if (!response.ok) throw new Error('Spacecraft facts unavailable');
            return response.json();
        }).catch(() => {
            catalogs.delete(file);
            return null;
        });
        catalogs.set(file, request);
    }
    return catalogs.get(file);
}

export function formatMass(kg, estimated) {
    if (!Number.isFinite(kg) || kg <= 0) return null;
    return kg.toLocaleString(undefined, {maximumFractionDigits: 3}) + ' kg' + (estimated ? ' (estimated)' : '');
}

export function spacecraftFacts(catalog, missions, norad, record, profileId) {
    const id = String(norad);
    const kind = record?.object_type ?? record?.meta?.object_type;
    if (!/^\d+$/.test(id) || (kind && !['PAYLOAD', 'PAY', 'UNKNOWN'].includes(String(kind).toUpperCase()))) return {};
    const values = catalog?.spacecraft?.[id];
    const details = Array.isArray(values) && Array.isArray(catalog.fields)
        ? Object.fromEntries(catalog.fields.map((field, i) => [field, values[i]])) : {};
    const mission = missions?.missions?.[id];
    const objectId = record?.decay?.object_id || record?.object_id;
    const piece = record?.international_designator || record?.catalogObject?.international_designator ||
        record?.element_set?.omm?.OBJECT_ID || (/^\d{4}-/.test(objectId) ? objectId : null);
    const designator = piece || details.international_designator || mission?.[0];
    if (piece && details.international_designator && piece !== details.international_designator) return {};
    let family;
    if (Array.isArray(mission) && typeof designator === 'string' && mission[0] === designator) {
        family = missions.families?.[mission[2]];
        details.international_designator = designator;
        details.mission_type = missions.types?.[mission[1]];
        details.launch_vehicle = missions.vehicles?.[designator.slice(0, 8)];
        const observation = missions.geostationary?.[id];
        if (Array.isArray(observation) && /^\d+(\.\d+)?[EW]$/.test(observation[0])) {
            const [longitude, epoch] = observation;
            const direction = longitude.endsWith('E') ? 'East' : 'West';
            details.observed_orbit = 'Geostationary near ' + longitude.slice(0, -1) + '° ' + direction + ' (' + epoch + ')';
        }
    }
    const shared = catalog?.model_facts?.[profileId];
    const individual = catalog?.flights?.[id];
    const supplement = missions?.flights?.[id];
    const extra = supplement?.international_designator === designator ? supplement : null;
    if (shared || individual || extra || family) {
        details.flight = {...family, ...shared, ...individual, ...extra};
        if (extra?.launch_mass_kg && details.launch_mass_kg !== extra.launch_mass_kg) {
            details.alternate_mass = formatMass(details.launch_mass_kg, details.launch_mass_estimated);
            details.launch_mass_kg = extra.launch_mass_kg;
            details.launch_mass_estimated = extra.launch_mass_estimated;
        }
    }
    return details;
}

export async function loadSpacecraftFacts(norad, record, profileId) {
    if (!norad) return {};
    const [catalog, missions] = await Promise.all([
        loadCatalog('spacecraft-facts.json'), loadCatalog('mission-facts.json')
    ]);
    return spacecraftFacts(catalog, missions, norad, record, profileId);
}

export function missionRows(details) {
    const flight = details?.flight;
    return [
        ['Mission type', details?.mission_type],
        ['Nominal orbit', flight?.nominal_orbit],
        ['Observed orbit', details?.observed_orbit],
        ['Launch vehicle', [details?.launch_vehicle, flight?.launch_provider].filter(Boolean).join(' · ')],
        ['Planned lifetime', flight?.planned_lifetime],
        ['Power system', flight?.power_system],
        ['Nominal solar array power', flight?.nominal_array_power_kw && flight.nominal_array_power_kw + ' kW'],
        ['End-of-life power', flight?.end_of_life_power_kw && flight.end_of_life_power_kw + ' kW'],
        ['Average power use', flight?.average_power_kw && flight.average_power_kw + ' kW']
    ];
}
