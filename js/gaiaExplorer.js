import { GaiaArchive, DESTINATIONS, covers, fieldForView, gaiaSource, planetLink, referenceSources, simbadLink } from './gaiaCatalog.js';
import { GaiaSky } from './gaiaSky.js';

const el = id => document.getElementById(id);
const overviewStars = referenceSources();
const deepFieldStars = referenceSources(true);
const BUSY_WARNING = 'Gaia DR4 unavailable. Archive is busy (HTTP 429).';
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

export class GaiaExplorer {
    constructor(apiBase) {
        this.apiBase = apiBase;
        this.fields = new Map();
        this.details = new Map();
        for (const d of DESTINATIONS) el('gaiaDestination').add(new Option(d.name,d.id));
        el('gaiaDestination').addEventListener('change', e => {
            const d = DESTINATIONS.find(d => d.id === e.target.value);
            if (!d) return this.reset();
            this.clearPin();
            this.destination = d;
            this.sky.centre(d,d.fov);
            this.drawSources();
            this.settled();
        });
        el('gaiaRegion').addEventListener('change', e => {
            const source=this.sources.find(s=>s.key===e.target.value);
            if (source) this.select(source);
        });
        el('gaiaReset').addEventListener('click', () => this.reset());
        el('gaiaZoomIn').addEventListener('click', () => this.sky.zoom(0.55));
        el('gaiaZoomOut').addEventListener('click', () => this.sky.zoom(1.8));
        el('gaiaOrbit').addEventListener('click', () => {
            if (this.pinned?.distance) { this.sky.orbit(this.pinned); this.settled(); }
        });
        el('gaiaRetry').addEventListener('click', () => this.connect());
        this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
        this.reducedMotion.addEventListener('change', () => this.renderBusy());
        el('gaiaStopBlinking').addEventListener('click', () => {
            if (this.rateLimit) this.rateLimit.stopped = true;
            this.renderBusy();
        });
        if (matchMedia('(max-width: 760px)').matches) {
            el('gaiaOverview').open = false;
            el('gaiaLicence').open = false;
        }
    }

    open() {
        this.life = new AbortController();
        this.failure = this.rateLimit ? BUSY_WARNING : '';
        this.sky = new GaiaSky(el('gaiaViewport'), {
            onMove: () => this.moved(), onPick: source => this.select(source),
            onPoint: coords => { el('gaiaPointing').textContent = skyCoords(coords.ra,coords.dec); }
        });
        this.reset();
        if (!this.rateLimit) this.connect();
        if (matchMedia('(max-width: 760px)').matches) el('gaiaTitle').closest('header').scrollIntoView({block:'start'});
    }

    close() {
        this.life?.abort();
        this.discovery?.abort();
        this.discovery = null;
        this.cancelField();
        this.clearPin();
        clearTimeout(this.timer);
        clearTimeout(this.busyTimer);
        el('gaiaBusyWarning').classList.remove('pulsing');
        this.sky?.dispose();
        this.sky = null;
        this.batch = null;
    }

    cancelField() {
        this.pending?.controller.abort();
        this.pending = null;
    }

    async connect() {
        if (this.rateLimit?.retryAt > Date.now()) return;
        this.discovery?.abort();
        const job = this.discovery = new AbortController();
        const retryCone = this.rateLimit?.cone;
        const retryDetails = this.rateLimit?.details;
        this.failure = this.rateLimit ? BUSY_WARNING : '';
        this.status('Checking Gaia DR4 availability. Showing Hipparcos reference stars.');
        try {
            if (!this.archive) {
                const res = await fetch(new URL('../data/stars/gaia-queries.json',import.meta.url), {signal:job.signal});
                if (!res.ok) throw Error('The catalogue connection settings are unavailable.');
                const spec = await res.json();
                job.signal.throwIfAborted();
                this.archive = new GaiaArchive(spec,this.apiBase);
            }
            if (this.pinned && !this.pinRequest && !this.rateLimit) this.lookup(this.pinned);
            if (!this.schema || retryDetails) {
                const schema = await this.archive.discover(job.signal);
                job.signal.throwIfAborted();
                this.schema = schema;
            }
            if (retryCone) {
                const batch = await this.archive.field(this.schema,retryCone,job.signal);
                job.signal.throwIfAborted();
                remember(this.fields,[retryCone.ra,retryCone.dec,retryCone.radius].join('/'),batch,16);
            }
            if (retryDetails && this.pinned) {
                const busy = await this.lookup(this.pinned, true);
                job.signal.throwIfAborted();
                if (busy) throw busy;
            }
            this.rateLimit = null;
            this.failure = '';
            if (this.pinned && !retryDetails) this.lookup(this.pinned);
        } catch (error) {
            if (!job.signal.aborted) this.archiveFailure(error, retryCone);
        } finally {
            if (this.discovery === job && !job.signal.aborted) {
                this.discovery = null;
                this.settled();
            }
        }
    }

    status(message, retry=false) {
        const note = el('gaiaArchiveNote');
        const text = this.rateLimit ? message.replace(BUSY_WARNING, '').trim() : message;
        if (note.textContent !== text) note.textContent = text;
        el('gaiaRetry').hidden = !retry && !this.rateLimit;
        this.renderBusy();
    }

    archiveFailure(error, cone) {
        this.failure = 'Gaia DR4 unavailable. ' + error.message;
        if (error.status === 429) {
            this.rateLimit ??= { until: Date.now() + 10000, stopped: false, retryAt: 0 };
            this.rateLimit.retryAt = Math.max(this.rateLimit.retryAt, error.retryAt || 0);
            if (cone) this.rateLimit.cone = cone;
        } else {
            this.rateLimit = null;
        }
    }

    renderBusy() {
        clearTimeout(this.busyTimer);
        if (!this.sky) return;
        const now = Date.now();
        const busy = this.rateLimit;
        const warning = el('gaiaBusyWarning');
        const text = busy ? BUSY_WARNING : '';
        if (warning.textContent !== text) warning.textContent = text;
        const pulse = Boolean(busy && busy.until > now && !busy.stopped && !this.reducedMotion.matches);
        warning.classList.toggle('pulsing', pulse);
        el('gaiaStopBlinking').hidden = !pulse;
        const retry = el('gaiaRetry');
        const waiting = busy?.retryAt > now;
        retry.disabled = waiting || Boolean(this.discovery);
        retry.textContent = waiting ? 'Retry DR4 after ' + new Date(busy.retryAt).toUTCString() : 'Retry DR4';
        const next = Math.min(pulse ? busy.until : Infinity, waiting ? busy.retryAt : Infinity);
        if (Number.isFinite(next)) this.busyTimer = setTimeout(() => this.renderBusy(), Math.min(2147483647,next-now));
    }

    reset() {
        this.cancelField();
        this.clearPin();
        this.destination = null;
        this.batch = null;
        el('gaiaDestination').value = '';
        this.sky.reset();
        this.drawSources();
        const direction = this.sky.field();
        el('gaiaPointing').textContent = skyCoords(direction.ra,direction.dec);
        this.settled();
    }

    moved() {
        clearTimeout(this.timer);
        if (this.pending && !covers(this.pending.cone,this.cone())) this.cancelField();
        this.timer = setTimeout(() => this.settled(),300);
    }

    cone() {
        if (!this.sky || this.sky.orbiting) return null;
        const {ra,dec,halfDiagonal} = this.sky.field();
        return fieldForView(ra,dec,halfDiagonal);
    }

    drawSources() {
        this.referenceStars = this.sky.camera.fov <= 8 ? deepFieldStars : overviewStars;
        const sources = new Map(this.referenceStars.map(s => [s.key, s]));
        for (const s of this.batch?.sources || []) sources.set(s.key,s);
        if (this.pinned) {
            if (this.pinned.id) sources.delete('dr4:' + this.pinned.id);
            sources.set(this.pinned.key,this.pinned);
        }
        this.sources = [...sources.values()];
        this.sky.setSources(this.sources,this.pinned);
        this.regionChoices();
    }

    regionChoices() {
        const select = el('gaiaRegion');
        const visible = this.sky.visible.map(p=>p.source)
            .sort((a,b)=>Number(Boolean(b.named))-Number(Boolean(a.named)) || a.mag-b.mag);
        const choices = visible.slice(0,80);
        if (this.pinned && visible.some(s=>s.key===this.pinned.key) && !choices.some(s=>s.key===this.pinned.key)) choices.unshift(this.pinned);
        select.replaceChildren(new Option('Select a visible object',''),...choices.map(s=>new Option(s.name,s.key)));
        select.value = choices.some(s=>s.key===this.pinned?.key) ? this.pinned.key : '';
        let title = this.sky.camera.fov >= 60 ? 'All-sky overview' : 'Sky field';
        if (visible.some(s => s.key === this.pinned?.key)) title = this.pinned.name;
        if (!this.sky.orbiting && this.destination && this.sky.showsDirection(this.destination)) title = this.destination.name;
        el('gaiaFieldTitle').textContent = title;
    }

    showBatch(batch) {
        if (batch !== this.batch) { this.batch=batch; this.drawSources(); }
        else this.regionChoices();
    }

    async settled() {
        if (!this.sky || this.life.signal.aborted) return;
        const view = this.cone();
        const reference = this.sky.camera.fov <= 8 ? deepFieldStars : overviewStars;
        if (this.referenceStars !== reference) this.drawSources();
        else this.regionChoices();
        if (this.sky.orbiting) {
            this.cancelField();
            this.status('Orbiting ' + this.pinned.name + ' · distances in parsecs.');
            return;
        }
        if (!view) {
            this.cancelField();
            this.showBatch(null);
        }
        const cached = view && [...this.fields.values()].reverse().find(batch =>
            covers(batch.cone,view) && (!batch.capped || batch.cone.radius <= view.radius));
        if (cached) {
            this.showBatch(cached);
            this.status('Gaia DR4 · ' + cached.sources.length + ' sources in the loaded region. ' +
                (cached.capped ? 'Showing a sample. Zoom in for more stars.' : '') +
                (this.failure ? ' ' + this.failure : ''), Boolean(this.failure));
            return;
        }
        if (this.batch) this.showBatch(null);
        if (this.failure) { this.status(this.failure + ' Showing the reference sky.',true); return; }
        if (!this.schema) { this.status('Checking Gaia DR4 availability. Showing Hipparcos reference stars.'); return; }
        if (!view) { this.status('Hipparcos reference sky. Zoom in to load Gaia DR4 sources.'); return; }
        if (this.pending && covers(this.pending.cone,view)) return;
        this.cancelField();
        const job = this.pending = {controller:new AbortController(),cone:view};
        this.status('Loading Gaia DR4 sources for this region…');
        try {
            const batch = await this.archive.field(this.schema,view,job.controller.signal);
            if (job.controller.signal.aborted || !covers(view,this.cone())) return;
            remember(this.fields,[view.ra,view.dec,view.radius].join('/'),batch,16);
            this.pending=null;
            this.settled();
        } catch (error) {
            if (job.controller.signal.aborted) return;
            this.archiveFailure(error, view);
            this.status(this.failure + ' Showing the reference sky.',true);
        } finally {
            if (this.pending===job) this.pending=null;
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
        this.clearPin();
        this.pinned={...source};
        this.sky.centre(source);
        el('gaiaPointing').textContent=skyCoords(source.ra,source.dec);
        this.drawSources();
        this.describe();
        if (this.archive) this.lookup(this.pinned);
    }

    async lookup(source, retry = false) {
        this.pinRequest?.abort();
        const schema = this.rateLimit && !retry ? null : this.schema;
        const cacheKey = source.key + (schema ? '/dr4' : '/reference');
        const cached=this.details.get(source.key + '/dr4') || this.details.get(cacheKey);
        if (cached) { this.describe(cached); return; }
        const job=this.pinRequest=new AbortController();
        try {
            const details=await this.archive.details(source,schema,job.signal);
            if (job.signal.aborted || this.pinned?.key!==source.key) return;
            if (!details.partial) remember(this.details,cacheKey,details,32);
            this.describe(details);
            if (details.busy) {
                if (retry) return details.busy;
                this.archiveFailure(details.busy);
                this.rateLimit.details = true;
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
        const matched = details?.row && gaiaSource(details.row);
        const previousDistance = s.distance;
        if (matched && s.key.startsWith('hip:')) {
            s.id = matched.id;
            s.ra = matched.ra;
            s.dec = matched.dec;
            s.catalogue = 'Hipparcos · Gaia DR4';
            if (matched.distance) {
                s.distance = matched.distance;
                s.parallax = matched.parallax;
                s.error = matched.error;
                s.distanceCatalogue = 'Gaia DR4';
            } else if (s.distance) s.distanceCatalogue = 'Hipparcos';
        }
        let planets=details?.planets || [];
        // The published NASA record also identifies this reference host when an archive is offline.
        if (!planets.length && s.ident==='HIP 113357') planets=[{hostname:'51 Peg',pl_name:'51 Peg b'}];
        const confirmedGalaxy=['G','GiC','GiG','GiP','AGN','Sy1','Sy2'].includes(identity?.otype);
        if (details?.properName && !s.named) { s.name=details.properName; s.named=true; }
        else if (identity?.main_id && !s.named) s.name=identity.main_id;
        if (planets.length) s.type='Confirmed exoplanet host';
        else if (confirmedGalaxy) s.type='Galaxy';
        else if (identity?.otype?.includes('*')) s.type='Star';
        else if (details?.galaxy) s.type='Gaia galaxy candidate';
        const galaxy = s.type === 'Galaxy' || s.type === 'Gaia galaxy candidate';
        if (galaxy) {
            s.distance = null;
            if (this.sky.orbiting) this.sky.centre(s);
        } else if (this.sky.orbiting && s.distance !== previousDistance) this.sky.orbit(s);
        const title=document.createElement('strong'); title.textContent=s.name;
        const info=[title,line(s.type+' · '+s.catalogue),line(skyCoords(s.ra,s.dec))];
        if (s.distance) info.push(line('Distance estimate '+s.distance.toLocaleString(undefined,{maximumSignificantDigits:4})+
            ' pc · inverse parallax ('+s.parallax+' ± '+s.error+' mas)'+(s.distanceCatalogue ? ' · '+s.distanceCatalogue : '')));
        else info.push(line('Sky direction only · reliable distance unavailable.'));
        if (s.description) info.push(line(s.description));
        else if (planets.length) info.push(line('The marker shows the host star’s position. Confirmed planets are listed below.'));
        else if (s.type === 'Gaia galaxy candidate') info.push(line('Gaia lists this direction as a possible galaxy.'));
        else if (galaxy) info.push(line('SIMBAD identifies a galaxy in this direction.'));
        else if (s.key==='hip:17573') info.push(line('Maia is a blue star in the Pleiades cluster in Taurus.'));
        else info.push(line(s.id ? 'Gaia measured this source’s position in the sky.' : 'Hipparcos measured the position of this reference star.'));
        if (s.id) info.push(line('Gaia DR4 '+s.id));
        const row=details?.row;
        if (row && row.pmra && row.pmdec) info.push(line('Proper motion (RA*, Dec) '+row.pmra+', '+row.pmdec+' mas/yr'));
        if (identity?.sp_type) info.push(line('Spectral type '+identity.sp_type));
        if (s.id) info.push(link('Gaia DR4 source record (CSV)',this.archive.sourceLink(s.id, this.schema)),document.createTextNode(' · '));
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
