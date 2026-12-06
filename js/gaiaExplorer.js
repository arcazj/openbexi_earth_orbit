import { GaiaArchive, M31, covers, coversArea, fieldForView, gaiaSource, planetLink, referenceSources, releaseName, requiresBackoff, simbadLink } from './gaiaCatalog.js';
import { GaiaSky } from './gaiaSky.js';
import { HipparcosField } from './hipparcosField.js';
import { PHAT_FIELD } from './skySurvey.js';
import catalogue from '../data/stars/sky-destinations.js';
import planets from '../data/stars/exoplanets.js';
import { SkySearch, skySearchIndex } from './skySearch.js';
import { educationalPlanetPosition } from './solarSystemEducation.js';

const el = id => document.getElementById(id);
const overviewStars = referenceSources();
const deepFieldStars = referenceSources(true);
const quickIds = new Map([['M31','m31'],['M45','pleiades'],['LMC','lmc']]);
const notes = {
    'Milky Way':'Looking along our galaxy’s disk toward the Galactic Center in Sagittarius.',
    'HCG 92':'This distance refers to the four distant group members. NGC 7320 is in the foreground.',
    'Sgr A*':'The optical survey shows the star field toward the Galactic Center.',
    'M87*':'The optical survey shows the nucleus of M87.',
    'Cyg X-1':'The visible star is the black hole’s companion, HD 226868.'
};

function solarDirection(date) {
    const earth = educationalPlanetPosition('earth',date);
    if (!earth) return null;
    // Scene axes are ecliptic X, Z, Y. Rotate the Earth-to-Sun vector into J2000 equatorial axes.
    const obliquity = 23.4392911*Math.PI/180;
    const {x,y,z} = earth.normalize().negate();
    return {ra:(Math.atan2(z*Math.cos(obliquity)-y*Math.sin(obliquity),x)*180/Math.PI+360)%360,
        dec:Math.asin(z*Math.sin(obliquity)+y*Math.cos(obliquity))*180/Math.PI};
}

const skyCoords = (ra, dec) => 'RA ' + ra.toFixed(4) + '°  ·  Dec ' + (dec >= 0 ? '+' : '') + dec.toFixed(4) + '°';
function link(label, href) {
    const a = document.createElement('a');
    a.textContent = label; a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
}
function line(text) {
    const p = document.createElement('p');
    p.textContent = text;
    return p;
}
function remember(cache, key, value, max) {
    cache.delete(key);
    cache.set(key,value);
    if (cache.size > max) cache.delete(cache.keys().next().value);
}

function usable(batch, view) {
    return coversArea(batch.cone,view) && (batch.requestedMagnitude ?? batch.cone.magnitude)>=view.magnitude &&
        (!batch.capped || batch.cone.radius <= view.radius);
}

function temporarilyUnavailable(error) {
    return error.status >= 500 || error.name === 'TypeError' || error.name === 'TimeoutError';
}

function unavailable(release, error) {
    const reason = error.name === 'TypeError' ? 'The browser could not reach the archive.' : error.message;
    return releaseName(release) + ' unavailable. ' + reason;
}

export class GaiaExplorer {
    constructor(apiBase, simulationTime = Date.now, {archive, loadSavedImage, tiles, savedStars, extraDestinations = [], live = true} = {}) {
        this.apiBase = apiBase;
        this.simulationTime = simulationTime;
        this.archive = archive;
        this.live = live;
        this.loadSavedImage = loadSavedImage;
        this.tiles = tiles;
        this.savedStars = savedStars;
        this.fields = new Map();
        this.details = new Map();
        this.knownNames = new Map();
        this.schemas = new Map();
        this.offlineField = new HipparcosField(() => {
            if (this.sky && !this.sky.orbiting) this.drawSources();
        });
        this.selectors = [];
        this.catalogueById = new Map();
        for (const [group, objects] of Object.entries(catalogue)) {
            const label = document.createElement('label');
            const select = document.createElement('select');
            select.id = 'gaia-dest-' + group.toLowerCase().split(/[ ,]+/).join('-');
            label.htmlFor = select.id;
            label.append(group,select);
            select.add(new Option(objects.length+' objects',''));
            for (const obj of objects) {
                select.add(new Option(obj.id+' · '+obj.name,obj.id));
                this.catalogueById.set(quickIds.get(obj.id) || obj.id,obj);
            }
            select.addEventListener('change', () => {
                if (!select.value) return this.reset();
                const obj = this.catalogueById.get(quickIds.get(select.value) || select.value);
                this.goTo({...obj,id:quickIds.get(obj.id) || obj.id,name:obj.id+' · '+obj.name});
            });
            this.selectors.push(select);
            el('gaiaExoplanets').closest('label').before(label);
        }
        for (const planet of planets) el('gaiaExoplanets').add(new Option(planet.name+' · '+planet.host,planet.id));
        el('gaiaExoplanets').addEventListener('change',event=>{
            const planet=planets.find(p=>p.id===event.target.value);
            if (planet) this.goTo(planet);
            else this.reset();
        });
        this.search=new SkySearch(skySearchIndex(deepFieldStars,extraDestinations),()=>this.live,
            (query,signal)=>this.findSavedObject(query,signal),obj=>this.goTo({...obj,id:quickIds.get(obj.id) || obj.id}));
        el('gaiaRegion').addEventListener('change', e => {
            const source=this.sources.find(s=>s.key===e.target.value);
            if (source) this.select(source);
        });
        el('gaiaReset').addEventListener('click', () => this.reset());
        el('gaiaConnect')?.addEventListener('click', event => {
            this.live = true;
            if (el('gaiaSearch').value.trim()) this.search.search();
            event.currentTarget.hidden = true;
            this.sky.requestRender();
            this.settled();
            if (this.pinned) this.lookup(this.pinned);
        });
        el('gaiaFitM31').addEventListener('click', () => this.goTo(this.destination));
        el('gaiaResolvedStars').addEventListener('click', () => {
            this.clearPin();
            this.sky.resolvedStars();
            el('gaiaPointing').textContent = skyCoords(PHAT_FIELD.ra,PHAT_FIELD.dec);
            this.drawSources();
            this.settled();
        });
        el('gaiaSurveyMarkers').addEventListener('change', e => {
            this.sky.showMarkers(e.target.checked);
            this.updateLabelStatus();
        });
        el('gaiaOrbit').addEventListener('click', () => {
            if (this.pinned?.distance) { this.sky.orbit(this.pinned); this.settled(); }
        });
        el('gaiaRetry').addEventListener('click', () => {
            if (this.rateLimit?.retryAt > Date.now()) return;
            this.cancelField();
            this.settings = null;
            this.discoveries.clear();
            this.retryFieldsAfter = 0;
            this.release = this.rateLimit?.fallback ? 'dr3' : 'dr4';
            this.settled(true);
        });
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        this.reducedMotion.addEventListener('change', () => this.renderBusy());
        el('gaiaStopBlinking').addEventListener('click', () => {
            if (this.rateLimit) this.rateLimit.stopped = true;
            this.renderBusy();
        });
        if (matchMedia('(max-width: 760px)').matches) el('gaiaLicence').open = false;
    }

    open() {
        this.life = new AbortController();
        this.discoveries = new Map();
        this.retryFieldsAfter = 0;
        this.preferDr3Mirror = false;
        this.settings = null;
        this.release = 'dr4';
        this.failure = '';
        this.dr4Failure = this.rateLimit?.fallback ? this.rateLimit.message : '';
        this.sky = new GaiaSky(el('gaiaViewport'), {
            loadSavedImage:this.loadSavedImage, canLoadLive:() => this.live, tiles:this.tiles,
            onMove: () => this.moved(), onPick: source => this.select(source), onRender: () => this.updateLabelStatus(),
            onPoint: coords => { el('gaiaPointing').textContent = skyCoords(coords.ra,coords.dec); }
        });
        this.reset();
        el('gaiaSearch').disabled=false;
        el('gaiaExoplanets').disabled=false;
        if (matchMedia('(max-width: 760px)').matches) el('gaiaTitle').closest('header').scrollIntoView({block:'start'});
    }

    close() {
        el('gaiaSearch').disabled=true;
        el('gaiaExoplanets').disabled=true;
        this.search.dismiss(true);
        this.life?.abort();
        this.cancelField();
        this.clearPin();
        clearTimeout(this.timer);
        clearTimeout(this.busyTimer);
        el('gaiaBusyWarning').classList.remove('pulsing');
        this.sky?.dispose();
        this.sky = null;
        this.batch = null;
    }

    async findSavedObject(query,signal) {
        const hip=/^hip\s*(\d{1,6})$/i.exec(query);
        if (hip) {
            const star=await this.offlineField.findById(Number(hip[1]),signal);
            if (star) return {...star,id:star.ident,fov:1,source:'Hipparcos'};
        }
        const gaia=/^gaia\s*dr3\s*(\d{1,19})$/i.exec(query) || /^(\d{10,19})$/.exec(query);
        if (gaia) {
            await this.savedCatalogueReady;
            signal.throwIfAborted();
            for (const field of this.savedStars?.fields || []) {
                const row=field.rows.find(([id])=>id===gaia[1]);
                if (row) {
                    const name='Gaia DR3 '+row[0];
                    return {id:name,name,type:'Gaia source',source:'Gaia DR3',ra:row[1],dec:row[2],fov:.15};
                }
            }
        }
        return null;
    }

    cancelField() {
        this.pending?.controller.abort();
        this.pending = null;
    }

    async loadSavedCatalogue() {
        if (this.savedStars) return;
        const {signal} = this.life;
        try {
            const [{SavedGaiaCatalogue}, response] = await Promise.all([
                import('./savedGaiaCatalogue.mjs'),
                fetch(new URL('../data/standalone/gaia-dr3-fields.json',import.meta.url),{signal})
            ]);
            if (!response.ok) return;
            const fields = await response.json();
            signal.throwIfAborted();
            this.savedStars = new SavedGaiaCatalogue(fields);
        } catch {
            return; // The live archive and Hipparcos can serve the field independently.
        }
        this.settled();
    }

    async prepare() {
        if (!this.archive) {
            const {signal} = this.life;
            this.settings ??= fetch(new URL('../data/stars/gaia-queries.json',import.meta.url), {signal}).then(res => {
                if (!res.ok) throw Error('The catalogue connection settings are unavailable.');
                return res.json();
            });
            const spec = await this.settings;
            signal.throwIfAborted();
            this.archive ??= new GaiaArchive(spec,this.apiBase);
        }
    }

    status(message) {
        const note = el('gaiaArchiveNote');
        const notices = this.rateLimit ? [this.rateLimit.message] : [this.dr4Failure, this.failure];
        const text = [...notices, message].filter(Boolean).join(' ');
        if (note.textContent !== text) note.textContent = text;
        this.updateLabelStatus();
        this.renderBusy();
    }

    updateLabelStatus() {
        const hint = el('gaiaLabelStatus');
        let text = '';
        if (this.sky?.cloud.visible && this.cone() && !this.pending) {
            if (this.failure || this.rateLimit) {
                text = this.batch?.sources.length ? 'Using cached '+releaseName(this.batch.release)+' data.' : this.savedSourceSummary();
            } else if (this.batch && !this.sky.visible.some(({source}) => source.release === this.batch.release)) {
                text = this.batch.sources.length ? 'No returned Gaia sources in this view.' : 'The Gaia query returned no sources.';
            }
            if (text) {
                const count = this.sky.visible.filter(({source})=>source.key.startsWith('hip:')).length;
                if (count) text += ' '+count+' Hipparcos '+(count===1 ? 'star' : 'stars')+' in view.';
            }
        }
        if (hint.textContent !== text) hint.textContent = text;
        hint.hidden = !text;
    }

    pauseRequests(error, release) {
        this.rateLimit ??= {until: Date.now() + 10000, stopped: false, retryAt: 0};
        this.rateLimit.status = error.status;
        this.rateLimit.message = unavailable(release, error);
        this.rateLimit.fallback = release === 'dr4' && error.status !== 429;
        if (this.rateLimit.fallback) this.dr4Failure = this.rateLimit.message;
        this.rateLimit.retryAt = Math.max(this.rateLimit.retryAt, error.retryAt || 0);
    }

    renderBusy() {
        clearTimeout(this.busyTimer);
        if (!this.sky) return;
        const now = Date.now();
        const busy = this.rateLimit;
        const warning = el('gaiaBusyWarning');
        const text = busy?.message || this.failure || this.dr4Failure || '';
        el('gaiaArchiveStatus').hidden = !text;
        if (warning.textContent !== text) warning.textContent = text;
        const pulse = Boolean(busy?.status === 429 && busy.until > now && !busy.stopped && !this.reducedMotion.matches);
        warning.classList.toggle('pulsing', pulse);
        el('gaiaStopBlinking').hidden = !pulse;
        const retry = el('gaiaRetry');
        const waiting = busy?.retryAt > now;
        retry.disabled = waiting || Boolean(this.pending);
        const action = busy?.fallback ? 'Try DR3' : 'Retry DR4';
        retry.textContent = waiting ? action + ' after ' + new Date(busy.retryAt).toUTCString() : action;
        if (busy?.fallback && !waiting && !this.pending && this.cone()) {
            this.rateLimit = null;
            this.release = 'dr3';
            this.settled(true);
            return;
        }
        const next = Math.min(pulse ? busy.until : Infinity, waiting ? busy.retryAt : Infinity);
        if (Number.isFinite(next)) this.busyTimer = setTimeout(() => this.renderBusy(), Math.min(2147483647,next-now));
    }

    setM31(enabled) {
        el('gaiaM31Controls').hidden = !enabled;
        this.sky.enableM31(enabled);
        this.sky.showMarkers(el('gaiaSurveyMarkers').checked);
    }

    goTo(destination) {
        this.search.dismiss(true);
        el('gaiaExoplanets').value=destination.host ? destination.id : '';
        this.clearPin();
        const obj = this.catalogueById.get(destination.id);
        let note = notes[obj?.id] || '';
        if (obj?.id === 'Sol') {
            const date = new Date(this.simulationTime());
            const coords = solarDirection(date);
            if (!coords) {
                this.reset();
                el('gaiaDestinationInfo').textContent = 'Solar pointing is available for simulation dates from 1000 to 3000.';
                el('gaiaDestinationInfo').hidden = false;
                return;
            }
            destination = {...destination,...coords};
            note = 'The circle marks the approximate solar disk as seen from Earth on '+date.toISOString().slice(0,10)+'.';
        }
        this.destination = destination;
        for (const select of this.selectors) {
            select.value = obj?.id || '';
            if (select.selectedIndex < 0) select.value = '';
        }
        const info = el('gaiaDestinationInfo');
        info.hidden = !obj;
        if (obj) {
            const distance = obj.id === 'Milky Way' ? 'We are inside this galaxy' : 'Approx. '+obj.distance.replace(/^~/,'')+' light-years';
            info.textContent = [obj.id+' · '+obj.name,distance,note].filter(Boolean).join(' · ');
        }
        const target=obj?.id === 'Sol' || destination.type ? destination : obj;
        this.sky.setDestination(target,obj || null);
        this.setM31(destination.id === 'm31');
        if (destination.id === 'm31') this.sky.fitM31();
        else this.sky.centre(destination,destination.fov);
        el('gaiaPointing').textContent = skyCoords(destination.ra,destination.dec);
        if (destination.type) {
            const title=document.createElement('strong');
            title.textContent=destination.name;
            const details=[title,line(destination.type+' · '+skyCoords(destination.ra,destination.dec))];
            if (destination.host) {
                details.push(line('Host star · '+destination.host),line('Orbital period · '+destination.period+' days'),
                    line('Discovered in '+destination.year+' by '+destination.method.toLowerCase()),
                    link('NASA Exoplanet Archive',planetLink(destination.name)));
            } else {
                const identifier=obj?.id || destination.ident || destination.id;
                if (obj) details.push(line(info.textContent));
                if (destination.type !== 'Sky field' || destination.ident) {
                    details.push(link(destination.recordUrl ? destination.source : 'SIMBAD record',
                        destination.recordUrl || simbadLink(identifier)));
                }
            }
            el('gaiaObject').replaceChildren(...details);
        }
        this.drawSources();
        this.settled();
    }

    reset() {
        this.search.dismiss(true);
        el('gaiaExoplanets').value='';
        this.cancelField();
        this.clearPin();
        this.destination = null;
        this.batch = null;
        for (const select of this.selectors) select.value = '';
        el('gaiaDestinationInfo').hidden = true;
        el('gaiaSurveyMarkers').checked = true;
        this.sky.setDestination(null);
        this.setM31(false);
        this.sky.reset();
        this.drawSources();
        const direction = this.sky.field();
        el('gaiaPointing').textContent = skyCoords(direction.ra,direction.dec);
        this.settled();
    }

    moved() {
        if (!this.sky) return;
        clearTimeout(this.timer);
        const view = this.cone();
        if (this.pending && (this.pending.cone || view) && !covers(this.pending.cone, view)) this.cancelField();
        if (!this.sky.orbiting) {
            const batch = this.cachedField(view);
            const reference = this.references(batch);
            if (batch !== this.batch || reference !== this.referenceStars) {
                this.batch = batch;
                this.drawSources(reference);
            }
        }
        this.timer = setTimeout(() => this.settled(),300);
    }

    cone() {
        if (!this.sky || this.sky.orbiting) return null;
        const {ra,dec,halfDiagonal} = this.sky.field();
        return fieldForView(ra,dec,halfDiagonal);
    }

    references(batch = this.batch) {
        if (this.sky.orbiting) return this.referenceStars || overviewStars;
        const base = this.sky.camera.fov <= 8 ? deepFieldStars : overviewStars;
        const view = this.sky.field();
        const reference = this.offlineField.sources(view,base);
        return this.savedStars && !batch ? this.savedStars.sources(view,reference) : reference;
    }

    savedSourceSummary() {
        if (!this.savedStars || this.batch) return '';
        const count = this.sky.visible.filter(({source}) => source.release === 'dr3').length;
        return count ? count+' saved Gaia DR3 '+(count===1 ? 'source' : 'sources')+' in view.' : '';
    }

    drawSources(reference = this.references()) {
        this.referenceStars = reference;
        const sources = new Map(this.referenceStars.map(s => [s.key, s]));
        for (const s of this.batch?.sources || []) sources.set(s.key,s);
        if (this.pinned) {
            if (this.pinned.id) sources.delete(this.pinned.release + ':' + this.pinned.id);
            sources.set(this.pinned.key,this.pinned);
        }
        this.sources = Array.from(sources.values(),s => !s.named && this.knownNames.has(s.key)
            ? {...s,named:true,name:this.knownNames.get(s.key)} : s);
        this.sky.setSources(this.sources,this.pinned);
        this.regionChoices();
    }

    regionChoices() {
        const select = el('gaiaRegion');
        const visible = this.sky.visible.map(p=>p.source)
            .sort((a,b)=>Number(Boolean(b.named))-Number(Boolean(a.named)) ||
                Number(b.type === 'Gaia galaxy candidate')-Number(a.type === 'Gaia galaxy candidate') || a.mag-b.mag);
        const choices = visible.slice(0,80);
        if (this.pinned && visible.some(s=>s.key===this.pinned.key) && !choices.some(s=>s.key===this.pinned.key)) choices.unshift(this.pinned);
        select.replaceChildren(new Option('Select a visible object',''),...choices.map(s=>
            new Option(s.type === 'Gaia galaxy candidate' ? 'Galaxy candidate · ' + s.name : s.name,s.key)));
        select.value = choices.some(s=>s.key===this.pinned?.key) ? this.pinned.key : '';
        let title = this.sky.camera.fov >= 60 ? 'All-sky overview' : 'Sky field';
        if (visible.some(s => s.key === this.pinned?.key)) title = this.pinned.name;
        if (!this.sky.orbiting && this.destination && this.sky.showsDirection(this.destination)) title = this.destination.name;
        else if (this.destination?.id === 'm31' && !this.sky.orbiting && this.sky.showsDirection(PHAT_FIELD)) title = 'Andromeda · Hubble star field';
        el('gaiaFieldTitle').textContent = title;
    }

    showBatch(batch) {
        if (batch !== this.batch) { this.batch=batch; this.drawSources(); }
        else this.regionChoices();
    }

    cachedField(view, release = this.release, preview = true) {
        if (!view) return null;
        const nearby = [...this.fields.values()].reverse().filter(batch => coversArea(batch.cone, view));
        return nearby.find(batch => batch.release === release && usable(batch, view)) ||
            (preview && (nearby.find(batch => usable(batch, view)) || nearby[0])) || null;
    }

    discover(release, mirror) {
        const key = release + (mirror ? '/gavo' : '/esa');
        const requests = this.discoveries;
        if (!requests.has(key)) {
            const request = this.archive.discover(this.life.signal, release, mirror).catch(error => {
                if (requests.get(key) === request) requests.delete(key);
                throw error;
            });
            requests.set(key, request);
        }
        return requests.get(key);
    }

    async loadRelease(release, view, signal) {
        let schema = this.schemas.get(release);
        const load = async mirror => {
            if (!schema || schema.mirror !== mirror || !view) {
                schema = await this.discover(release, mirror);
                signal.throwIfAborted();
                this.schemas.set(release, schema);
            }
            if (view) {
                const batch = await this.archive.field(schema,view,signal);
                signal.throwIfAborted();
                remember(this.fields,[release,view.ra,view.dec,view.radius].join('/'),batch,16);
            }
        };
        const mirror = schema?.mirror ?? (release === 'dr3' && this.preferDr3Mirror);
        try {
            await load(mirror);
        } catch (error) {
            if (signal.aborted || requiresBackoff(error) || release !== 'dr3') throw error;
            await load(!mirror);
        }
    }

    async settled(retry = false) {
        if (!this.sky || this.life.signal.aborted) return;
        const view = this.cone();
        const reference = this.references();
        if (this.referenceStars !== reference) this.drawSources(reference);
        if (this.sky.orbiting && !retry) {
            this.cancelField();
            this.regionChoices();
            this.status('Orbiting ' + this.pinned.name + ' · distances in parsecs.');
            return;
        }
        if (!this.live) {
            this.showBatch(null);
            const detail = this.savedSourceSummary() ||
                (view ? 'No saved Gaia DR3 sources in this view.' : 'Zoom in for saved Gaia DR3 fields.');
            this.status('Offline · Hipparcos reference sky. '+detail);
            return;
        }
        if (!view && !retry) {
            this.showBatch(null);
            if (this.retryFieldsAfter <= Date.now()) this.failure = '';
            const background = this.destination?.id === 'm31' ? 'M31 survey view.' : 'Hipparcos reference sky.';
            this.status(background + ' Zoom in to load ' + releaseName(this.release) + ' sources.');
            return;
        }
        const cached = this.cachedField(view);
        if (!this.sky.orbiting) this.showBatch(cached || null);
        if (this.pending && covers(this.pending.cone,view)) return;
        if (retry || (this.retryFieldsAfter ? Date.now() >= this.retryFieldsAfter : !covers(this.failedCone, view))) {
            this.failure = '';
            this.retryFieldsAfter = 0;
        }
        let shown = this.destination?.id === 'm31' ?
            'M31 survey imagery and Hipparcos reference stars are available.' : 'Showing the Hipparcos reference sky.';
        const savedSummary = this.savedSourceSummary();
        if (savedSummary) shown += ' '+savedSummary;
        if (cached) {
            const count = cached.sources.length;
            shown = releaseName(cached.release) + ' · ' + count + (count === 1 ? ' source' : ' sources') + ' in the loaded region.';
            if (cached.provider === 'VizieR') shown += ' Bright-star field from VizieR through G magnitude '+cached.cone.magnitude+'.';
            else if (cached.mirror) shown += ' Data from GAVO.';
            if (cached.capped) shown += cached.brightestFirst ? ' Brightest sources shown. Zoom in for fainter sources.' : ' Showing a sample. Zoom in for more stars.';
            if (!count) shown += ' The query returned no Gaia sources. Showing the Hipparcos reference sky.';
            else if (!cached.classified) shown += ' Galaxy candidate classifications are unavailable for this field.';
        }
        if (!retry && (this.failure || this.rateLimit || (cached?.release === this.release && usable(cached, view)))) {
            if ((this.failure || this.rateLimit) && !cached) shown = 'Live star catalogue unavailable for this field. '+shown;
            this.status((cached && (this.failure || this.rateLimit) ? 'Cached ' : '') + shown);
            return;
        }
        this.cancelField();
        const controller = new AbortController(), {signal} = controller;
        this.pending = {controller, cone:view};
        if (this.release === 'dr4') this.dr4Failure = '';
        try {
            await this.prepare();
            signal.throwIfAborted();
            for (const release of this.release === 'dr4' ? ['dr4','dr3'] : ['dr3']) {
                this.status('Loading ' + releaseName(release) + '… ' + shown);
                try {
                    if (!this.cachedField(view, release, false)) await this.loadRelease(release, view, signal);
                    signal.throwIfAborted();
                    this.release = release;
                    this.rateLimit = null;
                    if (this.pinned) this.lookup(this.pinned);
                    return;
                } catch (error) {
                    signal.throwIfAborted();
                    if (requiresBackoff(error)) {
                        this.pauseRequests(error, release);
                        return;
                    }
                    const message = unavailable(release, error);
                    if (release === 'dr4') {
                        this.dr4Failure = message;
                        this.preferDr3Mirror = !this.schemas.has('dr4') && temporarilyUnavailable(error);
                        this.release = 'dr3';
                    } else {
                        this.failure = message;
                        if (temporarilyUnavailable(error)) this.retryFieldsAfter = Date.now() + 30000;
                    }
                }
            }
            this.rateLimit = null;
        } catch (error) {
            if (!signal.aborted) this.failure = error.message;
        } finally {
            if (!signal.aborted) {
                this.failedCone = view;
                this.pending = null;
                this.settled();
            }
        }
    }

    clearPin() {
        this.pinRequest?.abort();
        this.pinRequest=null;
        this.pinned=null;
        el('gaiaObject').textContent='Select a source to pin its details.';
        el('gaiaOrbit').hidden=true;
    }

    select(source) {
        const fitGalaxy = source.key === 'm31' && this.destination?.id !== 'm31';
        if (fitGalaxy) this.goTo(M31);
        this.clearPin();
        this.pinned={...source};
        if (source.release && source.release === this.batch?.release) this.pinned.schema ??= this.batch.schema;
        if (!fitGalaxy) this.sky.centre(source);
        el('gaiaPointing').textContent=skyCoords(source.ra,source.dec);
        this.drawSources();
        this.describe(this.live ? undefined : {});
        if (this.live) this.lookup(this.pinned);
    }

    async lookup(source) {
        this.pinRequest?.abort();
        const schema = !this.rateLimit && (source.schema || this.schemas.get(source.release || this.release));
        const cacheKey = source.key + '/' + (schema?.release || 'reference') + (schema?.mirror ? '/gavo' : '');
        const cached=this.details.get(cacheKey);
        if (cached) { this.describe(cached); return; }
        const job=this.pinRequest=new AbortController();
        try {
            await this.prepare();
            job.signal.throwIfAborted();
            const details=await this.archive.details(source,schema,job.signal);
            if (job.signal.aborted || this.pinned?.key!==source.key) return;
            if (!details.partial) remember(this.details,cacheKey,details,32);
            this.describe(details);
            if (details.busy) {
                this.cancelField();
                this.pauseRequests(details.busy, schema.release);
                this.settled();
            }
        } catch {
            if (!job.signal.aborted) this.describe({partial:true});
        } finally {
            if (this.pinRequest===job) this.pinRequest=null;
        }
    }

    describe(details) {
        const s=this.pinned;
        const identity=details?.identity;
        const matched = details?.row && gaiaSource(details.row, details.release);
        const previousDistance = s.distance;
        if (matched && s.key.startsWith('hip:')) {
            s.id = matched.id;
            s.release = matched.release;
            s.ra = matched.ra;
            s.dec = matched.dec;
            s.catalogue = 'Hipparcos · ' + matched.catalogue;
            if (matched.distance) {
                s.distance = matched.distance;
                s.parallax = matched.parallax;
                s.error = matched.error;
                s.distanceCatalogue = matched.catalogue;
            } else if (s.distance) s.distanceCatalogue = 'Hipparcos';
        }
        let planets=details?.planets || [];
        // The published NASA record also identifies this reference host when an archive is offline.
        if (!planets.length && s.ident==='HIP 113357') planets=[{hostname:'51 Peg',pl_name:'51 Peg b'}];
        const confirmedGalaxy=['G','GiC','GiG','GiP','AGN','Sy1','Sy2'].includes(identity?.otype);
        if (details?.properName && !s.named) { s.name=details.properName; s.named=true; }
        else if (identity?.main_id && !s.named) s.name=identity.main_id;
        if (s.named && (details?.properName || matched)) {
            remember(this.knownNames,s.key,s.name,512);
            if (s.id) remember(this.knownNames,s.release+':'+s.id,s.name,512);
        }
        if (planets.length) s.type='Confirmed exoplanet host';
        else if (confirmedGalaxy) s.type='Galaxy';
        else if (identity?.otype?.includes('*')) s.type='Star';
        else if (details?.galaxy || matched?.type === 'Gaia galaxy candidate') s.type='Gaia galaxy candidate';
        const galaxy = s.type === 'Galaxy' || s.type === 'Gaia galaxy candidate';
        if (galaxy) {
            s.distance = null;
            if (this.sky.orbiting) this.sky.centre(s);
        } else if (this.sky.orbiting && s.distance !== previousDistance) this.sky.orbit(s);
        const title=document.createElement('strong'); title.textContent=s.name;
        const info=[title,line(s.type+' · '+s.catalogue),line(skyCoords(s.ra,s.dec))];
        if (s.key.startsWith('hip:') && s.name !== s.ident) info.push(line(s.ident));
        if (s.distance) info.push(line('Distance estimate '+s.distance.toLocaleString(undefined,{maximumSignificantDigits:4})+
            ' pc · inverse parallax ('+s.parallax+' ± '+s.error+' mas)'+(s.distanceCatalogue ? ' · '+s.distanceCatalogue : '')));
        else info.push(line('Sky direction only · reliable distance unavailable.'));
        if (s.description) info.push(line(s.description));
        else if (planets.length) info.push(line('The marker shows the host star’s position. Confirmed planets are listed below.'));
        else if (s.type === 'Gaia galaxy candidate') info.push(line('Gaia lists this direction as a possible galaxy.'));
        else if (galaxy) info.push(line('SIMBAD identifies a galaxy in this direction.'));
        else if (s.key==='hip:17573') info.push(line('Maia is a blue star in the Pleiades cluster in Taurus.'));
        else info.push(line(s.id ? 'Gaia measured this source’s position in the sky.' : 'Hipparcos measured the position of this reference star.'));
        if (s.id) info.push(line(releaseName(s.release) + ' ' + s.id));
        const row=details?.row;
        if (row && row.pmra && row.pmdec) info.push(line('Proper motion (RA*, Dec) '+row.pmra+', '+row.pmdec+' mas/yr'));
        if (identity?.sp_type) info.push(line('Spectral type '+identity.sp_type));
        if (s.id) info.push(link(releaseName(s.release) + ' source record (CSV)',this.archive.sourceLink(s.id, s.schema || this.schemas.get(s.release), s.release)),document.createTextNode(' · '));
        info.push(link('SIMBAD record',simbadLink(identity?.main_id||s.ident)));
        for (const planet of planets) {
            const p=line('Planet of '+planet.hostname+' · ');
            p.append(link(planet.pl_name,planetLink(planet.pl_name)));
            info.push(p);
        }
        if (!details) info.push(line('Looking up the selected object…'));
        else if (details.partial) info.push(line('Some archive details are unavailable.'));
        el('gaiaObject').replaceChildren(...info);
        el('gaiaOrbit').hidden=!(s.distance>0) || galaxy;
        if (details) this.drawSources();
    }
}
