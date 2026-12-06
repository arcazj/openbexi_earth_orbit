import { coversArea, hipparcosSource } from './gaiaCatalog.js';

const DEG = Math.PI/180;
const zoneAt = dec => Math.max(0,Math.min(11,Math.floor((dec+90)/15)));
const zoneRows = async zone => (await import(`../data/stars/hipparcos/dec-${zone}.js`)).default;

// Only load the declination strips crossing the field. A padded region also serves nearby pans.
export class HipparcosField {
    constructor(onReady) {
        this.onReady = onReady;
        this.zones = new Map();
        this.pending = new Set();
        this.retryAfter = new Map();
    }

    async load(zone) {
        if (this.pending.has(zone) || this.retryAfter.get(zone) > Date.now()) return;
        this.pending.add(zone);
        try {
            this.zones.set(zone,await zoneRows(zone));
            this.cached = null;
        } catch {
            this.retryAfter.set(zone,Date.now()+30000);
            this.cached = null;
            return;
        } finally {
            this.pending.delete(zone);
        }
        this.onReady();
    }

    async findById(id,signal) {
        for (let zone=0;zone<12;zone++) {
            signal.throwIfAborted();
            const rows=this.zones.get(zone) || await zoneRows(zone);
            const row=rows.find(row=>row[0]===id);
            if (row) return hipparcosSource(row);
        }
        return null;
    }

    sources(view,base) {
        const extent = view.halfDiagonal;
        if (extent > 35) return base;
        const limit = extent > 16 ? 6.5 : extent > 6 ? 8 : extent > 2 ? 10 : Infinity;
        const radius = Math.max(1,extent*1.4);
        if (this.cached?.base === base && this.cached.limit === limit && Date.now()<this.cached.validUntil &&
            coversArea(this.cached,view)) return this.cached.stars;
        const low = view.dec-radius, high = view.dec+radius;
        const raSpan = low <= -90 || high >= 90 ? 180 : Math.asin(Math.sin(radius*DEG)/Math.cos(view.dec*DEG))/DEG;
        const stars = new Map(base.map(s=>[s.key,s]));
        let validUntil = Infinity;
        for (let zone=zoneAt(low); zone<=zoneAt(high); zone++) {
            const rows = this.zones.get(zone);
            if (!rows) {
                this.load(zone);
                if (this.retryAfter.get(zone)>Date.now()) validUntil = Math.min(validUntil,this.retryAfter.get(zone));
                continue;
            }
            for (const row of rows) {
                const [,ra,dec,mag] = row;
                if (mag > limit || dec < low || dec > high || Math.abs((ra-view.ra+540)%360-180) > raSpan) continue;
                const source = hipparcosSource(row);
                stars.set(source.key,source);
            }
        }
        this.cached = {...view,radius,base,limit,validUntil,stars:[...stars.values()]};
        return this.cached.stars;
    }
}
