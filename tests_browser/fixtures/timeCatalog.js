const GP_METADATA = {
  catalog_revision: 'sha256:time-simulation-gp',
  fetched_at: '2026-08-23T00:00:00Z',
  last_success_at: '2026-08-23T00:00:00Z',
  last_status: 'ok',
  source_status: 'COMPLETE',
  partial_update: false,
  source_urls: ['local:test-fixture'],
  counts: { rejected: 0, total: 2, fetched: 2 }
};

const EMPTY_TRACKED_MANIFEST = {
  schema_version: '2.3.0',
  catalog_revision: 'sha256:time-simulation-tracked-empty',
  generated_at: '2026-08-23T00:00:00Z',
  default_membership: 'CURRENT',
  counts: { total: 0, current: 0, historical: 0, history_total: 0, quarantined: 0 },
  chunks: [],
  history_chunks: [],
  quarantine: { count: 0 }
};

function ommRecord(noradId, name, meanAnomaly) {
  return {
    satellite_name: name,
    norad_id: String(noradId),
    object_id: `2026-${String(noradId).slice(-3)}A`,
    object_type: 'PAYLOAD',
    lifecycle_status: 'ACTIVE',
    orbit_class: 'MEO',
    launch_date: '2026-08-18',
    source_format: 'CCSDS_OMM_JSON',
    element_set: {
      format: 'OMM',
      epoch: '2026-08-22T20:00:00Z',
      time_scale: 'UTC',
      native_frame: 'TEME',
      propagation_theory: 'SGP4',
      omm: {
        CCSDS_OMM_VERS: '2.0',
        OBJECT_NAME: name,
        OBJECT_ID: `2026-${String(noradId).slice(-3)}A`,
        CENTER_NAME: 'EARTH',
        REF_FRAME: 'TEME',
        TIME_SYSTEM: 'UTC',
        MEAN_ELEMENT_THEORY: 'SGP4',
        EPOCH: '2026-08-22T20:00:00Z',
        MEAN_MOTION: 2.0056,
        ECCENTRICITY: 0.01,
        INCLINATION: 55,
        RA_OF_ASC_NODE: 120,
        ARG_OF_PERICENTER: 45,
        MEAN_ANOMALY: meanAnomaly,
        EPHEMERIS_TYPE: 0,
        NORAD_CAT_ID: String(noradId),
        ELEMENT_SET_NO: 1,
        REV_AT_EPOCH: 10,
        BSTAR: 0.000001,
        MEAN_MOTION_DOT: 0,
        MEAN_MOTION_DDOT: 0
      }
    }
  };
}

const GP_CATALOG = [
  ommRecord('100011', 'TIME MEO ALPHA', 20),
  ommRecord('100012', 'TIME MEO BRAVO', 210)
];

async function routeJson(page, patterns, value) {
  for (const pattern of patterns) {
    await page.route(pattern, route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(value)
    }));
  }
}

export async function routeTimeCatalog(page, requestCounts = { gp: 0, trackedManifest: 0 }) {
  await page.route('**/api/health', route => route.fulfill({
    status: 503,
    contentType: 'application/json',
    body: JSON.stringify({ status: 'offline' })
  }));
  for (const pattern of ['**/json/gp/GP.json', '**/api/gp', '**/api/satellites']) {
    await page.route(pattern, route => {
      requestCounts.gp += 1;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(GP_CATALOG)
      });
    });
  }
  await routeJson(page, ['**/json/gp/GP.meta.json', '**/api/gp-metadata'], GP_METADATA);
  await routeJson(page, ['**/json/launches/launches.json', '**/api/launches'], []);
  await routeJson(page, ['**/json/launches/launches.meta.json'], {
    catalog_revision: 'sha256:time-launch',
    last_status: 'ok',
    counts: { records: 0 }
  });
  await routeJson(page, ['**/json/decayed/decayed.json', '**/api/decayed'], {});
  await routeJson(page, ['**/json/decayed/decayed.meta.json'], {
    catalog_revision: 'sha256:time-decay',
    last_status: 'ok',
    counts: { records: 0 }
  });
  for (const pattern of [
    '**/json/tracked/TRACKED.manifest.json',
    '**/api/tracked-objects/manifest',
    '**/api/tracked-objects'
  ]) {
    await page.route(pattern, route => {
      requestCounts.trackedManifest += 1;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(EMPTY_TRACKED_MANIFEST)
      });
    });
  }
}
