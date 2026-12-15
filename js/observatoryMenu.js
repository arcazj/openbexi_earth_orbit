import {mountDockedFilter} from './dockingEntry.js';
import {catalog, day, designation, findComet, hasOrbitCoverage} from './observatoryData.js';

export function mountObservatoryMenu({viewer = false, choose, leave, results, seconds, clockGeneration}) {
    const byId = id => document.getElementById(id);
    const orbit = byId(viewer ? 'viewerOrbitFilter' : 'orbitTypeFilter');
    const types = byId(viewer ? 'viewerTypeFilter' : 'objectTypeFilter');
    const count = byId(viewer ? 'viewerMatchCount' : 'satelliteCountDisplay');
    const search = byId('trackedResultsSearch');
    const lookup = byId('observatoryLookup');
    const countOverride = document.createElement('output');
    countOverride.className = 'observatory-count';
    countOverride.hidden = true;
    count.after(countOverride);
    let category = '', data, pending, lookupJob, originalButtons = [], coverage = '', nextCheck = 0;

    function load() {
        if (data) return;
        pending ??= catalog().then(library => {
            data = library;
            results.updateAvailability();
        }).catch(() => {
            if (category) byId('trackedResultsEmpty').textContent = 'Catalogue unavailable. Select the category to retry.';
        }).finally(() => { pending = null; });
        return pending;
    }

    function records(satellites, includeAstronomy) {
        if (!category && !includeAstronomy) return satellites;
        if (!data) return category ? [] : satellites;
        const items = category ? data[category] : [...data.telescopes, ...data.comets];
        const ids = new Map(items.filter(item => item.norad).map(item => [String(item.norad), item]));
        const counterparts = new Map();
        const other = category ? [] : satellites.filter(record => {
            const id = String(record.norad_id);
            if (!ids.has(id)) return true;
            counterparts.set(id, record);
            return false;
        });
        const at = seconds();
        for (const item of items) {
            const ranges = data.index[item.id] || [];
            const range = ranges.find(window => window.start <= at && at <= window.end) || ranges[0];
            const summary = [item.kind === 'telescope' ? (item.scienceEnd ? 'Retired' : 'Operating') : item.id,
                range && 'Orbit ' + day(range.start) + ' – ' + day(range.end)].filter(Boolean).join(' · ');
            other.push({observatory:item, satellite:counterparts.get(String(item.norad)),
                positioned:hasOrbitCoverage(item, data.index, at), summary});
        }
        return other;
    }

    function update(shown, total, query) {
        countOverride.hidden = !category;
        count.hidden = Boolean(category);
        if (category) countOverride.textContent = shown + ' / ' + total;
        const exact = designation(query);
        lookup.hidden = category !== 'comets' || !exact || Boolean(data?.comets.some(c => c.id === exact));
    }

    function close() {
        lookupJob?.abort();
        leave?.();
        if (!category) return;
        category = '';
        for (const button of types.querySelectorAll('[data-observatory]')) button.setAttribute('aria-pressed','false');
        for (const [button, pressed, active] of originalButtons) {
            button.setAttribute('aria-pressed', pressed);
            button.classList.toggle('is-active', active);
        }
        countOverride.hidden = true;
        count.hidden = false;
        lookup.hidden = true;
        results.updateAvailability();
    }

    async function open(key, focus = true) {
        leave?.();
        lookupJob?.abort();
        if (!category) {
            const primary = [...orbit.querySelectorAll('button'), ...types.querySelectorAll('button:not([data-observatory])')];
            originalButtons = primary.map(b => [b, b.getAttribute('aria-pressed'), b.classList.contains('is-active')]);
            for (const button of primary) {
                button.setAttribute('aria-pressed','false');
                button.classList.remove('is-active');
            }
        }
        category = key;
        for (const button of types.querySelectorAll('[data-observatory]')) {
            button.setAttribute('aria-pressed', String(button.dataset.observatory === key));
        }
        const trigger = types.querySelector('[data-observatory="' + key + '"]');
        results.setOpen(true, {featured:true, reset:true, scoped:true, trigger, keepFocus:!focus});
        await load();
    }

    for (const [key, label] of [['telescopes','Telescope'], ['comets','Comets']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'segmented-option';
        button.dataset.observatory = key;
        button.textContent = label;
        button.setAttribute('aria-controls','trackedResultsDrawer');
        button.setAttribute('aria-pressed','false');
        types.append(button);
        button.addEventListener('click', () => open(key));
    }
    for (const group of [orbit, types]) group.addEventListener('click', event => {
        if (event.target.closest('button:not([data-observatory])')) close();
    }, true);
    for (const id of viewer ? ['viewerStarlink','viewerIss'] : ['resetFiltersEmptyButton','selectIssButton','selectFirstStarlinkButton']) {
        byId(id)?.addEventListener('click', close, true);
    }
    for (const id of viewer ? ['viewerTagFilter','viewerHistoryFilter'] : ['companyFilter','includeHistoricalTrackedObjects']) {
        byId(id)?.addEventListener('change', close, true);
    }
    const updateDocked = mountDockedFilter(types,orbit,viewer,seconds,results);
    search.addEventListener('input', () => { lookupJob?.abort(); lookup.disabled = false; });
    lookup.addEventListener('click', async () => {
        lookupJob?.abort();
        const job = lookupJob = new AbortController();
        lookup.disabled = true;
        try {
            const item = await findComet(search.value, job.signal);
            if (!job.signal.aborted) {
                results.updateAvailability();
                results.openObservatory(item);
            }
        } catch (error) {
            if (!job.signal.aborted) byId('trackedResultsEmpty').textContent = error.message;
        } finally {
            if (job === lookupJob) lookup.disabled = false;
        }
    });
    results.attachAstronomy({get category() { return category; }, records, update, select:choose, load, leaveDetails:leave, seconds});
    function checkTime() {
        updateDocked();
        if (!data || !results.isOpen() || performance.now() < nextCheck) return;
        nextCheck = performance.now() + 500;
        const at = seconds();
        const epoch = category ? '' : day(at) + '/' + (clockGeneration?.() ?? 0);
        const key = epoch + '/' + [...data.telescopes, ...data.comets].map(item => +hasOrbitCoverage(item, data.index, at)).join('');
        if (coverage !== key) { coverage = key; results.updateAvailability(); }
    }
    return {open, close, select:results.openObservatory, checkTime};
}
