export { APP_VERSION, RELEASE_DATE, RELEASE_METADATA } from './releaseVersion.js';
import { staticDataHealth, renderDataHealth } from './dataHealth.js';
export const DEFAULT_SERVER_TIMEOUT_MS = 800;
export const DEFAULT_API_BASE_URL = 'http://127.0.0.1:8000';
export const API_BASE_STORAGE_KEY = 'openbexi.apiBaseUrl';
export const SERVER_STATUS_ICONS = {
    connected: 'icons/server_connected.svg',
    disconnected: 'icons/server_offline.svg',
    checking: 'icons/server_checking.svg',
    error: 'icons/server_error.svg'
};

export function normalizeApiBaseUrl(value) {
    if (!value || typeof value !== 'string') return '';
    return value.trim().replace(/\/+$/, '');
}

export function apiEndpoint(baseUrl, path) {
    const normalizedBase = normalizeApiBaseUrl(baseUrl);
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    return `${normalizedBase}${normalizedPath}`;
}

function isLoopbackHost(hostname = '') {
    return hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '[::1]' ||
        hostname.startsWith('127.');
}

export function resolveApiBaseUrl({
    windowObj = globalThis.window,
    storage = globalThis.localStorage,
    documentObj = globalThis.document
} = {}) {
    const location = windowObj?.location;
    let search = '';
    try {
        search = location?.search || '';
    } catch (err) {
        search = '';
    }

    const params = new URLSearchParams(search);
    const fromQuery = params.get('apiBase') || params.get('server');
    if (fromQuery) return normalizeApiBaseUrl(fromQuery);

    try {
        const fromStorage = storage?.getItem?.(API_BASE_STORAGE_KEY);
        if (fromStorage) return normalizeApiBaseUrl(fromStorage);
    } catch (err) {
        // Storage may be blocked; use the safe default below.
    }

    const deploymentMode = String(
        documentObj?.querySelector?.('meta[name="openbexi-deployment-mode"]')?.content || ''
    ).trim().toLowerCase();
    if (deploymentMode === 'static') return '';

    if (location?.origin && /^https?:$/i.test(location.protocol) && isLoopbackHost(location.hostname)) {
        return normalizeApiBaseUrl(location.origin);
    }

    return DEFAULT_API_BASE_URL;
}

export function validateTleData(data) {
    if (!Array.isArray(data) || data.length === 0) return false;
    return data.some(item =>
        item &&
        typeof item === 'object' &&
        (item.norad_id !== undefined || item.NORAD_CAT_ID !== undefined) &&
        typeof item.tle_line1 === 'string' &&
        typeof item.tle_line2 === 'string' &&
        item.tle_line1.trim().startsWith('1 ') &&
        item.tle_line2.trim().startsWith('2 ')
    );
}

function gpRecordFormat(item) {
    return String(item?.element_set?.format ?? item?.elementSet?.format ?? item?.source_format ?? '').trim().toUpperCase();
}

export function validateGpData(data) {
    if (!Array.isArray(data) || data.length === 0) return false;
    return data.some(item => {
        if (!item || typeof item !== 'object') return false;
        const norad = item.norad_id ?? item.NORAD_CAT_ID ?? item.element_set?.omm?.NORAD_CAT_ID;
        if (norad === undefined || norad === null || !/^(?:\d{1,9}|[A-HJ-NP-Z]\d{4})$/i.test(String(norad).trim())) return false;
        const format = gpRecordFormat(item);
        if (format === 'TLE' || format === 'TLE_JSON') {
            return typeof (item.tle_line1 ?? item.element_set?.line1) === 'string' &&
                typeof (item.tle_line2 ?? item.element_set?.line2) === 'string';
        }
        const omm = item.element_set?.omm ?? item.omm ?? item;
        return (format === 'OMM' || format === 'CCSDS_OMM_JSON' || omm?.EPOCH !== undefined) &&
            typeof omm === 'object' &&
            omm !== null &&
            (omm.EPOCH !== undefined || item.element_set?.epoch !== undefined);
    });
}

export async function fetchJsonWithTimeout(url, {
    fetchImpl = globalThis.fetch,
    timeoutMs = DEFAULT_SERVER_TIMEOUT_MS
} = {}) {
    if (typeof fetchImpl !== 'function') {
        throw new Error('fetch is unavailable');
    }

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeout = controller
        ? setTimeout(() => controller.abort(), timeoutMs)
        : null;
    try {
        const response = await fetchImpl(url, {
            signal: controller?.signal,
            cache: 'no-store'
        });
        if (!response?.ok) {
            throw new Error(`HTTP ${response?.status || 0}`);
        }
        return await response.json();
    } finally {
        if (timeout) clearTimeout(timeout);
    }
}

export async function checkServerConnection({
    baseUrl = resolveApiBaseUrl(),
    fetchImpl = globalThis.fetch,
    timeoutMs = DEFAULT_SERVER_TIMEOUT_MS
} = {}) {
    const normalizedBaseUrl = normalizeApiBaseUrl(baseUrl);
    try {
        const health = await fetchJsonWithTimeout(apiEndpoint(normalizedBaseUrl, '/api/health'), {
            fetchImpl,
            timeoutMs
        });
        if (health?.status !== 'ok') {
            return {
                state: 'error',
                connected: false,
                baseUrl: normalizedBaseUrl,
                dataSource: 'local',
                error: 'Health endpoint returned an invalid status'
            };
        }

        let version = null;
        try {
            version = await fetchJsonWithTimeout(apiEndpoint(normalizedBaseUrl, '/api/version'), {
                fetchImpl,
                timeoutMs
            });
        } catch (err) {
            version = null;
        }

        return {
            state: 'connected',
            connected: true,
            baseUrl: normalizedBaseUrl,
            dataSource: 'live server',
            health,
            version,
            docsUrl: apiEndpoint(normalizedBaseUrl, '/docs'),
            openApiUrl: apiEndpoint(normalizedBaseUrl, '/openapi.json')
        };
    } catch (err) {
        return {
            state: 'disconnected',
            connected: false,
            baseUrl: normalizedBaseUrl,
            dataSource: 'local',
            error: err?.name === 'AbortError' ? 'Server check timed out' : (err?.message || String(err))
        };
    }
}

export async function checkServerConnectionWithFallback({
    baseUrl = resolveApiBaseUrl(),
    fallbackBaseUrls = [DEFAULT_API_BASE_URL],
    fetchImpl = globalThis.fetch,
    timeoutMs = DEFAULT_SERVER_TIMEOUT_MS
} = {}) {
    const candidates = [];
    const addCandidate = (candidate) => {
        const normalized = normalizeApiBaseUrl(candidate);
        if (normalized && !candidates.includes(normalized)) {
            candidates.push(normalized);
        }
    };

    addCandidate(baseUrl);
    fallbackBaseUrls.forEach(addCandidate);

    let firstFailure = null;
    for (const candidate of candidates) {
        const result = await checkServerConnection({
            baseUrl: candidate,
            fetchImpl,
            timeoutMs
        });
        if (result.connected) return result;
        if (!firstFailure) firstFailure = result;
    }

    return firstFailure || {
        state: 'disconnected',
        connected: false,
        baseUrl: normalizeApiBaseUrl(baseUrl),
        dataSource: 'local',
        error: 'No API base URL candidates were available'
    };
}

function serverReader(path, label, validate) {
    return async ({baseUrl, fetchImpl, timeoutMs = 10000} = {}) => {
        const data = await fetchJsonWithTimeout(apiEndpoint(baseUrl, path), {fetchImpl, timeoutMs});
        if (validate && !validate(data)) throw new Error(`Server ${label} response failed validation`);
        return data;
    };
}

const isMetadata = data => data && typeof data === 'object' && !Array.isArray(data);
export const loadTleDataFromServer = serverReader('/api/tle', 'TLE', validateTleData);
export const loadGpDataFromServer = serverReader('/api/gp', 'GP', validateGpData);
export const loadGpMetadataFromServer = serverReader('/api/gp-metadata', 'GP metadata', isMetadata);
export const loadTleMetadataFromServer = serverReader('/json/tle/TLE.meta.json', 'TLE metadata', isMetadata);
export const loadLaunchDataFromServer = serverReader('/api/launches', 'launch', Array.isArray);
export const loadDataUpdateStatus = serverReader('/api/data-update-status');

function metadataRevision(meta) {
    return String(meta?.catalog_revision ?? meta?.manifest_hash ?? meta?.dataset_hash ?? meta?.revision ??
        meta?.last_success_at ?? meta?.generated_at ?? meta?.built_at ?? meta?.fetched_at ?? '').trim() || null;
}

export async function loadStaticDataUpdateStatus({fetchImpl, timeoutMs = 10000} = {}) {
    const read = path => fetchJsonWithTimeout(path, {fetchImpl, timeoutMs});
    const optional = path => read(path).catch(() => null);
    const [gp, tle, launch, decay, tracked, trackedMeta, policy] = await Promise.all([
        optional('json/gp/GP.meta.json'), optional('json/tle/TLE.meta.json'),
        read('json/launches/launches.meta.json'), read('json/decayed/decayed.meta.json'),
        read('json/tracked/TRACKED.manifest.json'), optional('json/tracked/TRACKED.meta.json'),
        optional('data/health/policy.json')
    ]);
    const kind = metadataRevision(gp) ? 'GP' : 'TLE';
    const revisions = [kind === 'GP' ? gp : tle, launch, decay, tracked].map(metadataRevision);
    if (revisions.includes(null)) throw new Error('Static catalog metadata is missing a revision identity.');
    const [orbital, launches, decays, objects] = revisions;
    return {
        source: 'static-metadata',
        health: staticDataHealth({gp, tle, launch, decay, tracked: trackedMeta || tracked}, policy),
        catalog_kind: kind,
        data_revision: 'static:' + revisions.map(encodeURIComponent).join('|'),
        orbital_revision: orbital, catalog_revision: orbital,
        gp_revision: kind === 'GP' ? orbital : null,
        tle_revision: kind === 'TLE' ? orbital : null,
        launch_revision: launches, decay_revision: decays, tracked_revision: objects,
        datasets: {
            orbital: {kind, revision: orbital},
            [kind.toLowerCase()]: {revision: orbital},
            launch: {revision: launches}, decay: {revision: decays}, tracked: {revision: objects}
        }
    };
}

export function catalogRevisionFromStatus(status) {
    const value = status?.data_revision ?? status?.catalog_revision ?? status?.catalog_revision_id ?? status?.revision ??
        status?.gp?.catalog_revision ?? status?.gp?.revision ?? status?.datasets?.gp?.revision;
    if (value === undefined || value === null) return null;
    const normalized = String(value).trim();
    return normalized || null;
}

export function createCatalogRevisionWatcher({
    baseUrl,
    fetchImpl = globalThis.fetch,
    intervalMs = 60_000,
    statusLoader = null,
    onRevisionChange = null,
    onStatus = null,
    onError = null
} = {}) {
    let currentRevision = null;
    let currentStatus = null;
    let timer = null;
    let stopped = true;
    let requestInFlight = null;
    let validating = false;

    const checkNow = async () => {
        if (requestInFlight) return requestInFlight;
        const loadStatus = typeof statusLoader === 'function'
            ? statusLoader
            : () => loadDataUpdateStatus({ baseUrl, fetchImpl });
        requestInFlight = Promise.resolve()
            .then(() => loadStatus({ baseUrl, fetchImpl }))
            .then(async status => {
                validating = status?.catalog_state === 'validating';
                if (typeof onStatus === 'function') onStatus(status);
                const revision = catalogRevisionFromStatus(status);
                const previous = currentRevision;
                const previousStatus = currentStatus;
                if (!revision) {
                    return { revision: currentRevision, previous, status, previousStatus, changed: false };
                }
                const changed = !!previous && revision !== previous;
                if (changed && typeof onRevisionChange === 'function') {
                    await onRevisionChange({ revision, previous, status, previousStatus });
                }
                currentRevision = revision;
                currentStatus = status;
                return { revision, previous, status, previousStatus, changed };
            })
            .catch(error => {
                if (typeof onError === 'function') onError(error);
                return { revision: currentRevision, previous: currentRevision, status: null, changed: false, error };
            })
            .finally(() => {
                requestInFlight = null;
            });
        return requestInFlight;
    };

    const schedule = () => {
        if (stopped) return;
        timer = setTimeout(async () => {
            await checkNow();
            schedule();
        }, validating ? 2000 : Math.max(1000, Number(intervalMs) || 60_000));
    };

    return Object.freeze({
        async start() {
            if (!stopped) return checkNow();
            stopped = false;
            const result = await checkNow();
            schedule();
            return result;
        },
        stop() {
            stopped = true;
            if (timer) clearTimeout(timer);
            timer = null;
        },
        checkNow,
        get revision() {
            return currentRevision;
        },
        get status() {
            return currentStatus;
        }
    });
}

export function createStaticDataRevisionWatcher(options = {}) {
    const statusUrl = globalThis.document?.querySelector?.('meta[name="openbexi-data-status-url"]')?.content;
    return createCatalogRevisionWatcher({
        ...options,
        baseUrl: '',
        statusLoader: ({ fetchImpl }) => statusUrl === '/api/data-update-status'
            ? fetchJsonWithTimeout(statusUrl, { fetchImpl, timeoutMs: options.timeoutMs ?? 10000 })
                .then(status => ({ ...status, source: 'static-metadata' }))
            : loadStaticDataUpdateStatus({ fetchImpl, timeoutMs: options.timeoutMs ?? 10000 })
    });
}

export function renderDataRefreshStatus(status, documentObj = globalThis.document) {
    const label = documentObj?.getElementById('dataRefreshStatus');
    const summaryLabel = documentObj?.getElementById('dataRefreshSummary');
    const datesLabel = documentObj?.getElementById('dataRefreshDates');
    if (!label || !summaryLabel || !datesLabel) return;
    const healthView = renderDataHealth(status?.health, documentObj);
    const blocked = status?.last_result?.provider_blocked;
    const updating = status?.phase === 'updating' || status?.state === 'checking';
    const degraded = blocked || status?.state === 'degraded' || status?.catalog_state === 'degraded';
    const hasIssue = dataset => !!dataset?.last_error ||
        ['failed', 'failure', 'partial', 'degraded', 'error'].includes(dataset?.last_status);
    const orbitalIssue = hasIssue(status?.datasets?.gp) || hasIssue(status?.datasets?.tle);
    const latest = [
        status?.newest_launch_date && `Latest launch: ${status.newest_launch_date}`,
        status?.newest_confirmed_decay_date && `Confirmed decay: ${status.newest_confirmed_decay_date}`
    ].filter(Boolean).join(' | ');
    const sourceTime = status?.datasets?.satcat?.last_success_at;
    const stale = sourceTime && Date.now() - Date.parse(sourceTime) > 48 * 3600 * 1000;
    const timelineIssue = stale || ['satcat', 'launch', 'decay'].some(key => hasIssue(status?.datasets?.[key]));
    const summary = healthView?.summary || (blocked ? 'Provider has paused updates; saved data is in use.'
        : updating ? 'Checking for new satellite data...'
        : orbitalIssue && timelineIssue ? 'Orbital and timeline data await refresh.'
        : orbitalIssue ? 'Orbital data awaits refresh.'
        : timelineIssue ? 'Launch and decay data await refresh.'
        : degraded ? 'Some data awaits refresh; saved data is in use.'
        : status?.last_finished_at ? `Satellite data last checked: ${new Date(status.last_finished_at).toLocaleString()}`
        : 'Showing saved satellite data.');
    // Update only changed text so routine polling does not repeat live announcements.
    if (summaryLabel.textContent !== summary) summaryLabel.textContent = summary;
    if (datesLabel.textContent !== latest) datesLabel.textContent = latest;
    datesLabel.hidden = !latest;
    label.dataset.tone = (healthView ? healthView.warning : degraded || orbitalIssue || timelineIssue) ? 'warning' : 'neutral';
    label.hidden = false;
    label.title = [
        sourceTime && `Launch and decay source last retrieved: ${new Date(sourceTime).toLocaleString()}`,
        status?.newest_orbital_epoch && `Newest orbital epoch: ${status.newest_orbital_epoch}`,
        status?.next_check_at && `Next scheduled check: ${new Date(status.next_check_at).toLocaleString()}`,
        (status?.last_result?.provider_error || status?.last_error) &&
            `Previous download issue: ${status.last_result?.provider_error || status.last_error}`
    ].filter(Boolean).join('\n') || 'Satellite data status';
}

export function resolveServerDataUrl(originalUrl, baseUrl) {
    const normalizedBaseUrl = normalizeApiBaseUrl(baseUrl);
    if (!normalizedBaseUrl || typeof originalUrl !== 'string') return null;

    const cleanUrl = originalUrl.split(/[?#]/)[0].replace(/\\/g, '/');
    if (/json\/gp\/GP\.meta\.json$/i.test(cleanUrl)) {
        return apiEndpoint(normalizedBaseUrl, '/api/gp-metadata');
    }
    if (/json\/gp\/GP\.json$/i.test(cleanUrl)) {
        return apiEndpoint(normalizedBaseUrl, '/api/gp');
    }
    if (/json\/tle\/TLE\.json$/i.test(cleanUrl)) {
        return apiEndpoint(normalizedBaseUrl, '/api/tle');
    }
    if (/json\/tle\/TLE\.meta\.json$/i.test(cleanUrl)) {
        return apiEndpoint(normalizedBaseUrl, '/json/tle/TLE.meta.json');
    }
    if (/json\/launches\/launches\.json$/i.test(cleanUrl)) {
        return apiEndpoint(normalizedBaseUrl, '/api/launches');
    }
    if (/json\/decayed\/decayed\.json$/i.test(cleanUrl)) {
        return apiEndpoint(normalizedBaseUrl, '/api/decayed');
    }
    if (/json\/tracked\/TRACKED\.manifest\.json$/i.test(cleanUrl)) {
        return apiEndpoint(normalizedBaseUrl, '/api/tracked-objects/manifest');
    }
    const trackedChunkMatch = cleanUrl.match(/json\/tracked\/chunks\/([^/]+\.json)$/i);
    if (trackedChunkMatch) {
        return apiEndpoint(
            normalizedBaseUrl,
            `/api/tracked-objects/chunks/${encodeURIComponent(trackedChunkMatch[1])}`
        );
    }

    const metadataMatch = cleanUrl.match(/json\/satellites\/([^/]+\.json)$/i);
    if (metadataMatch) {
        return apiEndpoint(normalizedBaseUrl, `/api/satellite-metadata/${encodeURIComponent(metadataMatch[1])}`);
    }

    return null;
}

export function serverStatusViewModel(status = {}) {
    const state = status.state || 'disconnected';
    const connected = state === 'connected';
    const error = state === 'error';
    const checking = state === 'checking';
    const dataSource = status.dataSource || (connected ? 'live server' : 'local');

    if (checking) {
        return {
            text: 'Checking server',
            tooltip: 'Checking server connection',
            ariaLabel: 'Checking server connection',
            cssClass: 'server-state-checking',
            icon: SERVER_STATUS_ICONS.checking,
            dataSource
        };
    }
    if (connected) {
        return {
            text: 'Server connected',
            tooltip: 'Connected to server',
            ariaLabel: 'Connected to server',
            cssClass: 'server-state-connected',
            icon: SERVER_STATUS_ICONS.connected,
            dataSource
        };
    }
    if (error) {
        return {
            text: 'Server error',
            tooltip: 'Server error - using local data',
            ariaLabel: 'Server error - using local data',
            cssClass: 'server-state-error',
            icon: SERVER_STATUS_ICONS.error,
            dataSource: 'local'
        };
    }
    return {
        text: 'Offline mode',
        tooltip: 'Offline mode - using local data',
        ariaLabel: 'Offline mode - using local data',
        cssClass: 'server-state-disconnected',
        icon: SERVER_STATUS_ICONS.disconnected,
        dataSource: 'local'
    };
}
