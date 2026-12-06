import { coversArea, gaiaSource } from '../js/gaiaCatalog.js';

export async function unpackStarTable(base64) {
    const bytes = Uint8Array.from(atob(base64),char => char.charCodeAt(0));
    const json = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(json).json();
}

// Field centres, radii and source coordinates are in ICRS degrees.
export class StandaloneGaiaCatalogue {
    constructor(fields) {
        this.fields = fields;
    }

    sources(view, base) {
        if (view.halfDiagonal > 8) return base;
        const limit = view.halfDiagonal > 4 ? 10 : view.halfDiagonal > 1 ? 12 : view.halfDiagonal > .3 ? 14 : view.halfDiagonal > .1 ? 16 : 19;
        if (this.cache?.base === base && this.cache.limit === limit && coversArea(this.cache,view)) return this.cache.sources;
        const radius = Math.max(.04,view.halfDiagonal*1.4);
        const cone = {...view,radius};
        const stars = new Map();
        for (const field of this.fields) {
            const fieldSearch = {...view,radius:radius+(field.radius ?? .45)};
            if (!coversArea(fieldSearch,{ra:field.ra,dec:field.dec,halfDiagonal:0})) continue;
            for (const [id,ra,dec,mag,parallax,error,ruwe] of field.rows) {
                if (mag > limit || stars.has(id) || !coversArea(cone,{ra,dec,halfDiagonal:0})) continue;
                stars.set(id,gaiaSource({source_id:id,ra,dec,phot_g_mean_mag:mag,parallax,parallax_error:error,ruwe},'dr3'));
            }
        }
        const sources = stars.size ? [...base,...stars.values()] : base;
        this.cache = {...view,radius,limit,base,sources};
        return sources;
    }
}
