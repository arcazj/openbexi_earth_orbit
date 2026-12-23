import {
    prepareTrackedResults,
    TRACKED_RESULT_MODE,
    trackedResultWindow
} from './trackedResultsView.js';
import { isCatalogResultEligible, isHistoricalTrackedRecord } from './trackedObjectCatalog.js';

const DEFAULT_ROW_HEIGHT = 46;
const RESULT_OVERSCAN = 5;
const validModes = new Set(Object.values(TRACKED_RESULT_MODE));
const DRAWER_MARKUP = `
    <header class="tracked-results-header">
        <div>
            <h2 id="trackedResultsTitle">Tracked-object results</h2>
            <span id="trackedResultsCount" role="status">0 results</span>
        </div>
        <button id="closeTrackedResults" type="button" class="tracked-results-close" aria-label="Close catalog results" title="Close catalog results">&times;</button>
    </header>
    <div class="tracked-results-search">
        <label for="trackedResultsSearch">
            <span>Search</span>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6" stroke-linecap="round"/>
            </svg>
        </label>
        <input id="trackedResultsSearch" type="search" placeholder="Name or NORAD ID"
               title="Search by name, NORAD ID or owner" aria-controls="trackedResultsViewport" autocomplete="off">
        <button id="clearTrackedResultsSearch" type="button" class="search-clear-button" aria-label="Clear results filter" disabled>Clear</button>
    </div>
    <div id="trackedResultsTabs" class="tracked-results-tabs" role="tablist" aria-label="Result availability">
        <button type="button" role="tab" data-result-mode="ALL" aria-selected="false" tabindex="-1">All matches</button>
        <button type="button" role="tab" data-result-mode="POSITIONED" aria-selected="true">On map</button>
        <button type="button" role="tab" data-result-mode="UNAVAILABLE" aria-selected="false" tabindex="-1">Position unavailable</button>
    </div>
    <div id="trackedResultsViewport" class="tracked-results-viewport" role="listbox" aria-label="Tracked-object catalog results" tabindex="0">
        <div id="trackedResultsSpacer" class="tracked-results-spacer" aria-hidden="true"></div>
        <div id="trackedResultsRows" class="tracked-results-rows"></div>
    </div>
    <div id="trackedResultsEmpty" class="empty-state" hidden>No results in this availability view.</div>
    <button id="observatoryLookup" type="button" hidden>Look up designation at JPL</button>`;

function formatResultType(value) {
    return String(value || 'UNKNOWN').replaceAll('_', ' ').toLowerCase()
        .replace(/\b\w/g, character => character.toUpperCase());
}

function resolveElements(root) {
    const byId = id => root?.getElementById?.(id) ?? null;
    return Object.freeze({
        openButton: byId('openTrackedResults'),
        drawer: byId('trackedResultsDrawer'),
        back: byId('backTrackedResults'),
        closeButton: byId('closeTrackedResults'),
        search: byId('trackedResultsSearch'),
        clearSearch: byId('clearTrackedResultsSearch'),
        tabs: byId('trackedResultsTabs'),
        viewport: byId('trackedResultsViewport'),
        spacer: byId('trackedResultsSpacer'),
        rows: byId('trackedResultsRows'),
        count: byId('trackedResultsCount'),
        empty: byId('trackedResultsEmpty')
    });
}

function populateDrawer(root) {
    const drawer = root?.getElementById?.('trackedResultsDrawer');
    if (drawer && !drawer.querySelector('#trackedResultsViewport')) drawer.innerHTML = DRAWER_MARKUP;
}

export function createTrackedResultsController(options = {}) {
    const root = options.root ?? globalThis.document;
    if (!options.elements) populateDrawer(root);
    const elements = options.elements ?? resolveElements(root);
    const tabs = [...(elements.tabs?.querySelectorAll('[data-result-mode]') ?? [])];
    const documentRef = elements.drawer?.ownerDocument ?? root;
    const getRecords = typeof options.getRecords === 'function' ? options.getRecords : () => [];
    const getSelectedNoradId = typeof options.getSelectedNoradId === 'function'
        ? options.getSelectedNoradId
        : () => null;
    const onSelect = typeof options.onSelect === 'function' ? options.onSelect : () => {};
    const rowHeight = Math.max(32, Number(options.rowHeight) || DEFAULT_ROW_HEIGHT);
    const removers = [];
    let sourceRecords = [];
    let scoped = false;
    let opener;
    let includeHistory = false;
    let astronomy;
    let savedList;
    let taggedRecords = [];
    let sortedRows = [];
    let preparedRows = [];
    let mode = TRACKED_RESULT_MODE.POSITIONED;
    let activeIndex = -1;
    let catalogState = 'idle';

    function listen(element, type, handler, listenerOptions) {
        if (!element?.addEventListener) return;
        element.addEventListener(type, handler, listenerOptions);
        removers.push(() => element.removeEventListener(type, handler, listenerOptions));
    }

    function renderWindow() {
        if (!elements.viewport || !elements.rows || !elements.spacer || !documentRef?.createElement) return;
        const view = trackedResultWindow(preparedRows, {
            scrollTop: elements.viewport.scrollTop,
            viewportHeight: elements.viewport.clientHeight || 300,
            rowHeight,
            overscan: astronomy?.category ? 16 : RESULT_OVERSCAN
        });
        elements.spacer.style.height = `${view.totalHeight}px`;
        elements.rows.style.transform = `translateY(${view.start * view.rowHeight}px)`;
        const selectedNoradId = getSelectedNoradId();
        const renderedRows = view.rows.map((row, offset) => {
            const index = view.start + offset;
            const button = documentRef.createElement('button');
            button.type = 'button';
            button.id = `tracked-result-${index}`;
            button.className = 'tracked-results-row';
            button.tabIndex = -1;
            button.dataset.resultIndex = String(index);
            button.dataset.noradId = row.norad;
            if (row.record.observatory) button.dataset.object = row.record.observatory.id;
            button.setAttribute('role', 'option');
            button.setAttribute('aria-posinset', String(index + 1));
            button.setAttribute('aria-setsize', String(preparedRows.length));
            button.setAttribute('aria-selected', String(
                selectedNoradId !== null && selectedNoradId !== undefined && String(selectedNoradId) === row.norad
            ));
            if (index === activeIndex) button.classList.add('is-active');
            const subtitle = row.summary || [row.norad && 'NORAD ' + row.norad, formatResultType(row.type)].filter(Boolean).join(' · ');
            const history = isHistoricalTrackedRecord(row.record) ? ' · Historical' : '';
            [row.name, subtitle+history+(row.positioned ? '' : ' · Position unavailable')].forEach(value => {
                const span = documentRef.createElement('span');
                span.textContent = value;
                button.appendChild(span);
            });
            return button;
        });
        elements.rows.replaceChildren(...renderedRows);
        if (activeIndex >= view.start && activeIndex < view.end) {
            elements.viewport.setAttribute('aria-activedescendant', `tracked-result-${activeIndex}`);
        } else {
            elements.viewport.removeAttribute('aria-activedescendant');
        }
    }

    function refresh(records = sourceRecords, force = false) {
        if (sourceRecords === records && !force) {
            renderWindow();
            return;
        }
        sourceRecords = Array.isArray(records) ? records : [];
        applyTag();
    }

    function applyTag() {
        const history = options.getOpenContext?.().includeHistory ?? includeHistory;
        taggedRecords = astronomy?.category ? [] : sourceRecords.filter(record => isCatalogResultEligible(record, history));
        if (astronomy) taggedRecords = astronomy.records(taggedRecords, options.includeObservatories?.());
        sortedRows = prepareTrackedResults(taggedRecords, {utc: astronomy && new Date(astronomy.seconds() * 1000)});
        filterRows();
    }

    function updateCount() {
        const loading = catalogState === 'loading';
        if (elements.count) {
            const count = `${preparedRows.length.toLocaleString()} ${preparedRows.length === 1 ? 'result' : 'results'}`;
            const partial = ['error', 'stale', 'lineage-error'].includes(catalogState);
            elements.count.textContent = loading ? `${count} · Loading full catalog…`
                : partial ? `${count} · Full catalog unavailable` : count;
        }
        if (elements.empty) elements.empty.hidden = preparedRows.length > 0 || loading;
        astronomy?.update(preparedRows.length, taggedRecords.length, elements.search?.value || '');
    }

    function setCatalogState(state) {
        if (state === catalogState) return;
        catalogState = state;
        elements.viewport?.setAttribute('aria-busy', String(state === 'loading'));
        updateCount();
    }

    function filterRows() {
        const query = (elements.search?.value || '').trim().toLowerCase();
        const terms = query.split(/\s+/);
        preparedRows = sortedRows.filter(row =>
            (mode === TRACKED_RESULT_MODE.ALL || row.positioned === (mode === TRACKED_RESULT_MODE.POSITIONED)) &&
            (!query || terms.every(term => row.searchText.includes(term))));
        if (isOpen()) options.onSearchCount?.({query,totalCount:preparedRows.length});
        activeIndex = Math.min(activeIndex, preparedRows.length - 1);
        updateCount();
        if (elements.clearSearch) elements.clearSearch.disabled = !elements.search.value;
        if (elements.empty) {
            elements.empty.textContent = query ? 'No objects match this filter.' : 'No results in this availability view.';
        }
        if (elements.viewport) {
            elements.viewport.hidden = preparedRows.length === 0;
            const maxScroll = Math.max(0, preparedRows.length * rowHeight - elements.viewport.clientHeight);
            if (elements.viewport.scrollTop > maxScroll) elements.viewport.scrollTop = maxScroll;
        }
        renderWindow();
    }

    function onQueryChange() {
        activeIndex = -1;
        elements.viewport.scrollTop = 0;
        filterRows();
    }

    function setOpen(open, context = {}) {
        if (!elements.drawer) return;
        if (open && !context.resume && !context.featured) astronomy?.leaveDetails?.();
        if (open && elements.back) elements.back.hidden = true;
        const continuing = open && scoped && context.scoped && isOpen() && !context.reset;
        const historyChanged = Boolean(context.includeHistory) !== includeHistory;
        elements.drawer.hidden = !open;
        elements.openButton?.setAttribute('aria-expanded', String(open));
        if (open) {
            const scopeChanged = scoped !== Boolean(context.scoped);
            scoped = Boolean(context.scoped);
            if (!context.resume) opener = context.trigger ?? elements.openButton;
            if (!continuing && !context.resume) {
                if (elements.search) elements.search.value = '';
                setMode(astronomy?.category || context.includeHistory ? TRACKED_RESULT_MODE.ALL : TRACKED_RESULT_MODE.POSITIONED);
            }
            includeHistory = Boolean(context.includeHistory);
            if (context.resume) setMode(context.mode);
            else if (historyChanged && includeHistory && mode === TRACKED_RESULT_MODE.POSITIONED) setMode(TRACKED_RESULT_MODE.ALL);
            if (elements.search && context.query !== undefined) elements.search.value = context.query;
            if (!astronomy?.category) options.onOpen?.(context);
            astronomy?.load();
            const records = getRecords();
            if (records !== sourceRecords || scopeChanged || context.featured || context.resume) refresh(records, true);
            else if (continuing && !historyChanged) onQueryChange();
            else applyTag();
            const focusTarget = elements.viewport && !elements.viewport.hidden
                ? elements.viewport
                : tabs.find(tab => tab.dataset.resultMode === mode) ?? elements.closeButton;
            if (!context.keepFocus) (context.featured ? elements.search : focusTarget)?.focus({ preventScroll: true });
            // The mobile catalog shares its scroll area with the demo accordion.
            const panel = elements.drawer.closest?.('#catalogPanel');
            if (context.browse && panel && panel.scrollHeight > panel.clientHeight) {
                panel.scrollTop = panel.scrollHeight;
            }
        } else {
            options.onSearchCount?.(null);
            opener?.focus({ preventScroll: true });
        }
    }

    function isOpen() {
        return !!elements.drawer && !elements.drawer.hidden;
    }

    function selectAt(index) {
        const row = preparedRows[index];
        if (!row) return;
        activeIndex = index;
        showDetails(row.record);
    }

    function showDetails(record, date, view) {
        savedList = {scroll:elements.viewport.scrollTop, index:activeIndex, query:elements.search?.value || '', mode, scoped, includeHistory};
        setOpen(false);
        if (elements.back) elements.back.hidden = false;
        if (record.observatory) return astronomy.select(record.observatory, date, view);
        return onSelect(record);
    }

    function restore() {
        if (!savedList) return;
        astronomy?.leaveDetails?.();
        setOpen(true, {...savedList, resume:true});
        activeIndex = savedList.index;
        elements.viewport.scrollTop = savedList.scroll;
        renderWindow();
    }

    function handleViewportKeydown(event) {
        if (!preparedRows.length) return;
        let nextIndex = activeIndex;
        if (event.key === 'ArrowDown') nextIndex = Math.min(preparedRows.length - 1, Math.max(0, nextIndex + 1));
        else if (event.key === 'ArrowUp') nextIndex = Math.max(0, nextIndex < 0 ? 0 : nextIndex - 1);
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = preparedRows.length - 1;
        else if (event.key === 'Enter' && activeIndex >= 0) {
            event.preventDefault();
            selectAt(activeIndex);
            return;
        } else {
            return;
        }
        event.preventDefault();
        activeIndex = nextIndex;
        const rowTop = nextIndex * rowHeight;
        const rowBottom = rowTop + rowHeight;
        if (rowTop < elements.viewport.scrollTop) elements.viewport.scrollTop = rowTop;
        else if (rowBottom > elements.viewport.scrollTop + elements.viewport.clientHeight) {
            elements.viewport.scrollTop = rowBottom - elements.viewport.clientHeight;
        }
        renderWindow();
    }

    function setMode(nextMode) {
        mode = validModes.has(nextMode) ? nextMode : TRACKED_RESULT_MODE.ALL;
        tabs.forEach(tab => {
            const selected = tab.dataset.resultMode === mode;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
        });
        if (elements.viewport) elements.viewport.scrollTop = 0;
        activeIndex = -1;
    }

    elements.openButton?.setAttribute('aria-controls', elements.drawer?.id || 'trackedResultsDrawer');
    elements.openButton?.setAttribute('aria-expanded', 'false');
    listen(elements.openButton, 'click', () => setOpen(true, {...options.getOpenContext?.(), browse: true}));
    listen(elements.closeButton, 'click', () => setOpen(false));
    listen(elements.back, 'click', restore);
    listen(elements.search, 'input', () => {
        if (!astronomy?.category) options.onQuery?.(elements.search.value);
        onQueryChange();
    });
    if (typeof ResizeObserver !== 'undefined' && elements.viewport) {
        const size = new ResizeObserver(() => { if (isOpen()) renderWindow(); });
        size.observe(elements.viewport);
        removers.push(() => size.disconnect());
    }
    listen(elements.clearSearch, 'click', () => {
        elements.search.value = '';
        onQueryChange();
        elements.search.focus();
    });
    listen(elements.search, 'keydown', event => {
        if (event.key === 'Enter' && preparedRows.length) { event.preventDefault(); selectAt(0); return; }
        if (event.key === 'ArrowDown' && preparedRows.length) {
            elements.viewport.focus();
            handleViewportKeydown(event);
        }
    });
    listen(elements.tabs, 'click', event => {
        const button = event.target?.closest?.('[data-result-mode]');
        if (!button) return;
        setMode(button.dataset.resultMode);
        filterRows();
    });
    listen(elements.tabs, 'keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const currentIndex = tabs.indexOf(event.target?.closest?.('[data-result-mode]'));
        if (currentIndex < 0) return;
        event.preventDefault();
        const nextIndex = event.key === 'Home'
            ? 0
            : event.key === 'End'
                ? tabs.length - 1
                : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[nextIndex].focus();
        tabs[nextIndex].click();
    });
    listen(elements.viewport, 'scroll', renderWindow, { passive: true });
    listen(elements.viewport, 'keydown', handleViewportKeydown);
    listen(elements.drawer, 'keydown', event => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        setOpen(false);
    });
    listen(elements.rows, 'focusin', event => {
        const row = event.target?.closest?.('[data-result-index]');
        if (row) activeIndex = Number(row.dataset.resultIndex);
    });
    listen(elements.rows, 'click', event => {
        const row = event.target?.closest?.('[data-result-index]');
        if (row) selectAt(Number(row.dataset.resultIndex));
    });

    return Object.freeze({
        destroy() {
            removers.splice(0).forEach(remove => remove());
        },
        isOpen,
        restore,
        attachAstronomy(provider) { astronomy = provider; },
        openObservatory(item, date, view) { return showDetails({observatory:item}, date, view); },
        updateAvailability() { if (isOpen()) applyTag(); },
        refresh,
        setCatalogState,
        setOpen
    });
}
